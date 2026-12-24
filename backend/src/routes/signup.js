import { recordLogin } from '../services/security/loginHistory.js';
import { adminStore, writeBatch } from '../db/adminStore.js';
import { rememberChallenge } from '../auth/recruiterOtp.js';
import crypto from 'crypto';
import { db, isPostgresConfigured } from '../db/database.js';
import {
  hashPassword,
  comparePassword,
  signToken,
  requireAuth,
  requirePendingVerification,
  createStatelessOtpChallenge,
} from '../auth/auth.js';
import { recruiterSetupRouter } from '../auth/recruiterSetup.js';
import { logActivity } from '../services/platform/activityService.js';
import { getEffectiveAuthConfig } from '../services/platform/platformConfigService.js';
import { sendRecruiterVerificationEmail } from '../services/notifications/emailService.js';
import {
  persistOrgAndUserToPostgres,
  hydrateUserFromPostgres,
} from '../services/supabaseLiveSync.js';

export function registerSignupRoutes(
  app,
  { generate6DigitOtp, verifyRecruiterOtpCode, verifyAuthCaptchaIfApplicable },
) {
  app.post('/auth/signup', async (req, res) => {
    try {
      const captchaCheck = await verifyAuthCaptchaIfApplicable(req);
      if (!captchaCheck.valid) {
        return res.status(400).json({ error: captchaCheck.error, captchaFailed: true });
      }

      const authCfg = getEffectiveAuthConfig();
      const {
        email,
        password,
        fullName,
        phone,
        jobTitle,
        companyName,
        website,
        industry,
        companySize,
        country,
        inviteToken,
      } = req.body;

      if (!authCfg.allowPublicSignup && !inviteToken) {
        return res
          .status(403)
          .json({ error: 'New signups are currently disabled by the platform administrator.' });
      }

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const cleanEmail = email.toLowerCase().trim();
      const otpCode = generate6DigitOtp();
      const user = isPostgresConfigured()
        ? await hydrateUserFromPostgres({ email: cleanEmail })
        : db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

      if (user) {
        if (!comparePassword(password, user.password_hash)) {
          return res.status(400).json({
            error:
              'An account with this email already exists. Please sign in or reset your password via Email OTP.',
          });
        }

        const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(user.org_id);
        const token = signToken(
          {
            id: user.id,
            org_id: user.org_id,
            email: user.email,
            type: 'pending_verification',
          },
          '15m',
        );
        const mode = user.is_verified ? 'login' : 'signup';
        const purpose = user.is_verified ? 'recruiter_login' : 'recruiter_signup';
        const otpToken = createStatelessOtpChallenge(cleanEmail, otpCode, purpose, {
          userId: user.id,
          orgId: user.org_id,
          fullName: user.full_name || fullName || 'Hiring Manager',
          jobTitle: user.job_title || jobTitle || 'Recruiter',
          role: user.role || 'owner',
          orgName: org?.name || companyName || 'My Organization',
        });

        if (!(await rememberChallenge(cleanEmail, otpToken)))
          return res
            .status(400)
            .json({ error: 'Unable to send a verification code. Check the account address.' });
        const mailRes = await sendRecruiterVerificationEmail(
          cleanEmail,
          otpCode,
          user.full_name || fullName || 'Hiring Manager',
          mode,
        );
        return res.json({
          token,
          requiresOtp: true,
          otpToken,
          emailSent: !!mailRes.sent,
          forwardedTo: mailRes.forwardedTo || cleanEmail,
          emailError: mailRes.error || null,
          message: mailRes.sent
            ? `Done — mail sent to ${cleanEmail}.`
            : 'Enter the 6-digit verification code to continue.',
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name,
            jobTitle: user.job_title,
            is_verified: user.is_verified,
            approval_status: user.approval_status || 'approved',
          },
          org: org || {
            id: user.org_id,
            name: companyName || 'My Organization',
            plan: 'free_trial',
            included_interviews: 10,
          },
        });
      }

      let inviteRecord = null;
      if (inviteToken) {
        const inviteHash = crypto.createHash('sha256').update(String(inviteToken)).digest('hex');
        inviteRecord = await adminStore.get(
          "SELECT * FROM org_team_invites WHERE token_hash=? AND status='pending' AND datetime(expires_at)>datetime('now')",
          inviteHash,
        );
        if (!inviteRecord) {
          return res.status(400).json({ error: 'Invalid or expired team invite token.' });
        }
        if (inviteRecord.email.toLowerCase() !== cleanEmail) {
          return res
            .status(400)
            .json({ error: 'Invite token belongs to a different email address.' });
        }
      }

      const orgId = inviteRecord ? inviteRecord.org_id : 'org_' + crypto.randomUUID();
      const userRole = inviteRecord ? inviteRecord.org_role || 'recruiter' : 'owner';
      const userId = 'usr_' + crypto.randomUUID();
      const passHash = hashPassword(password);

      const trialCredits = authCfg.defaultTrialCredits;
      const initialApprovalStatus =
        !inviteRecord && authCfg.requireAdminApproval ? 'pending_approval' : 'approved';

      db.transaction(() => {
        if (!inviteRecord) {
          db.prepare(
            `
          INSERT INTO organizations (id, name, website, industry, company_size, country, plan, included_interviews)
          VALUES (?, ?, ?, ?, ?, ?, 'free_trial', ?)
        `,
          ).run(
            orgId,
            (companyName || 'My Organization').trim(),
            (website || '').trim(),
            (industry || 'Technology').trim(),
            (companySize || '1-20').trim(),
            (country || 'India').trim(),
            trialCredits,
          );
        } else {
          db.prepare("UPDATE org_team_invites SET status = 'accepted' WHERE id = ?").run(
            inviteRecord.id,
          );
        }

        db.prepare(
          `
        INSERT INTO users (id, org_id, full_name, phone, job_title, email, password_hash, role, org_role, is_verified, verification_code, approval_status, last_login_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `,
        ).run(
          userId,
          orgId,
          (fullName || 'Hiring Manager').trim(),
          (phone || '').trim(),
          (jobTitle || 'Recruiter').trim(),
          cleanEmail,
          passHash,
          userRole,
          userRole,
          authCfg.requireEmailOtp ? 0 : 1,
          null,
          initialApprovalStatus,
        );
      })();

      logActivity({
        action: 'USER_SIGNUP',
        actorType: 'user',
        actorId: userId,
        actorEmail: cleanEmail,
        actorName: fullName || 'Hiring Manager',
        orgId,
        entityType: 'user',
        entityId: userId,
        details: { companyName, jobTitle, is_verified: 0, otpRequired: true },
        ipAddress: req.ip,
      });

      const persistedOrg = db.prepare('SELECT * FROM organizations WHERE id = ?').get(orgId);
      const persistedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      if (isPostgresConfigured() && inviteRecord) {
        await writeBatch([
          [
            "UPDATE org_team_invites SET status='accepted' WHERE id=? AND status='pending' AND datetime(expires_at)>datetime('now')",
            [inviteRecord.id],
            true,
          ],
          [
            'INSERT INTO users (id,org_id,full_name,phone,job_title,email,password_hash,role,org_role,is_verified,approval_status) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
            [
              userId,
              orgId,
              persistedUser.full_name,
              persistedUser.phone,
              persistedUser.job_title,
              cleanEmail,
              passHash,
              userRole,
              userRole,
              persistedUser.is_verified,
              initialApprovalStatus,
            ],
            true,
          ],
        ]);
      } else if (
        isPostgresConfigured() &&
        !(await persistOrgAndUserToPostgres(persistedOrg, persistedUser))
      )
        return res.status(503).json({ error: 'Account storage unavailable.' });

      const pending = authCfg.requireEmailOtp || initialApprovalStatus !== 'approved';
      const token = signToken(
        {
          id: userId,
          org_id: orgId,
          email: cleanEmail,
          ...(pending ? { type: 'pending_verification' } : { role: userRole }),
        },
        pending ? '15m' : '30d',
      );
      if (!authCfg.requireEmailOtp && initialApprovalStatus === 'approved') {
        await recordLogin(req, { email: cleanEmail, full_name: fullName }, 'Recruiter');
        return res.json({
          token,
          requiresOtp: false,
          message: 'Account created and signed in.',
          user: {
            id: userId,
            email: cleanEmail,
            fullName: fullName || 'Hiring Manager',
            jobTitle: jobTitle || 'Recruiter',
            role: userRole,
            is_verified: 1,
            approval_status: initialApprovalStatus,
          },
          org: {
            id: orgId,
            name: companyName || 'My Organization',
            plan: 'free_trial',
            included_interviews: trialCredits,
          },
        });
      }

      const otpToken = createStatelessOtpChallenge(cleanEmail, otpCode, 'recruiter_signup', {
        userId,
        orgId,
        fullName: (fullName || 'Hiring Manager').trim(),
        jobTitle: (jobTitle || 'Recruiter').trim(),
        role: userRole,
        orgName: (companyName || 'My Organization').trim(),
      });
      if (!(await rememberChallenge(cleanEmail, otpToken)))
        return res
          .status(400)
          .json({ error: 'Unable to send a verification code. Check the account address.' });
      const mailRes = await sendRecruiterVerificationEmail(
        cleanEmail,
        otpCode,
        fullName || 'Hiring Manager',
        'signup',
      );

      res.json({
        token,
        requiresOtp: true,
        otpToken,
        emailSent: !!mailRes.sent,
        forwardedTo: mailRes.forwardedTo || cleanEmail,
        emailError: mailRes.error || null,
        message: mailRes.sent
          ? `Done — mail sent to ${cleanEmail}.`
          : 'Done — enter your 6-digit verification code to verify your email.',
        user: {
          id: userId,
          email: cleanEmail,
          fullName: fullName || 'Hiring Manager',
          jobTitle: jobTitle || 'Recruiter',
          is_verified: 0,
          approval_status: initialApprovalStatus,
        },
        org: {
          id: orgId,
          name: companyName || 'My Organization',
          plan: 'free_trial',
          included_interviews: trialCredits,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Verify recruiter signup OTP
  app.post('/auth/verify', requirePendingVerification, async (req, res) => {
    try {
      const { code, otp, otpToken } = req.body || {};
      const cleanEmail = (req.user.email || '').toLowerCase().trim();
      let user = isPostgresConfigured()
        ? await hydrateUserFromPostgres({ email: cleanEmail })
        : db.prepare('SELECT * FROM users WHERE id = ? OR email = ?').get(req.user.id, cleanEmail);

      const check = await verifyRecruiterOtpCode({
        cleanEmail: user?.email || cleanEmail,
        code: code || otp,
        purposes: ['recruiter_signup', 'recruiter_login'],
        otpToken,
      });
      if (!check.valid) {
        return res.status(400).json({ error: check.error });
      }

      if (!user || user.id !== req.user.id || user.org_id !== req.user.org_id)
        return res.status(403).json({ error: 'Account unavailable.' });
      if (user.approval_status === 'suspended' || user.approval_status === 'rejected') {
        return res
          .status(403)
          .json({ error: 'Your account has been suspended or rejected by the administrator.' });
      }
      if (user.approval_status === 'pending_approval') {
        await adminStore.run('UPDATE users SET is_verified=1 WHERE id=?', user.id);
        return res.status(403).json({
          error: 'Your email is verified, and your account is awaiting administrator approval.',
        });
      }
      db.prepare(
        'UPDATE users SET is_verified = 1, last_login_at = CURRENT_TIMESTAMP WHERE id = ?',
      ).run(user.id);
      const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(user.org_id);

      if (isPostgresConfigured())
        await adminStore.run(
          "UPDATE users SET is_verified=1 WHERE id=? AND approval_status='approved'",
          user.id,
        );
      const token = signToken({
        id: user.id,
        org_id: user.org_id,
        email: user.email,
        role: user.role,
      });
      await recordLogin(req, user, 'Recruiter');

      res.json({
        success: true,
        message: 'Email verified successfully!',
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

  async function handleRecruiterResendCode(req, res) {
    try {
      const cleanEmail = req.user.email.toLowerCase().trim();
      const user = isPostgresConfigured()
        ? await hydrateUserFromPostgres({ email: cleanEmail })
        : db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
      if (!user || user.id !== req.user.id || user.org_id !== req.user.org_id)
        return res.status(403).json({ error: 'Account unavailable.' });
      const mode = user.is_verified ? 'login' : 'signup';
      const purpose = user.is_verified ? 'recruiter_login' : 'recruiter_signup';
      const otpCode = generate6DigitOtp();

      const otpToken = createStatelessOtpChallenge(cleanEmail, otpCode, purpose, {
        userId: user?.id || req.user?.id,
        orgId: user?.org_id || req.user?.org_id,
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
        mode,
      );

      res.json({
        success: true,
        otpToken,
        emailSent: !!mailRes.sent,
        forwardedTo: mailRes.forwardedTo || cleanEmail,
        emailError: mailRes.error || null,
        message: mailRes.sent
          ? `Done — mail sent to ${cleanEmail}.`
          : mailRes.error
            ? `Verification code ready, email notice: ${mailRes.error}`
            : 'Done — new code ready.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  app.post('/auth/resend-code', requirePendingVerification, handleRecruiterResendCode);

  app.use('/auth/recruiter-setup', requireAuth, recruiterSetupRouter);

  // Company profile update
  app.post('/auth/company-profile', requireAuth, (req, res) => {
    try {
      const { companyName, website, industry, companySize, country } = req.body;
      db.prepare(
        `
      UPDATE organizations
      SET name = COALESCE(?, name),
          website = COALESCE(?, website),
          industry = COALESCE(?, industry),
          company_size = COALESCE(?, company_size),
          country = COALESCE(?, country)
      WHERE id = ?
    `,
      ).run(
        companyName ? companyName.trim() : null,
        website ? website.trim() : null,
        industry ? industry.trim() : null,
        companySize ? companySize.trim() : null,
        country ? country.trim() : null,
        req.user.org_id,
      );

      const updatedOrg = db
        .prepare('SELECT * FROM organizations WHERE id = ?')
        .get(req.user.org_id);
      res.json({ success: true, org: updatedOrg });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
