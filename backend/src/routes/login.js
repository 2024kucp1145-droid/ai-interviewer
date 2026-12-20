import crypto from 'crypto';
import { db } from '../db/database.js';
import { comparePassword, signToken, createStatelessOtpChallenge } from '../auth/auth.js';
import { logActivity } from '../services/platform/activityService.js';
import { getEffectiveAuthConfig } from '../services/platform/platformConfigService.js';
import { sendRecruiterVerificationEmail } from '../services/notifications/emailService.js';
import { hydrateUserFromPostgres } from '../services/supabaseLiveSync.js';

export function registerLoginRoutes(
  app,
  {
    generate6DigitOtp,
    markRecruiterOtpUsed,
    verifyRecruiterOtpCode,
    verifyAuthCaptchaIfApplicable,
  },
) {
  // Email + Password Login Step 1 -> Send 6-digit Email OTP
  app.post('/auth/login', async (req, res) => {
    try {
      const captchaCheck = await verifyAuthCaptchaIfApplicable(req);
      if (!captchaCheck.valid) {
        return res.status(400).json({ error: captchaCheck.error, captchaFailed: true });
      }

      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const cleanEmail = email.toLowerCase().trim();
      let user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      if (!user) {
        user = await hydrateUserFromPostgres({ email: cleanEmail });
      }

      if (!user) {
        return res.status(401).json({
          error:
            'No workspace account found for this email. Click "Create Account" or sign in with Google/GitHub via Supabase.',
        });
      } else if (!comparePassword(password, user.password_hash)) {
        return res.status(401).json({
          error:
            'Incorrect password. Click "Verify Email & Set This Password" below to confirm your email via OTP and update your password.',
          canReset: true,
          email: cleanEmail,
        });
      }

      if (user.approval_status === 'suspended' || user.approval_status === 'rejected') {
        return res.status(403).json({
          error: 'Your account is suspended. Please contact support or an administrator.',
        });
      }
      if (user.approval_status === 'pending_approval') {
        return res.status(403).json({ error: 'Your account is awaiting administrator approval.' });
      }

      // Ensure organization exists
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

      const authCfg = getEffectiveAuthConfig();
      if (!authCfg.requireEmailOtp) {
        db.prepare(
          'UPDATE users SET is_verified = 1, last_login_at = CURRENT_TIMESTAMP WHERE id = ?',
        ).run(user.id);
        const token = signToken({
          id: user.id,
          org_id: user.org_id,
          email: user.email,
          role: user.role,
        });
        return res.json({
          success: true,
          requiresOtp: false,
          token,
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name || 'Hiring Manager',
            jobTitle: user.job_title || 'Recruiter',
            role: user.role,
            is_verified: 1,
            approval_status: user.approval_status || 'approved',
          },
          org,
        });
      }

      const otpCode = generate6DigitOtp();
      db.prepare(
        'UPDATE users SET verification_code = ?, last_login_at = CURRENT_TIMESTAMP WHERE id = ?',
      ).run(otpCode, user.id);

      const otpToken = createStatelessOtpChallenge(cleanEmail, otpCode, 'recruiter_login', {
        userId: user.id,
        orgId: user.org_id,
        fullName: user.full_name || 'Hiring Manager',
        jobTitle: user.job_title || 'Recruiter',
        role: user.role || 'owner',
        orgName: org?.name || 'My Organization',
      });

      const mailRes = await sendRecruiterVerificationEmail(
        cleanEmail,
        otpCode,
        user.full_name || 'Hiring Manager',
        'login',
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
          : 'Enter your 6-digit verification code to complete sign in.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Email + Password Login Step 2 -> Verify 6-digit Email OTP and issue JWT
  app.post('/auth/login-otp-verify', (req, res) => {
    try {
      const { email, code, otp, otpToken } = req.body || {};
      if (!email || !(code || otp)) {
        return res.status(400).json({ error: 'Email and 6-digit verification code are required.' });
      }

      const cleanEmail = email.toLowerCase().trim();
      let user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

      const check = verifyRecruiterOtpCode({
        dbUser: user,
        cleanEmail,
        code: code || otp,
        purposes: ['recruiter_login', 'recruiter_signup'],
        otpToken,
      });
      if (!check.valid) {
        return res.status(400).json({ error: check.error });
      }

      if (!user) {
        const dec = check.decoded || {};
        const resolvedOrgId = dec.orgId || 'org_' + crypto.randomUUID();
        const resolvedUserId = dec.userId || 'usr_' + crypto.randomUUID();
        db.transaction(() => {
          db.prepare(
            `
          INSERT OR IGNORE INTO organizations (id, name, plan, included_interviews)
          VALUES (?, ?, 'free_trial', 10)
        `,
          ).run(resolvedOrgId, dec.orgName || 'My Organization');
          db.prepare(
            `
          INSERT OR IGNORE INTO users (id, org_id, full_name, phone, job_title, email, password_hash, role, is_verified, verification_code, approval_status, last_login_at)
          VALUES (?, ?, ?, '', ?, ?, '', ?, 1, NULL, 'approved', CURRENT_TIMESTAMP)
        `,
          ).run(
            resolvedUserId,
            resolvedOrgId,
            dec.fullName || 'Hiring Manager',
            dec.jobTitle || 'Recruiter',
            cleanEmail,
            dec.role || 'owner',
          );
        })();
        user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      } else {
        if (user.approval_status === 'suspended' || user.approval_status === 'rejected') {
          return res
            .status(403)
            .json({ error: 'Your account has been suspended or rejected by the administrator.' });
        }
        if (user.approval_status === 'pending_approval') {
          db.prepare('UPDATE users SET is_verified = 1, verification_code = NULL WHERE id = ?').run(
            user.id,
          );
          return res.status(403).json({
            error: 'Your email is verified, and your account is awaiting administrator approval.',
          });
        }
        db.prepare(
          'UPDATE users SET is_verified = 1, verification_code = NULL, last_login_at = CURRENT_TIMESTAMP WHERE id = ?',
        ).run(user.id);
      }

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

      markRecruiterOtpUsed(otpToken);
      const token = signToken({
        id: user.id,
        org_id: user.org_id,
        email: user.email,
        role: user.role,
      });

      logActivity({
        action: 'USER_LOGIN',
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
