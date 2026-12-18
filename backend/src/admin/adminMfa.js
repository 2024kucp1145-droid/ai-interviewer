import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { encryptApiKey, decryptApiKey } from '../keys/vault.js';
import { signToken, verifyToken } from '../auth/auth.js';
import { teamRows, teamWrite, audit } from './adminTeam.js';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(bytes) {
  const bits = Array.from(bytes, b => b.toString(2).padStart(8, '0')).join('');
  return bits.match(/.{5}/g).map(group => alphabet[parseInt(group, 2)]).join('');
}

// RFC 6238, SHA-1, six digits and a 30-second time step.
export function totp(bytes, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac('sha1', bytes).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}

export async function startMfa({id,email,org_id,admin_uid,full_name,challenge}, session) {
  const [existing] = await teamRows('SELECT email FROM admin_mfa WHERE email=?',[email]);
  const setup = {};
  let enrollment;
  if (!existing) {
    const bytes = crypto.randomBytes(20);
    enrollment = encryptApiKey(bytes.toString('hex'));
    setup.secret = base32(bytes);
    setup.qr = await QRCode.toDataURL('otpauth://totp/FlexHire:' + encodeURIComponent(email) +
      '?issuer=FlexHire&algorithm=SHA1&digits=6&period=30&secret=' + setup.secret);
  }
  const ticket = signToken({type:'admin_mfa',id,email,org_id,admin_uid,full_name,challenge,session,enrollment},'5m');
  return {ticket,...setup};
}

export async function finishMfa(req,res) {
  const claims = verifyToken(req.headers.authorization?.split(' ')[1]);
  if (claims?.type !== 'admin_mfa') return res.status(401).json({error:'Sign in again to verify your authenticator.'});
  const {id,email,org_id,admin_uid,full_name,challenge,session,enrollment} = claims;
  const [attempt] = await teamRows(`UPDATE admin_access SET attempts=attempts+1
    WHERE id=? AND session_id=? AND email=? AND attempts<5 AND expires>? RETURNING id`,
    [challenge,session,email,Date.now()]);
  const deny = () => res.status(400).json({error:'Code invalid, already used or expired. Try the next code or sign in again.'});
  if (!attempt) return deny();
  const [saved] = await teamRows('SELECT secret FROM admin_mfa WHERE email=?',[email]);
  if (Boolean(saved) === Boolean(enrollment)) return deny();
  const bytes = Buffer.from(decryptApiKey(enrollment || saved.secret),'hex');
  const now = Math.floor(Date.now()/30000);
  const code = String(req.body?.code || '').trim();
  const step = [now,now-1,now+1].find(t => totp(bytes,t) === code);
  if (!step) return deny();
  const grant = crypto.randomUUID();
  try {
    await teamWrite([
      enrollment
        ? ['INSERT INTO admin_mfa(email,secret,last_step) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',[email,enrollment,step],true]
        : ['UPDATE admin_mfa SET last_step=? WHERE email=? AND last_step<? AND secret=?',[step,email,step,saved.secret],true],
      ['UPDATE admin_access SET session_id=?,expires=?,attempts=0 WHERE id=? AND session_id=? AND expires>?',
        [grant,Date.now()+3600000,challenge,session,Date.now()],true],
      audit(enrollment?'MFA_ENROLLED':'MFA_VERIFIED',email,email)
    ]);
  } catch (err) {
    if (err.message === 'WRITE_CONFLICT') return deny();
    throw err;
  }
  res.json({token:signToken({id,email,org_id,admin_uid,full_name,role:'superadmin',type:'admin_session',
    challenge,session:grant,mfa:true},'1h')});
}
