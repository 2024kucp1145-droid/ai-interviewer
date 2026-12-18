import crypto from 'node:crypto';
import { db, isPostgresConfigured, pgQuery } from '../db/database.js';
import { signToken, verifyToken, validateJwtSecret } from '../auth/auth.js';
import { sendPlatformEmail } from '../services/emailService.js';
import { recordServerEvent } from '../services/serverMonitorService.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const schema = `CREATE TABLE IF NOT EXISTS admin_access (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, admin_id TEXT NOT NULL,
  permission TEXT, code_hash TEXT, attempts INTEGER NOT NULL DEFAULT 0,
  expires BIGINT NOT NULL, session_id TEXT
)`;
let ready;
async function rows(sql, args = []) {
  validateJwtSecret();
  if (isPostgresConfigured()) {
    ready ??= pgQuery(schema + '; ALTER TABLE admin_access ENABLE ROW LEVEL SECURITY').catch(error => {
      ready = undefined;
      throw error;
    });
    await ready;
    let i = 0;
    return pgQuery(sql.replace(/\?/g, () => '$' + ++i), args);
  }
  if (process.env.VERCEL) throw new Error('Durable admin storage required');
  return db.prepare(sql).all(...args);
}

const owner = email => Boolean(email && email === process.env.ADMIN_EMAIL?.trim().toLowerCase());
const digest = (id, code) => crypto.createHash('sha256').update(id + ':' + code).digest('hex');
const newCode = () => crypto.randomBytes(10).toString('hex').toUpperCase();

export function pendingAdmin(user) {
  return signToken({...user, type:'admin_pending', challenge:crypto.randomUUID()}, '10m');
}

function pending(req, res, next) {
  const claims = verifyToken(req.headers.authorization?.split(' ')[1]);
  if (claims?.type !== 'admin_pending' || !claims.challenge || claims.role !== 'superadmin') {
    return res.status(401).json({error:'Sign in again to request access.'});
  }
  req.pending = claims;
  next();
}

export async function permissionFor(claims) {
  if (claims.type !== 'admin_session' || !claims.session) return null;
  const [grant] = await rows('SELECT permission FROM admin_access WHERE id=? AND session_id=? AND admin_id=? AND email=? AND expires>?',
    [claims.challenge, claims.session, claims.id, claims.email, Date.now()]);
  if (!grant || (grant.permission === 'owner' && !owner(claims.email))) return null;
  return grant.permission;
}

export function allowed(permission, route, method) {
  if (permission === 'owner') return true;
  if (!['administrator','developer'].includes(permission)) return false;
  if (['/auth/me','/auth/logout'].includes(route)) return true;
  if (['/pages','/pages/:id','/resources','/resources/:id'].includes(route)) return true;
  return permission === 'administrator' && method === 'GET' && ['/users','/orders','/coupons'].includes(route);
}

function handle(action) {
  return async (req, res) => {
    res.set('Cache-Control','no-store');
    try { await action(req, res); }
    catch (error) {
      recordServerEvent({level:'error', source:'admin.access', message:error.message});
      res.status(503).json({error:'Admin verification unavailable. Try again shortly.'});
    }
  };
}

export function mountAccess(router, requireAdmin) {
  const limit = createRateLimiter({windowMs:600000, max:6, keyPrefix:'admin-challenge', keyGenerator:req=>req.pending.email});
  router.post('/auth/request-code', pending, limit, handle(async (req,res) => {
    const {challenge, email, id, exp} = req.pending;
    await rows('DELETE FROM admin_access WHERE expires<=? RETURNING id',[Date.now()]);
    const isOwner = owner(email);
    const code = isOwner ? newCode() : null;
    const inserted = await rows(`INSERT INTO admin_access(id,email,admin_id,permission,code_hash,expires)
      VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING id`,
      [challenge,email,id,isOwner ? 'owner' : null,code && digest(challenge,code),exp*1000]);
    if (!inserted.length) return res.status(409).json({error:'A request already exists. Sign in again if you need a new code.'});
    if (isOwner) {
      const delivery = await sendPlatformEmail({to:email,recipientOnly:true,subject:'FlexHire owner sign-in code',
        html:`<p>Your one-time FlexHire admin code is <strong>${code}</strong>. It expires ten minutes after sign-in.</p>`});
      if (!delivery.sent) return res.status(503).json({error:'Code delivery failed. Sign in again to retry.'});
    }
    res.json({owner:isOwner, reference:challenge.slice(0,8)});
  }));
  router.get('/access', requireAdmin, handle(async (_req,res) => {
    const requests = await rows(`SELECT id,email,permission,expires,session_id IS NOT NULL AS active
      FROM admin_access WHERE attempts<5 AND expires>? AND (permission IS NULL OR permission <> 'owner') ORDER BY expires DESC`, [Date.now()]);
    res.json({requests});
  }));
  router.post('/access/:id', requireAdmin, handle(async (req,res) => {
    const permission = req.body?.permission;
    if (!['developer','administrator'].includes(permission)) return res.status(400).json({error:'Choose a team role.'});
    const code = newCode();
    const updated = await rows(`UPDATE admin_access SET permission=?,code_hash=? WHERE id=? AND expires>?
      AND attempts<5 AND permission IS NULL AND session_id IS NULL RETURNING id`, [permission,digest(req.params.id,code),req.params.id,Date.now()]);
    if (!updated.length) return res.status(409).json({error:'Request expired or already handled.'});
    res.json({code});
  }));
  router.delete('/access/:id', requireAdmin, handle(async (req,res) => {
    await rows("UPDATE admin_access SET session_id=NULL,code_hash=NULL,attempts=5 WHERE id=? AND (permission IS NULL OR permission <> 'owner') RETURNING id",[req.params.id]);
    res.json({success:true});
  }));
  router.post('/auth/verify-code', pending, handle(async (req,res) => {
    const {challenge,email,id,org_id,admin_uid,full_name} = req.pending;
    const code = String(req.body?.code || '').trim().toUpperCase();
    const session = crypto.randomUUID();
    const now = Date.now();
    const hash = digest(challenge,code);
    const [result] = await rows(`UPDATE admin_access SET attempts=CASE WHEN code_hash=? THEN attempts ELSE attempts+1 END,
      session_id=CASE WHEN code_hash=? THEN ? ELSE NULL END,
      expires=CASE WHEN code_hash=? THEN ? ELSE expires END,
      code_hash=CASE WHEN code_hash=? THEN NULL ELSE code_hash END
      WHERE id=? AND admin_id=? AND email=? AND session_id IS NULL AND attempts<5 AND expires>? AND code_hash IS NOT NULL
      RETURNING session_id`,[hash,hash,session,hash,now+3600000,hash,challenge,id,email,now]);
    if (result?.session_id !== session) return res.status(400).json({error:'Code invalid, expired or awaiting owner approval. Five failed attempts require a new sign-in.'});
    res.json({token:signToken({id,email,org_id,admin_uid,full_name,role:'superadmin',type:'admin_session',challenge,session},'1h')});
  }));
  router.post('/auth/logout', requireAdmin, handle(async (req,res) => {
    await rows('UPDATE admin_access SET session_id=NULL,attempts=5 WHERE session_id=? RETURNING id',[req.adminSession]);
    res.json({success:true});
  }));
}
