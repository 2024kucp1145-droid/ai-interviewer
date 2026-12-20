import crypto from 'node:crypto';
import { teamRows } from '../../admin/adminTeam.js';
import { sendAdminSecurityEmail } from '../notifications/emailService.js';
import { validateJwtSecret } from '../../auth/auth.js';

const devKey = crypto.randomBytes(32);
function proof(id, code) {
  validateJwtSecret();
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET || devKey)
    .update('admin-email:' + id + ':' + code)
    .digest('hex')
    .slice(0, 32);
}
const slot = (email, purpose) =>
  crypto
    .createHash('sha256')
    .update(purpose + ':' + email)
    .digest('hex');

export async function generateAndSendAdminOtp(
  email,
  purpose = 'signup_verify',
  adminName = 'Platform Administrator',
) {
  email = email.trim().toLowerCase();
  const id = slot(email, purpose);
  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + 600000).toISOString();
  const hash = proof(id, code);
  await teamRows(
    `INSERT INTO admin_otps(id,email,otp_code,purpose,expires_at,is_used,attempts)
    VALUES(?,?,?,?,?,0,0) ON CONFLICT(id) DO UPDATE SET otp_code=excluded.otp_code,
    expires_at=excluded.expires_at,created_at=CURRENT_TIMESTAMP,is_used=0,attempts=0 RETURNING id`,
    [id, email, hash, purpose, expiresAt],
  );
  const labels = {
    signup_verify: 'Registration',
    login_verify: 'Sign in',
    reset_password: 'Password reset',
  };
  let sent = false;
  try {
    sent = (await sendAdminSecurityEmail(email, code, labels[purpose], adminName)).sent;
  } finally {
    if (!sent)
      await teamRows('UPDATE admin_otps SET is_used=1 WHERE id=? AND otp_code=? RETURNING id', [
        id,
        hash,
      ]);
  }
  return { success: Boolean(sent), email, emailSent: Boolean(sent), expiresAt };
}

export async function verifyAdminOtp(email, code, purpose = 'signup_verify') {
  const id = slot(email.trim().toLowerCase(), purpose);
  const hash = proof(id, String(code || '').trim());
  const [row] = await teamRows(
    `UPDATE admin_otps SET attempts=attempts+1,
    is_used=CASE WHEN otp_code=? THEN 1 ELSE 0 END
    WHERE id=? AND is_used=0 AND attempts<5 AND expires_at>? RETURNING is_used`,
    [hash, id, new Date().toISOString()],
  );
  return row?.is_used === 1
    ? { valid: true }
    : { valid: false, error: 'Invalid or expired code. Request a new code after five attempts.' };
}
