import { recordLogin } from '../services/security/loginHistory.js';
import { hydrateUserFromPostgres } from '../services/sync/accounts.js';
import { adminStore } from '../db/adminStore.js';
import { rememberChallenge } from '../auth/recruiterOtp.js';

import { db, isPostgresConfigured } from '../db/database.js';
import { hashPassword, signToken, createStatelessOtpChallenge } from '../auth/auth.js';
import { logActivity } from '../services/platform/activityService.js';
import { sendRecruiterVerificationEmail } from '../services/notifications/emailService.js';

export function registerPasswordRoutes(
  app,
  { generate6DigitOtp, verifyRecruiterOtpCode, verifyAuthCaptchaIfApplicable },
) {
  // Password Reset Step 1 -> Send 6-digit Email OTP (never overwrites password without OTP verification)
  app.post('/auth/reset-password', async (req, res) => {
    try {
      const captchaCheck = await verifyAuthCaptchaIfApplicable(req);
      if (!captchaCheck.valid) {
        return res.status(400).json({ error: captchaCheck.error, captchaFailed: true });
      }

      const { email, password } = req.body || {};
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and new password are required' });
      }
      const cleanEmail = email.toLowerCase().trim();
      const user = isPostgresConfigured()
        ? await hydrateUserFromPostgres({ email: cleanEmail })
        : db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      if (!user || user.approval_status !== 'approved')
        return res.json({ message: 'If eligible, a reset email will arrive shortly.' });
      const otpCode = generate6DigitOtp();

      const otpToken = createStatelessOtpChallenge(cleanEmail, otpCode, 'recruiter_reset', {
        userId: user.id,
        orgId: user.org_id,
        fullName: user?.full_name || 'Hiring Manager',
        jobTitle: user?.job_title || 'Recruiter',
        role: user?.role || 'owner',
      });

      if (!(await rememberChallenge(cleanEmail, otpToken)))
        return res
          .status(400)
          .json({ error: 'Unable to send a verification code. Check the account address.' });
      const mailRes = await sendRecruiterVerificationEmail(
        cleanEmail,
        otpCode,
        user?.full_name || 'Hiring Manager',
        'reset',
      );
      res.json({
        success: true,
        requiresOtp: true,
        email: cleanEmail,
        otpToken,
        emailSent: !!mailRes.sent,
        forwardedTo: mailRes.forwardedTo || cleanEmail,
        emailError: mailRes.error || null,
        message: mailRes.sent
          ? `Done — mail sent to ${cleanEmail}.`
          : 'Enter the 6-digit verification code to confirm your password reset.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Password Reset Step 2 -> Verify 6-digit Email OTP, update password, and sign in
  app.post('/auth/reset-password-verify', async (req, res) => {
    try {
      const { email, password, code, otp, otpToken } = req.body || {};
      if (!email || !password || !(code || otp)) {
        return res
          .status(400)
          .json({ error: 'Email, new password, and 6-digit verification code are required.' });
      }

      const cleanEmail = email.toLowerCase().trim();
      let user = isPostgresConfigured()
        ? await hydrateUserFromPostgres({ email: cleanEmail })
        : db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      const check = await verifyRecruiterOtpCode({
        cleanEmail,
        code: code || otp,
        purposes: ['recruiter_reset'],
        otpToken,
      });
      if (!check.valid) {
        return res.status(400).json({ error: check.error });
      }

      if (!user || user.approval_status !== 'approved')
        return res.status(403).json({ error: 'Account unavailable.' });
      const passHash = hashPassword(password);
      const updated = await adminStore.run(
        "UPDATE users SET password_hash=?, is_verified=1, last_login_at=CURRENT_TIMESTAMP WHERE id=? AND approval_status='approved'",
        passHash,
        user.id,
      );
      if (updated.changes !== 1) return res.status(403).json({ error: 'Account unavailable.' });
      if (isPostgresConfigured()) await hydrateUserFromPostgres({ id: user.id });

      let org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(user.org_id);
      if (!org) {
        db.prepare(
          `
        INSERT OR IGNORE INTO organizations (id, name, plan, included_interviews)
        VALUES (?, 'My Organization', 'free_trial', 10)
      `,
        ).run(user.org_id);
        org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(user.org_id);
      }

      const token = signToken({
        id: user.id,
        org_id: user.org_id,
        email: user.email,
        role: user.role,
      });
      await recordLogin(req, user, 'Recruiter');

      logActivity({
        action: 'USER_PASSWORD_RESET',
        actorType: 'user',
        actorId: user.id,
        actorEmail: user.email,
        actorName: user.full_name,
        orgId: user.org_id,
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        token,
        message: 'Password updated and signed in successfully!',
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name || 'Hiring Manager',
          jobTitle: user.job_title || 'Recruiter',
          role: user.role,
          is_verified: 1,
          approval_status: 'approved',
        },
        org: org || {
          id: user.org_id,
          name: 'My Organization',
          plan: 'free_trial',
          included_interviews: 10,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
