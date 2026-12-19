import {mountSupport} from '../support/routes.js';
import { isOwnerEmail, teamRole, teamRoster, teamRows, teamWrite, audit } from './adminTeam.js';
import { pendingAdmin, allowed, permissionFor, mountAccess } from './adminAccess.js';
import { cancelUndelivered, createInvitation, validInvitation, registerInvitedAdmin } from './adminInvitations.js';
import express from 'express';
import crypto from 'crypto';
import os from 'os';
import { adminStore } from "../db/adminStore.js";

import {
  hashPassword,
  comparePassword,

  verifyToken,

  createSignedAdminProfileReceipt,

} from '../auth/auth.js';
import { logActivity, getActivities } from '../services/activityService.js';
import { generateAndSendAdminOtp, verifyAdminOtp } from '../services/adminOtpService.js';
import { sendTestEmail, getSmtpConfig, sendPlatformEmail, sendRecruiterVerificationEmail } from '../services/emailService.js';
import {
  DURATION_TIERS,
  SUBSCRIPTION_PLANS,
  getEffectiveDurationTiers,
  getEffectiveSubscriptionPlans,
  getPlan,
} from '../billing/pricing.js';
import {
  refreshSettings, getEffectivePaymentConfig,
  getEffectiveAuthConfig,
  getEffectiveSiteConfig,
} from '../services/platformConfigService.js';
import { getServerEvents, clearServerEvents, recordServerEvent } from '../services/serverMonitorService.js';
import { resetRateLimits, getRateLimitStats } from '../middleware/rateLimit.js';
import { checkPostgresConnection, getPostgresConfig } from '../db/postgres.js';
import { getSupabasePublicConfig, isSupabaseConfigured, verifySupabaseToken } from '../services/supabaseService.js';
import { isSafeHttpOrRelativeUrl } from '../services/htmlSanitizer.js';
import { getEffectiveCaptchaConfig } from '../services/captchaService.js';
import { runMigration as runPostgresMigration } from '../db/migrateToPostgres.js';

export const adminRouter = express.Router();

async function generateReadableAdminId(fullName) {
  const firstWord = (fullName || 'ADMIN').trim().split(/\s+/)[0] || 'ADMIN';
  const cleanPrefix = firstWord.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8) || 'ADMIN';
  for (let i = 0; i < 25; i++) {
    const digits = crypto.randomInt(1000, 9999);
    const candidate = `ADM-${cleanPrefix}-${digits}`;
    const existing = (await adminStore.get('SELECT 1 FROM users WHERE UPPER(admin_uid) = UPPER(?)', candidate));
    if (!existing) return candidate;
  }
  return `ADM-${cleanPrefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function maskEmail(email) {
  const parts = (email || '').split('@');
  if (parts.length !== 2) return email || '';
  const [local, domain] = parts;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

// In-memory rate limiting and brute force defense
const failedAttempts = new Map(); // key -> { count, firstAttempt, lockedUntil }

function checkRateLimit(key, maxAttempts, lockDurationMs) {
  const now = Date.now();
  const rec = failedAttempts.get(key);
  if (!rec) return { allowed: true };

  if (rec.lockedUntil && rec.lockedUntil > now) {
    const remainingSec = Math.ceil((rec.lockedUntil - now) / 1000);
    return { allowed: false, remainingSec };
  }

  // If window expired (15 min) and not locked, reset
  if (now - rec.firstAttempt > 15 * 60 * 1000) {
    failedAttempts.delete(key);
    return { allowed: true };
  }

  return { allowed: true, count: rec.count };
}

function recordFailure(key, maxAttempts, lockDurationMs) {
  const now = Date.now();
  const rec = failedAttempts.get(key) || { count: 0, firstAttempt: now, lockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= maxAttempts) {
    rec.lockedUntil = now + lockDurationMs;
  }
  failedAttempts.set(key, rec);
  return rec;
}

function resetRateLimit(key) {
  failedAttempts.delete(key);
}

async function workspaceOwner(email) {
  if (!email || email !== process.env.ADMIN_EMAIL?.trim().toLowerCase()) return null;
  const columns = 'id, role, is_verified, approval_status, full_name';
  const member = await adminStore.get(`SELECT ${columns} FROM users WHERE email=?`,email);
  if (member?.role !== 'recruiter') return null;
  if (!member.is_verified || member.approval_status !== 'approved') return {denied:true};
  // Keep the owner session separate from the recruiter's workspace identity.
  return {id:'owner:' + member.id, email, full_name:member.full_name,
    org_id:'org_platform_admins', admin_uid:'OWNER', role:'superadmin'};
}

/**
 * Strict Admin Authentication Middleware
 * Only allows verified users with role = 'superadmin' and non-suspended status
 */
export async function requireAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Admin authorization header required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ error: 'Admin session expired or invalid. Please log in again.' });
    }
    if (decoded.type !== 'admin_session' || decoded.role !== 'superadmin') {
      return res.status(403).json({ error: 'Access denied: Super Administrator privileges required' });
    }

    const permission = await permissionFor(decoded);
    if (!allowed(permission, req.route.path, req.method)) {
      return res.status(403).json({error:'Access denied for this session.'});
    }
    if (permission === 'owner' && decoded.id?.startsWith('owner:')) {
      const principal = await workspaceOwner(decoded.email);
      if (!principal || principal.denied || principal.id !== decoded.id) {
        return res.status(403).json({error:'Active verified owner required.'});
      }
      req.adminSession = decoded.session;
      req.admin = {...principal, permission};
      return next();
    }
    let adminUser = (await adminStore.get(`
      SELECT id, org_id, full_name, email, admin_uid, role, is_verified, approval_status 
      FROM users 
      WHERE id = ? AND role = 'superadmin'
    `, decoded.id));

    if (!adminUser) {
      return res.status(401).json({ error: 'Admin account not found or session reset. Please sign in.' });
    }

    if (adminUser.approval_status === 'suspended') {
      return res.status(403).json({ error: 'This admin account has been suspended' });
    }

    if (!adminUser.is_verified || adminUser.approval_status !== 'approved' || adminUser.email !== decoded.email) {
      return res.status(403).json({error:'Active verified administrator required.'});
    }
    req.adminSession = decoded.session;
    req.admin = {...adminUser, permission};
    next();
  } catch (err) {
    recordServerEvent({level:'error',source:'admin.auth',message:err.message});
    res.status(503).json({error:'Admin verification unavailable.'});
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. ADMIN AUTHENTICATION & UNIQUE ADMIN ID ONBOARDING
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Public check for Platform Admin Registration Status
 */
adminRouter.get('/auth/status', async (req, res) => {
  try {
    const adminCount = (await adminStore.get("SELECT COUNT(*) as c FROM users WHERE role = 'superadmin'")).c;

    res.json({
      success: true,
      unlimited: true,
      maxSeats: null,
      registeredAdmins: adminCount,
      canRegister: false,
      invitationRequired: true
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Step 1: Admin Registration Request
 * Requires an active email-bound invitation. Dispatches 6-digit Email OTP.
 */
adminRouter.post('/auth/register-request', async (req, res) => {
  const ipKey = `reg_${req.ip}`;
  const rateCheck = checkRateLimit(ipKey, 10, 15 * 60 * 1000);
  if (!rateCheck.allowed) {
    return res.status(429).json({
      error: `Security Lockout: Too many registration attempts. Please wait ${rateCheck.remainingSec}s.`
    });
  }

  try {
    const { email, fullName, password } = req.body || {};
    const cleanName = (fullName || '').trim();
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ error: 'Full Name (at least 2 characters) is required.' });
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid admin email address is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    if (!await validInvitation(req.body.inviteToken, cleanEmail)) {
      return res.status(403).json({ error: 'A valid admin invitation for this email is required.' });
    }
    const existing = (await adminStore.get('SELECT id, role, full_name, admin_uid FROM users WHERE email = ?', cleanEmail));
    if (existing) {
      if (existing.role === 'superadmin') {
        return res.status(400).json({
          error: `This email (${cleanEmail}) is already registered as an Admin (ID: ${existing.admin_uid || 'Assigned'}). Switch to Admin Login using your Name and Unique ID.`,
          isAlreadyRegistered: true,
          email: cleanEmail,
          adminUid: existing.admin_uid,
          fullName: existing.full_name
        });
      }
      return res.status(400).json({ error: 'An account with this email already exists on the platform.' });
    }

    const otpResult = await generateAndSendAdminOtp(cleanEmail, 'signup_verify', cleanName);

    if (!otpResult.emailSent) return res.status(503).json({error: 'Could not send verification email. Ask your administrator to check email delivery.'});
    res.json({success: true, message: 'Check your inbox for your verification code.'});
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Step 2: Verify OTP, Create Admin Account & Generate Readable Unique Admin ID
 */
adminRouter.post('/auth/register-verify', async (req, res) => {
  const ipKey = `reg_${req.ip}`;
  const rateCheck = checkRateLimit(ipKey, 10, 15 * 60 * 1000);
  if (!rateCheck.allowed) {
    return res.status(429).json({ error: `Too many verification attempts. Please wait ${rateCheck.remainingSec}s.` });
  }

  try {
    const { email, otp, fullName, password, phone } = req.body || {};
    const cleanName = (fullName || '').trim();
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanName || !cleanEmail || !otp || !password) {
      return res.status(400).json({ error: 'Name, email, password, and OTP are required.' });
    }

    if (!await validInvitation(req.body.inviteToken, cleanEmail)) {
      return res.status(403).json({ error: 'A valid admin invitation for this email is required.' });
    }
    const existing = (await adminStore.get('SELECT id FROM users WHERE email = ?', cleanEmail));
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    if (typeof password !== 'string' || password.length < 8) return res.status(400).json({error:'Use at least eight characters for your password.'});
    const verification = await verifyAdminOtp(cleanEmail, otp, 'signup_verify');
    if (!verification.valid) {
      recordFailure(ipKey, 10, 15 * 60 * 1000);
      await new Promise(r => setTimeout(r, 800));
      return res.status(400).json({ error: verification.error });
    }

    resetRateLimit(ipKey);

    const adminUserId = 'usr_adm_' + crypto.randomUUID();
    const adminOrgId = 'org_platform_admins';
    const adminUid = await generateReadableAdminId(cleanName);
    const passHash = hashPassword(password);

    await registerInvitedAdmin(req.body.inviteToken, [adminUserId, adminOrgId, cleanName, (phone || '').trim(), cleanEmail, passHash, adminUid]);

    await logActivity({
      action: 'ADMIN_REGISTERED',
      actorType: 'admin',
      actorId: adminUserId,
      actorEmail: cleanEmail,
      actorName: cleanName,
      orgId: adminOrgId,
      entityType: 'user',
      entityId: adminUserId,
      details: { adminUid }
    });

    try {
      await sendPlatformEmail({
        to: cleanEmail,
        subject: `Welcome to FlexHire Admin — Your Unique ID: ${adminUid}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px;">
            <h2 style="margin: 0 0 8px; color: #ffffff;">Welcome, ${cleanName}!</h2>
            <p style="color: #94a3b8; font-size: 14px; margin: 0 0 18px;">Your FlexHire admin account is ready. Request a one-time access code from your owner after signing in.</p>
            <div style="background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 16px; margin-bottom: 18px;">
              <div style="font-size: 12px; color: #94a3b8; margin-bottom: 4px;">Your Unique Admin ID (Required for Login):</div>
              <div style="font-family: 'Courier New', monospace; font-size: 22px; font-weight: 800; color: #818cf8; letter-spacing: 1px;">${adminUid}</div>
            </div>
            <p style="font-size: 13px; color: #cbd5e1; margin: 0;">Whenever you sign in, enter your Name (<strong>${cleanName}</strong>) and Unique Admin ID (<strong>${adminUid}</strong>). We will send an OTP to <strong>${cleanEmail}</strong>.</p>
          </div>
        `
      });
    } catch (emailErr) {
      console.warn('Welcome email notice:', emailErr.message);
    }

    const adminProfilePayload = {
      id: adminUserId,
      org_id: adminOrgId,
      email: cleanEmail,
      full_name: cleanName,
      admin_uid: adminUid,
      role: 'superadmin'
    };
    const token = pendingAdmin(adminProfilePayload);
    const profileToken = createSignedAdminProfileReceipt(adminProfilePayload);

    res.json({
      success: true,
      message: 'Super Administrator account created and verified successfully!',
      token,
      profileToken,
      adminUid,
      user: {
        id: adminUserId,
        fullName: cleanName,
        email: cleanEmail,
        admin_uid: adminUid,
        role: 'superadmin'
      }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Step 1 for Login: Validate Admin Name & Unique Admin ID, look up linked email, and send Email OTP.
 * Hardened with IP & ID rate limiting against brute-force attacks.
 */
adminRouter.post('/auth/login-request', async (req, res) => {
  const ipKey = `ip_${req.ip}_login`;
  const ipRate = checkRateLimit(ipKey, 5, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    await logActivity({
      action: 'SECURITY_ALERT_BRUTE_FORCE_BLOCKED',
      ipAddress: req.ip,
      details: { reason: 'IP temporarily locked out due to excessive failed login attempts' }
    });
    return res.status(429).json({
      error: `Security Lockout: Too many failed login attempts from your IP. Access blocked for ${ipRate.remainingSec}s.`
    });
  }

  try {
    const { name, fullName, adminId, admin_uid } = req.body || {};
    const cleanName = (name || fullName || '').trim().replace(/\s+/g, ' ');
    const cleanAdminId = (adminId || admin_uid || '').trim().toUpperCase();

    if (!cleanName || !cleanAdminId) {
      recordFailure(ipKey, 5, 15 * 60 * 1000);
      return res.status(400).json({ error: 'Admin Name and Unique Admin ID are required.' });
    }

    const idKey = `id_${cleanAdminId}_login`;
    const idRate = checkRateLimit(idKey, 5, 15 * 60 * 1000);
    if (!idRate.allowed) {
      return res.status(429).json({
        error: `Security Lockout: Account temporarily locked due to excessive failed attempts. Please wait ${idRate.remainingSec}s.`
      });
    }

    let user = (await adminStore.get("SELECT * FROM users WHERE UPPER(admin_uid) = UPPER(?) AND role = 'superadmin'", cleanAdminId));

    const dbNormalizedName = (user?.full_name || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!user || dbNormalizedName !== cleanName.toLowerCase()) {
      recordFailure(ipKey, 5, 15 * 60 * 1000);
      recordFailure(idKey, 5, 15 * 60 * 1000);
      await logActivity({
        action: 'FAILED_ADMIN_LOGIN',
        actorName: cleanName,
        ipAddress: req.ip,
        details: { attemptedAdminId: cleanAdminId, reason: 'Invalid Name or Unique Admin ID' }
      });
      await new Promise(r => setTimeout(r, 800));
      return res.status(401).json({ error: 'Invalid Admin Name or Unique Admin ID.' });
    }

    if (user.approval_status === 'suspended') {
      return res.status(403).json({ error: 'This admin account has been suspended.' });
    }

    const otpResult = await generateAndSendAdminOtp(user.email, 'login_verify', user.full_name);

    if (!otpResult.emailSent) return res.status(503).json({error:'Could not deliver your verification code. Contact your administrator.'});
    res.json({
      success: true,
      message: 'Check your email for your sign-in code.',
      adminUid: user.admin_uid,
      name: user.full_name,
      emailHint: maskEmail(user.email),
      emailSent: otpResult.emailSent,
      profileToken: createSignedAdminProfileReceipt(user),
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Step 2 for Login: Verify Email OTP via Unique Admin ID & Return Admin JWT Token
 */
adminRouter.post('/auth/login-verify', async (req, res) => {
  const ipKey = `ip_${req.ip}_login`;
  const ipRate = checkRateLimit(ipKey, 5, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({
      error: `Security Lockout: Too many failed verification attempts. Access blocked for ${ipRate.remainingSec}s.`
    });
  }

  try {
    const { adminId, admin_uid, otp } = req.body || {};
    const cleanAdminId = (adminId || admin_uid || '').trim().toUpperCase();

    if (!cleanAdminId || !otp) {
      return res.status(400).json({ error: 'Unique Admin ID and OTP code are required.' });
    }

    const idKey = `id_${cleanAdminId}_login`;
    let user = (await adminStore.get("SELECT * FROM users WHERE UPPER(admin_uid) = UPPER(?) AND role = 'superadmin'", cleanAdminId));
    if (!user) {
      return res.status(404).json({ error: 'Admin user not found.' });
    }

    const verification = await verifyAdminOtp(user.email, otp, 'login_verify');
    if (!verification.valid) {
      recordFailure(ipKey, 5, 15 * 60 * 1000);
      recordFailure(idKey, 5, 15 * 60 * 1000);
      await new Promise(r => setTimeout(r, 800));
      return res.status(400).json({ error: verification.error });
    }

    resetRateLimit(ipKey);
    resetRateLimit(idKey);

    (await adminStore.run('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', user.id));

    await logActivity({
      action: 'ADMIN_LOGIN',
      actorType: 'admin',
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.full_name,
      orgId: user.org_id,
      ipAddress: req.ip,
      details: { adminUid: user.admin_uid, timestamp: new Date().toISOString() }
    });

    const token = pendingAdmin({
      id: user.id,
      org_id: user.org_id,
      email: user.email,
      full_name: user.full_name,
      admin_uid: user.admin_uid,
      role: 'superadmin'
    });
    const refreshedProfileToken = createSignedAdminProfileReceipt(user);

    res.json({
      success: true,
      token,
      profileToken: refreshedProfileToken,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        admin_uid: user.admin_uid,
        role: 'superadmin'
      }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Step 1 for Password Reset: Request OTP
 */
adminRouter.post('/auth/forgot-password-request', async (req, res) => {
  const ipKey = `ip_${req.ip}_reset`;
  const ipRate = checkRateLimit(ipKey, 5, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({ error: `Too many requests. Please wait ${ipRate.remainingSec}s.` });
  }

  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ error: 'Administrator email is required' });

    const cleanEmail = email.toLowerCase().trim();
    const user = (await adminStore.get("SELECT * FROM users WHERE email = ? AND role = 'superadmin'", cleanEmail));

    if (!user) {
      return res.status(404).json({ error: 'No administrator account found with this email' });
    }

    const otpResult = await generateAndSendAdminOtp(cleanEmail, 'reset_password', user.full_name || 'Administrator');

    if (!otpResult.emailSent) return res.status(503).json({error:'Could not deliver your verification code.'});
    res.json({
      success: true,
      message: 'Check your email for a reset code.',
      email: cleanEmail,
      emailSent: otpResult.emailSent,
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Step 2 for Password Reset: Verify OTP & Update Password
 */
adminRouter.post('/auth/forgot-password-verify', async (req, res) => {
  const ipKey = `ip_${req.ip}_reset`;
  const ipRate = checkRateLimit(ipKey, 5, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({ error: `Too many verification attempts. Please wait ${ipRate.remainingSec}s.` });
  }

  try {
    const { email, otp, newPassword } = req.body || {};
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ error: 'Email, OTP, and new password are required' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = (await adminStore.get("SELECT * FROM users WHERE email = ? AND role = 'superadmin'", cleanEmail));
    if (!user) {
      return res.status(404).json({ error: 'Admin account not found' });
    }

    const verification = await verifyAdminOtp(cleanEmail, otp, 'reset_password');
    if (!verification.valid) {
      recordFailure(ipKey, 5, 15 * 60 * 1000);
      await new Promise(r => setTimeout(r, 1000));
      return res.status(400).json({ error: verification.error });
    }

    // Hash new password and update in database
    const newHash = hashPassword(newPassword);
    (await adminStore.run('UPDATE users SET password_hash = ? WHERE id = ?', newHash, user.id));

    // Clear failed attempts so user is not locked out
    resetRateLimit(`ip_${req.ip}_login`);
    resetRateLimit(`email_${cleanEmail}_login`);
    resetRateLimit(ipKey);

    await logActivity({
      action: 'ADMIN_PASSWORD_RESET',
      actorType: 'admin',
      actorId: user.id,
      actorEmail: cleanEmail,
      actorName: user.full_name,
      orgId: user.org_id,
      ipAddress: req.ip,
      details: { timestamp: new Date().toISOString() }
    });

    res.json({
      success: true,
      message: 'Password reset successfully! You can now log in with your new password.'
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Supabase Auth Token Exchange for Superadmin Gateway
 */
adminRouter.post('/auth/supabase-exchange', async (req, res) => {
  try {
    const accessToken = (req.body?.accessToken || '').trim();
    if (!accessToken) {
      return res.status(400).json({ error: 'Supabase accessToken is required.' });
    }

    const sbUser = await verifySupabaseToken(accessToken);
    if (!sbUser?.email_confirmed_at || !sbUser.email) {
      return res.status(401).json({ error: 'Invalid or expired Supabase session.' });
    }

    if (!sbUser.email_confirmed_at) return res.status(403).json({error:'Verify your email first.'});
    const cleanEmail = sbUser.email.toLowerCase().trim();
    const displayName = (sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || cleanEmail.split('@')[0] || 'Platform Admin').trim();

    const principal = await workspaceOwner(cleanEmail);
    if (principal?.denied) return res.status(403).json({error:'Active verified owner required.'});
    if (principal) {
      await logActivity({action:'ADMIN_LOGIN_SUPABASE', actorType:'admin', actorId:principal.id,
        actorEmail:cleanEmail, actorName:principal.full_name, ipAddress:req.ip});
      return res.set('Cache-Control','no-store').json({success:true, token:pendingAdmin(principal), user:principal});
    }

    let adminUser = (await adminStore.get(`SELECT * FROM users WHERE email = ?`, cleanEmail));


    if (adminUser && adminUser.role !== 'superadmin') {
      return res.status(403).json({
        error: `Access denied: ${cleanEmail} is registered as a recruiter, not a Superadmin.`
      });
    }

    if (!adminUser) {
      // Only the explicitly configured founding owner can bootstrap through verified OAuth.
      if (!sbUser.email_confirmed_at || cleanEmail !== process.env.ADMIN_EMAIL?.trim().toLowerCase()) {
        return res.status(403).json({
          error: `No Superadmin account found for ${cleanEmail}. Please register an Admin ID first or sign in with an authorized admin email.`
        });
      }

      const adminUserId = 'usr_adm_' + crypto.randomUUID();
      const adminOrgId = 'org_platform_admins';
      const adminUid = await generateReadableAdminId(displayName);
      const randomPassHash = hashPassword(crypto.randomUUID());

      await teamWrite([
        ["INSERT INTO organizations(id,name) VALUES (?,'Platform Operations') ON CONFLICT(id) DO NOTHING",[adminOrgId]],
        [`INSERT INTO users(id,org_id,full_name,email,password_hash,role,admin_uid,is_verified,approval_status,last_login_at)
          VALUES(?,?,?,?,?,'superadmin',?,1,'approved',CURRENT_TIMESTAMP)`,[adminUserId,adminOrgId,displayName,cleanEmail,randomPassHash,adminUid]]
      ]);

      adminUser = (await adminStore.get(`SELECT * FROM users WHERE id = ?`, adminUserId));
    } else {
      if (adminUser.approval_status === 'suspended' || adminUser.approval_status === 'rejected') {
        return res.status(403).json({ error: 'This administrator account has been suspended.' });
      }
      (await adminStore.run(`UPDATE users SET is_verified = 1, last_login_at = CURRENT_TIMESTAMP WHERE id = ?`, adminUser.id));
    }

    const token = pendingAdmin({
      id: adminUser.id,
      org_id: adminUser.org_id,
      email: adminUser.email,
      role: 'superadmin',
      admin_uid: adminUser.admin_uid,
      full_name: adminUser.full_name
    });

    await logActivity({
      action: 'ADMIN_LOGIN_SUPABASE',
      actorType: 'admin',
      actorId: adminUser.id,
      actorEmail: adminUser.email,
      actorName: adminUser.full_name,
      orgId: adminUser.org_id,
      entityType: 'user',
      entityId: adminUser.id,
      details: { adminUid: adminUser.admin_uid, provider: sbUser.app_metadata?.provider || 'supabase' },
      ipAddress: req.ip
    });

    res.json({
      success: true,
      token,
      user: {
        id: adminUser.id,
        full_name: adminUser.full_name,
        email: adminUser.email,
        admin_uid: adminUser.admin_uid,
        role: adminUser.role
      }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Verify Current Admin Session
 */
mountAccess(adminRouter, requireAdmin);
mountSupport(adminRouter, requireAdmin);
adminRouter.get('/auth/me', (req, res, next) => {
  const claims = verifyToken(req.headers.authorization?.split(' ')[1]);
  if (claims?.type === 'admin_pending') {
    return res.json({pending:true, owner:claims.email === process.env.ADMIN_EMAIL?.trim().toLowerCase()});
  }
  return requireAdmin(req,res,next);
}, async (req, res) => {
  res.json({
    success: true,
    user: req.admin
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. PLATFORM OVERVIEW & LIVE METRICS
// ─────────────────────────────────────────────────────────────────────────────

adminRouter.get('/stats', requireAdmin, async (req, res) => {
  try {
    const userAgg = (await adminStore.get(`
      SELECT
        SUM(CASE WHEN role != 'superadmin' THEN 1 ELSE 0 END) as total_users,
        SUM(CASE WHEN role != 'superadmin' AND approval_status = 'pending_approval' THEN 1 ELSE 0 END) as pending_users,
        SUM(CASE WHEN role != 'superadmin' AND approval_status = 'approved' THEN 1 ELSE 0 END) as approved_users,
        SUM(CASE WHEN role != 'superadmin' AND approval_status = 'suspended' THEN 1 ELSE 0 END) as suspended_users,
        SUM(CASE WHEN role = 'superadmin' THEN 1 ELSE 0 END) as admin_seats
      FROM users
    `));

    const intvAgg = (await adminStore.get(`
      SELECT
        COUNT(*) as total_interviews,
        SUM(CASE WHEN state IN ('completed', 'report_ready') THEN 1 ELSE 0 END) as completed_interviews,
        SUM(CASE WHEN state = 'in_progress' THEN 1 ELSE 0 END) as in_progress_interviews,
        SUM(CASE WHEN state = 'disqualified' THEN 1 ELSE 0 END) as disqualified_interviews,
        SUM(CASE WHEN started_at IS NOT NULL OR state IN ('in_progress','completed','report_ready','disqualified') THEN 1 ELSE 0 END) as attempted_interviews
      FROM interviews
    `));

    const countsAgg = (await adminStore.get(`
      SELECT
        (SELECT COUNT(*) FROM organizations WHERE id != 'org_platform_admins') as total_orgs,
        (SELECT COUNT(*) FROM jobs) as total_jobs,
        (SELECT COUNT(*) FROM candidates) as total_candidates,
        (SELECT COUNT(*) FROM platform_activities WHERE date(created_at) = date('now')) as today_activities,
        (SELECT COUNT(*) FROM feedbacks) as total_feedbacks
    `));

    const tokenStats = (await adminStore.get(`
      SELECT 
        COALESCE(SUM(input_tokens), 0) as total_input,
        COALESCE(SUM(output_tokens), 0) as total_output,
        COALESCE(SUM(est_cost), 0) as total_cost_inr
      FROM usage_events
    `));

    // Candidate funnel data
    const funnelData = {
      invited: intvAgg.total_interviews || 0,
      attempted: intvAgg.attempted_interviews || 0,
      completed: intvAgg.completed_interviews || 0,
      disqualified: intvAgg.disqualified_interviews || 0,
      live: intvAgg.in_progress_interviews || 0,
      pending: Math.max(0, (intvAgg.total_interviews || 0) - (intvAgg.attempted_interviews || 0))
    };

    // Score distribution buckets: 0-10, 10-20, ..., 90-100
    let scoreDistribution = [];
    try {
      scoreDistribution = (await adminStore.all(`
        SELECT
          CASE
            WHEN json_extract(r.json, '$.overall_score') < 10 THEN '0-9'
            WHEN json_extract(r.json, '$.overall_score') < 20 THEN '10-19'
            WHEN json_extract(r.json, '$.overall_score') < 30 THEN '20-29'
            WHEN json_extract(r.json, '$.overall_score') < 40 THEN '30-39'
            WHEN json_extract(r.json, '$.overall_score') < 50 THEN '40-49'
            WHEN json_extract(r.json, '$.overall_score') < 60 THEN '50-59'
            WHEN json_extract(r.json, '$.overall_score') < 70 THEN '60-69'
            WHEN json_extract(r.json, '$.overall_score') < 80 THEN '70-79'
            WHEN json_extract(r.json, '$.overall_score') < 90 THEN '80-89'
            ELSE '90-100'
          END as range,
          COUNT(*) as count
        FROM reports r
        WHERE json_extract(r.json, '$.overall_score') IS NOT NULL
          AND typeof(json_extract(r.json, '$.overall_score')) IN ('integer','real')
        GROUP BY range
        ORDER BY range
      `));
    } catch { scoreDistribution = []; }

    // Top 5 active companies
    let topCompanies = [];
    try {
      topCompanies = (await adminStore.all(`
        SELECT o.id, o.name, o.plan, o.included_interviews,
          (SELECT COUNT(*) FROM jobs j WHERE j.org_id = o.id) as job_count,
          (SELECT COUNT(*) FROM interviews i JOIN jobs j2 ON i.job_id = j2.id WHERE j2.org_id = o.id) as interview_count,
          (SELECT COUNT(*) FROM interviews i2 JOIN jobs j3 ON i2.job_id = j3.id WHERE j3.org_id = o.id AND i2.state IN ('completed','report_ready')) as completed_count,
          (SELECT COUNT(*) FROM interviews i3 JOIN jobs j4 ON i3.job_id = j4.id WHERE j4.org_id = o.id AND i3.state = 'in_progress') as live_count
        FROM organizations o
        WHERE o.id != 'org_platform_admins'
        ORDER BY interview_count DESC
        LIMIT 5
      `));
    } catch { topCompanies = []; }

    // Quick action items
    const quickActions = [];
    try {
      const liveCount = intvAgg.in_progress_interviews || 0;
      if (liveCount > 0) quickActions.push({ type: 'live', label: `${liveCount} interview(s) happening right now`, icon: 'broadcast', tone: 'warning' });
      const pendingUsers = userAgg.pending_users || 0;
      if (pendingUsers > 0) quickActions.push({ type: 'approval', label: `${pendingUsers} recruiter(s) awaiting approval`, icon: 'person-check', tone: 'danger' });
      const expiringCount = (await adminStore.get(`SELECT COUNT(*) as c FROM interviews WHERE state = 'created' AND expires_at IS NOT NULL AND datetime(expires_at) < datetime('now', '+24 hours') AND datetime(expires_at) > datetime('now')`))?.c || 0;
      if (expiringCount > 0) quickActions.push({ type: 'expiring', label: `${expiringCount} interview link(s) expiring in 24h`, icon: 'clock-history', tone: 'warning' });
      const feedbacksToday = (await adminStore.get(`SELECT COUNT(*) as c FROM feedbacks WHERE date(created_at) = date('now')`))?.c || 0;
      if (feedbacksToday > 0) quickActions.push({ type: 'feedback', label: `${feedbacksToday} new feedback(s) submitted today`, icon: 'chat-heart', tone: 'info' });
    } catch { /* non-critical */ }

    // Average score
    let avgScore = null;
    try {
      const avg = (await adminStore.get(`SELECT AVG(json_extract(r.json, '$.overall_score')) as avg_score FROM reports r WHERE json_extract(r.json, '$.overall_score') IS NOT NULL AND typeof(json_extract(r.json, '$.overall_score')) IN ('integer','real')`));
      if (avg?.avg_score !== null && avg?.avg_score !== undefined) avgScore = Math.round(avg.avg_score);
    } catch { /* skip */ }

    // Completion rate
    const completionRate = funnelData.attempted > 0 ? Math.round((funnelData.completed / funnelData.attempted) * 100) : 0;

    const settingApproval = (await adminStore.get("SELECT value FROM platform_settings WHERE key = 'require_admin_approval'"));

    // 7-day trend series for Analytics Charts & Graphs
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7Days.push(d.toISOString().slice(0, 10));
    }

    const dailyInterviewsRows = (await adminStore.all(`
      SELECT date(started_at) as day, COUNT(*) as count 
      FROM interviews 
      WHERE started_at IS NOT NULL AND date(started_at) >= date('now', '-6 days')
      GROUP BY date(started_at)
    `));
    const dailyInterviewsMap = new Map(dailyInterviewsRows.map(r => [r.day, r.count]));

    const dailyUsersRows = (await adminStore.all(`
      SELECT date(created_at) as day, COUNT(*) as count 
      FROM users 
      WHERE role != 'superadmin' AND date(created_at) >= date('now', '-6 days')
      GROUP BY date(created_at)
    `));
    const dailyUsersMap = new Map(dailyUsersRows.map(r => [r.day, r.count]));

    const dailyActivitiesRows = (await adminStore.all(`
      SELECT date(created_at) as day, COUNT(*) as count 
      FROM platform_activities 
      WHERE date(created_at) >= date('now', '-6 days')
      GROUP BY date(created_at)
    `));
    const dailyActivitiesMap = new Map(dailyActivitiesRows.map(r => [r.day, r.count]));

    const chartSeries = {
      labels: last7Days.map(d => {
        const parts = d.split('-');
        return `${parts[1]}/${parts[2]}`;
      }),
      days: last7Days,
      interviews: last7Days.map(d => dailyInterviewsMap.get(d) || 0),
      users: last7Days.map(d => dailyUsersMap.get(d) || 0),
      activities: last7Days.map(d => dailyActivitiesMap.get(d) || 0)
    };

    res.json({
      success: true,
      stats: {
        users: {
          total: userAgg.total_users || 0,
          pending: userAgg.pending_users || 0,
          approved: userAgg.approved_users || 0,
          suspended: userAgg.suspended_users || 0
        },
        orgs: countsAgg.total_orgs || 0,
        jobs: countsAgg.total_jobs || 0,
        interviews: {
          total: intvAgg.total_interviews || 0,
          completed: intvAgg.completed_interviews || 0,
          inProgress: intvAgg.in_progress_interviews || 0,
          disqualified: intvAgg.disqualified_interviews || 0,
          attempted: intvAgg.attempted_interviews || 0
        },
        candidates: countsAgg.total_candidates || 0,
        feedbacks: countsAgg.total_feedbacks || 0,
        tokens: {
          inputTokens: tokenStats.total_input,
          outputTokens: tokenStats.total_output,
          estCostInr: tokenStats.total_cost_inr,
          estCostUsd: +(tokenStats.total_cost_inr / 85).toFixed(2)
        },
        admins: {
          occupied: userAgg.admin_seats || 0,
          max: null,
          remaining: null,
          unlimited: true
        },
        funnel: funnelData,
        scoreDistribution,
        topCompanies,
        quickActions,
        avgScore,
        completionRate,
        activitiesToday: countsAgg.today_activities || 0,
        requireAdminApproval: settingApproval?.value === '1',
        charts: chartSeries
      }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. REAL-TIME ACTIVITY STREAM & HIERARCHICAL INTERVIEWER FOLDER TREE
// ─────────────────────────────────────────────────────────────────────────────

function safeJsonParse(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function buildInterviewerActivityTree() {
  const orgRows = (await adminStore.all(`
    SELECT id, name, website, industry, company_size, country, plan, included_interviews, created_at
    FROM organizations
    WHERE id != 'org_platform_admins'
    ORDER BY created_at DESC
  `));

  const userRows = (await adminStore.all(`
    SELECT id, org_id, full_name, email, phone, job_title, role, is_verified,
           COALESCE(approval_status, 'approved') as approval_status, admin_notes, last_login_at, created_at
    FROM users
    WHERE role != 'superadmin'
    ORDER BY created_at DESC
  `));

  const jobRows = (await adminStore.all(`
    SELECT id, org_id, title, category, skills, experience_required, level, purpose,
           max_minutes, max_questions, custom_questions, assessment_rules,
           selected_threshold, borderline_threshold,
           terminal_required, word_editor_required, resume_required, show_timer, auto_submit_timer, created_at
    FROM jobs
    ORDER BY created_at DESC
  `));

  const interviewRows = (await adminStore.all(`
    SELECT
      i.id, i.job_id, i.candidate_id, i.state, i.started_at, i.ended_at, i.expires_at,
      i.link_timer_minutes, i.proctor_warnings, i.disqualified_reason, i.proctor_logs,
      i.dispatch_channel, i.dispatch_status, i.source, i.dsa_result,
      j.org_id as job_org_id,
      c.name as candidate_name, c.email as candidate_email, c.phone as candidate_phone,
      c.resume_text, c.consent_at, c.source as candidate_source, c.created_at as candidate_created_at,
      r.json as report_json, r.model as report_model, r.manual_decision, r.created_at as report_created_at,
      r.reviewed_by, r.reviewer_note,
      (SELECT COUNT(*) FROM turns t WHERE t.interview_id = i.id) as turns_count,
      (SELECT COALESCE(SUM(u.input_tokens + u.output_tokens), 0) FROM usage_events u WHERE u.interview_id = i.id) as tokens_used,
      (SELECT COALESCE(SUM(u.est_cost), 0) FROM usage_events u WHERE u.interview_id = i.id) as est_cost
    FROM interviews i
    JOIN jobs j ON i.job_id = j.id
    JOIN candidates c ON i.candidate_id = c.id
    LEFT JOIN reports r ON r.interview_id = i.id
    ORDER BY COALESCE(i.started_at, i.expires_at, c.created_at) DESC
  `));

  const activityRows = (await adminStore.all(`
    SELECT id, action, actor_type, actor_id, actor_email, actor_name, org_id, entity_type, entity_id, details, ip_address, created_at
    FROM platform_activities
    ORDER BY created_at DESC
    LIMIT 500
  `)).map(a => ({ ...a, details: safeJsonParse(a.details, a.details) }));

  const orderRows = (await adminStore.all(`
    SELECT id, org_id, type, plan_id, quantity, duration_minutes, amount_usd, status, paid_at, created_at
    FROM billing_orders
    ORDER BY created_at DESC
    LIMIT 250
  `));

  const feedbackRows = (await adminStore.all(`
    SELECT id, user_name, user_email, rating, category, message, source_page, email_sent, created_at
    FROM feedbacks
    ORDER BY created_at DESC
    LIMIT 200
  `));

  const orgMap = new Map();
  const emailToOrgId = new Map();
  const userByIdMap = new Map();
  const userByEmailMap = new Map();

  for (const org of orgRows) {
    orgMap.set(org.id, {
      ...org,
      recruiters: [],
      jobs: [],
      activities: [],
      orders: [],
      feedbacks: [],
      summary: {
        recruiterCount: 0,
        jobCount: 0,
        interviewCount: 0,
        completedCount: 0,
        liveCount: 0,
        disqualifiedCount: 0,
        activityCount: 0,
        orderCount: 0,
        feedbackCount: 0,
        attemptedCount: 0,
        successfulCount: 0,
        borderlineCount: 0,
        rejectedCount: 0,
        pendingCount: 0,
        avgScore: null,
        totalTokens: 0,
        totalCostInr: 0,
        lastActiveAt: org.created_at || null
      }
    });
  }

  function classifyInterviewOutcome(row, report, selectedCutoff = 70, borderlineCutoff = 50) {
    if (row.state === 'disqualified') return 'disqualified';
    if (row.manual_decision && ['selected', 'borderline', 'rejected'].includes(row.manual_decision)) {
      return row.manual_decision;
    }
    const score = report?.overall_score;
    if (typeof score === 'number' && Number.isFinite(score)) {
      if (score >= selectedCutoff) return 'selected';
      if (score >= borderlineCutoff) return 'borderline';
      return 'rejected';
    }
    if (row.state === 'completed' || row.state === 'report_ready') {
      const rec = String(report?.recommendation || report?.candidate_verdict || '').toLowerCase();
      if (rec.includes('not ') || rec.includes('no hire') || rec.includes('reject')) return 'rejected';
      if (rec.includes('borderline') || rec.includes('review') || rec.includes('hold')) return 'borderline';
      if (rec.includes('strong hire') || rec.includes('select') || /\bhire\b/.test(rec)) return 'selected';
    }
    return 'pending';
  }

  function createSummaryBase(lastTs = null) {
    return {
      interviewCount: 0,
      totalCandidates: 0,
      attemptedCount: 0,
      completedCount: 0,
      successfulCount: 0,
      borderlineCount: 0,
      rejectedCount: 0,
      liveCount: 0,
      disqualifiedCount: 0,
      pendingCount: 0,
      avgScore: null,
      totalTokens: 0,
      totalCostInr: 0,
      lastActivityAt: lastTs || null
    };
  }

  function ensureOrgNode(orgId, fallbackName = 'Organization Workspace') {
    if (!orgId || orgId === 'org_platform_admins') return null;
    if (!orgMap.has(orgId)) {
      orgMap.set(orgId, {
        id: orgId,
        name: fallbackName,
        website: '',
        industry: '',
        company_size: '',
        country: '',
        plan: 'free_trial',
        included_interviews: 0,
        created_at: null,
        recruiters: [],
        jobs: [],
        activities: [],
        orders: [],
        feedbacks: [],
        summary: {
          recruiterCount: 0,
          jobCount: 0,
          ...createSummaryBase(null),
          activityCount: 0,
          orderCount: 0,
          feedbackCount: 0,
          lastActiveAt: null
        }
      });
    }
    return orgMap.get(orgId);
  }

  function bumpLatest(orgNode, ts) {
    if (!orgNode || !ts) return;
    if (!orgNode.summary.lastActiveAt || new Date(ts) > new Date(orgNode.summary.lastActiveAt)) {
      orgNode.summary.lastActiveAt = ts;
    }
  }

  function bumpJobLatest(jobNode, ts) {
    if (!jobNode || !ts) return;
    if (!jobNode.summary.lastActivityAt || new Date(ts) > new Date(jobNode.summary.lastActivityAt)) {
      jobNode.summary.lastActivityAt = ts;
    }
  }

  const orgScoreAccum = new Map();
  const jobScoreAccum = new Map();
  function recordScore(accumMap, key, score) {
    if (typeof score !== 'number' || !Number.isFinite(score) || !key) return;
    const prev = accumMap.get(key) || { sum: 0, count: 0 };
    prev.sum += score;
    prev.count += 1;
    accumMap.set(key, prev);
  }

  for (const u of userRows) {
    const cleanEmail = (u.email || '').toLowerCase().trim();
    const recNode = {
      ...u,
      activities: [],
      activityCount: 0
    };
    userByIdMap.set(u.id, recNode);
    if (cleanEmail) userByEmailMap.set(cleanEmail, recNode);
    const orgNode = ensureOrgNode(u.org_id, `${u.full_name || 'Recruiter'} Workspace`);
    if (orgNode) {
      orgNode.recruiters.push(recNode);
      orgNode.summary.recruiterCount += 1;
      if (cleanEmail) emailToOrgId.set(cleanEmail, orgNode.id);
      bumpLatest(orgNode, u.last_login_at || u.created_at);
    }
  }

  const jobMap = new Map();
  for (const j of jobRows) {
    const customQs = safeJsonParse(j.custom_questions, []);
    const jobNode = {
      id: j.id,
      org_id: j.org_id,
      title: j.title,
      category: j.category,
      skills: j.skills,
      experience_required: j.experience_required,
      level: j.level,
      purpose: j.purpose,
      max_minutes: j.max_minutes,
      max_questions: j.max_questions,
      custom_questions_count: Array.isArray(customQs) ? customQs.length : 0,
      assessment_rules: j.assessment_rules,
      selected_threshold: j.selected_threshold ?? 70,
      borderline_threshold: j.borderline_threshold ?? 50,
      terminal_required: Boolean(j.terminal_required),
      word_editor_required: Boolean(j.word_editor_required),
      resume_required: Boolean(j.resume_required),
      show_timer: Boolean(j.show_timer),
      auto_submit_timer: Boolean(j.auto_submit_timer),
      created_at: j.created_at,
      created_by_name: null,
      created_by_email: null,
      interviews: [],
      summary: createSummaryBase(j.created_at)
    };
    jobMap.set(j.id, jobNode);
    const orgNode = ensureOrgNode(j.org_id);
    if (orgNode) {
      orgNode.jobs.push(jobNode);
      orgNode.summary.jobCount += 1;
      bumpLatest(orgNode, j.created_at);
    }
  }

  const interviewMap = new Map();
  for (const row of interviewRows) {
    const report = safeJsonParse(row.report_json, null);
    const proctorLogs = safeJsonParse(row.proctor_logs, []);
    const dsaResult = safeJsonParse(row.dsa_result, row.dsa_result);
    const jobNode = jobMap.get(row.job_id);
    const selectedCutoff = jobNode?.selected_threshold ?? 70;
    const borderlineCutoff = jobNode?.borderline_threshold ?? 50;
    const outcomeCategory = classifyInterviewOutcome(row, report, selectedCutoff, borderlineCutoff);
    const attempted = Boolean(
      row.started_at ||
      row.ended_at ||
      ['in_progress', 'completed', 'report_ready', 'disqualified'].includes(row.state)
    );

    let durationSeconds = null;
    if (row.started_at && row.ended_at) {
      const diff = Math.round((new Date(row.ended_at) - new Date(row.started_at)) / 1000);
      if (Number.isFinite(diff) && diff >= 0) durationSeconds = diff;
    }

    const intvNode = {
      id: row.id,
      job_id: row.job_id,
      org_id: row.job_org_id,
      candidate_id: row.candidate_id,
      candidate_name: row.candidate_name,
      candidate_email: row.candidate_email,
      candidate_phone: row.candidate_phone,
      candidate_source: row.candidate_source || row.source || 'direct',
      resume_text: row.resume_text || '',
      invited_at: row.candidate_created_at || null,
      consent_at: row.consent_at,
      state: row.state,
      attempted,
      outcome_category: outcomeCategory,
      manual_decision: row.manual_decision || null,
      started_at: row.started_at,
      ended_at: row.ended_at,
      expires_at: row.expires_at,
      report_created_at: row.report_created_at || null,
      link_timer_minutes: row.link_timer_minutes || null,
      duration_seconds: durationSeconds,
      dispatch_channel: row.dispatch_channel || 'link',
      dispatch_status: row.dispatch_status || 'created',
      proctor_warnings: row.proctor_warnings || 0,
      disqualified_reason: row.disqualified_reason || '',
      proctor_logs: Array.isArray(proctorLogs) ? proctorLogs : [],
      dsa_result: dsaResult || null,
      turns_count: row.turns_count || 0,
      tokens_used: row.tokens_used || 0,
      est_cost: row.est_cost || 0,
      score: report?.overall_score ?? null,
      verdict: report?.candidate_verdict ?? null,
      recommendation: report?.recommendation ?? null,
      overall_summary: report?.overall_summary ?? null,
      hiring_clarification: report?.hiring_clarification ?? null,
      report_model: row.report_model || null,
      reviewed_by: row.reviewed_by || null,
      reviewer_note: row.reviewer_note || null,
      skills_evaluated: Array.isArray(report?.skill_breakdown) ? report.skill_breakdown : (Array.isArray(report?.skills) ? report.skills : []),
      activities: []
    };

    interviewMap.set(row.id, intvNode);
    const candEmail = (row.candidate_email || '').toLowerCase().trim();
    if (candEmail && !emailToOrgId.has(candEmail)) {
      emailToOrgId.set(candEmail, row.job_org_id);
    }

    function applyToSummary(summaryObj) {
      summaryObj.interviewCount += 1;
      summaryObj.totalCandidates += 1;
      summaryObj.totalTokens += intvNode.tokens_used;
      summaryObj.totalCostInr += intvNode.est_cost;
      if (attempted) summaryObj.attemptedCount += 1;
      if (row.state === 'completed' || row.state === 'report_ready') summaryObj.completedCount += 1;
      else if (row.state === 'in_progress') summaryObj.liveCount += 1;
      else if (row.state === 'disqualified') summaryObj.disqualifiedCount += 1;
      else summaryObj.pendingCount += 1;

      if (outcomeCategory === 'selected') summaryObj.successfulCount += 1;
      else if (outcomeCategory === 'borderline') summaryObj.borderlineCount += 1;
      else if (outcomeCategory === 'rejected') summaryObj.rejectedCount += 1;
    }

    if (jobNode) {
      jobNode.interviews.push(intvNode);
      applyToSummary(jobNode.summary);
      recordScore(jobScoreAccum, jobNode.id, intvNode.score);
      bumpJobLatest(jobNode, row.ended_at || row.started_at || row.candidate_created_at);
    }

    const orgNode = ensureOrgNode(row.job_org_id);
    if (orgNode) {
      applyToSummary(orgNode.summary);
      recordScore(orgScoreAccum, orgNode.id, intvNode.score);
      bumpLatest(orgNode, row.ended_at || row.started_at || row.candidate_created_at);
    }
  }

  for (const jobNode of jobMap.values()) {
    const acc = jobScoreAccum.get(jobNode.id);
    if (acc && acc.count > 0) jobNode.summary.avgScore = Math.round(acc.sum / acc.count);
  }
  for (const orgNode of orgMap.values()) {
    const acc = orgScoreAccum.get(orgNode.id);
    if (acc && acc.count > 0) orgNode.summary.avgScore = Math.round(acc.sum / acc.count);
  }

  const directActivities = [];
  for (const act of activityRows) {
    if (act.entity_type === 'interview' && act.entity_id && interviewMap.has(act.entity_id)) {
      interviewMap.get(act.entity_id).activities.push(act);
    }
    if (act.entity_type === 'job' && act.entity_id && jobMap.has(act.entity_id)) {
      const targetJob = jobMap.get(act.entity_id);
      if (!targetJob.created_by_name && (act.actor_name || act.actor_email)) {
        targetJob.created_by_name = act.actor_name || act.actor_email;
        targetJob.created_by_email = act.actor_email || null;
      }
    }
    const actorEmail = (act.actor_email || '').toLowerCase().trim();
    const recNode = (act.actor_id && userByIdMap.get(act.actor_id)) || (actorEmail && userByEmailMap.get(actorEmail));
    if (recNode) {
      recNode.activities.push(act);
      recNode.activityCount += 1;
    }

    const resolvedOrgId = (act.org_id && act.org_id !== 'org_platform_admins' && orgMap.has(act.org_id))
      ? act.org_id
      : (actorEmail && emailToOrgId.get(actorEmail)) || null;

    if (resolvedOrgId && orgMap.has(resolvedOrgId)) {
      const orgNode = orgMap.get(resolvedOrgId);
      orgNode.activities.push(act);
      orgNode.summary.activityCount += 1;
      bumpLatest(orgNode, act.created_at);
    } else {
      directActivities.push(act);
    }
  }

  const directOrders = [];
  for (const ord of orderRows) {
    if (ord.org_id && orgMap.has(ord.org_id)) {
      const orgNode = orgMap.get(ord.org_id);
      orgNode.orders.push(ord);
      orgNode.summary.orderCount += 1;
      bumpLatest(orgNode, ord.paid_at || ord.created_at);
    } else {
      directOrders.push(ord);
    }
  }

  const directFeedbacks = [];
  for (const fb of feedbackRows) {
    const fbEmail = (fb.user_email || '').toLowerCase().trim();
    const orgId = fbEmail ? emailToOrgId.get(fbEmail) : null;
    if (orgId && orgMap.has(orgId)) {
      const orgNode = orgMap.get(orgId);
      orgNode.feedbacks.push(fb);
      orgNode.summary.feedbackCount += 1;
      bumpLatest(orgNode, fb.created_at);
    } else {
      directFeedbacks.push(fb);
    }
  }

  const organizations = Array.from(orgMap.values()).sort((a, b) => {
    const ta = a.summary.lastActiveAt ? new Date(a.summary.lastActiveAt).getTime() : 0;
    const tb = b.summary.lastActiveAt ? new Date(b.summary.lastActiveAt).getTime() : 0;
    return tb - ta;
  });

  return {
    organizations,
    directActivities,
    directOrders,
    directFeedbacks,
    feedbacks: feedbackRows
  };
}

adminRouter.get('/activity-tree', requireAdmin, async (req, res) => {
  try {
    const tree = await buildInterviewerActivityTree();
    res.json({ success: true, ...tree });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.get('/activities', requireAdmin, async (req, res) => {
  try {
    const { limit = 50, offset = 0, action, actorType, entityType } = req.query;
    const data = await getActivities({ limit, offset, action, actorType, entityType });
    res.json({ success: true, ...data });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. USER & RECRUITER MANAGEMENT & APPROVALS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * List all registered Recruiters and Organizations
 */
adminRouter.get('/users', requireAdmin, async (req, res) => {
  try {
    const users = (await adminStore.all(`
      SELECT 
        u.id, 
        u.full_name, 
        u.email, 
        u.phone, 
        u.job_title, 
        u.role, 
        u.is_verified, 
        COALESCE(u.approval_status, 'approved') as approval_status,
        u.admin_notes,
        u.last_login_at,
        u.created_at,
        o.id as org_id, 
        o.name as org_name, 
        o.website as org_website, 
        o.industry as org_industry, 
        o.company_size as org_size, 
        o.country as org_country, 
        o.plan as org_plan, 
        o.subscription_plan_id as org_subscription_plan_id,
        o.subscription_expires_at as org_subscription_expires_at,
        o.stripe_subscription_status as org_stripe_status,
        o.included_interviews as org_credits,
        (SELECT COUNT(*) FROM jobs j WHERE j.org_id = o.id) as total_jobs,
        (SELECT COUNT(*) FROM interviews i JOIN jobs j ON i.job_id = j.id WHERE j.org_id = o.id) as total_interviews,
        (SELECT COUNT(*) FROM candidates c WHERE c.org_id = o.id) as total_candidates,
        (SELECT COUNT(*) FROM billing_orders bo WHERE bo.org_id = o.id) as total_orders,
        (SELECT COUNT(*) FROM billing_orders bo WHERE bo.org_id = o.id AND bo.status = 'paid') as paid_orders,
        (SELECT COALESCE(SUM(bo.amount_usd), 0) FROM billing_orders bo WHERE bo.org_id = o.id AND bo.status = 'paid') as total_spent_usd,
        (SELECT bo.status FROM billing_orders bo WHERE bo.org_id = o.id ORDER BY bo.created_at DESC LIMIT 1) as latest_order_status
      FROM users u
      LEFT JOIN organizations o ON u.org_id = o.id
      WHERE u.role != 'superadmin'
      ORDER BY u.created_at DESC
    `));

    res.json({
      success: true,
      users
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Update User Approval Status (Approve / Suspend / Pending)
 */
adminRouter.put('/users/:id/status', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body || {};

    const validStatuses = ['approved', 'pending_approval', 'suspended', 'rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const targetUser = (await adminStore.get('SELECT id, email, full_name, org_id FROM users WHERE id = ?', id));
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    (await adminStore.run(`
      UPDATE users 
      SET approval_status = ?, admin_notes = COALESCE(?, admin_notes)
      WHERE id = ?
    `, status, notes || null, id));

    await logActivity({
      action: 'USER_STATUS_UPDATED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      orgId: targetUser.org_id,
      entityType: 'user',
      entityId: id,
      details: { newStatus: status, previousUser: targetUser.email, notes }
    });

    res.json({
      success: true,
      message: `User ${targetUser.email} status updated to ${status}.`,
      user: { id, email: targetUser.email, approval_status: status }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Adjust Organization Credits & Subscription Plan
 */
adminRouter.put('/users/:id/credits', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { creditsDelta, setCredits, plan } = req.body || {};

    const user = (await adminStore.get('SELECT id, email, org_id FROM users WHERE id = ?', id));
    if (!user || !user.org_id) {
      return res.status(404).json({ error: 'User or Organization not found' });
    }

    const org = (await adminStore.get('SELECT id, included_interviews, plan FROM organizations WHERE id = ?', user.org_id));
    if (!org) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    let newCredits = org.included_interviews;
    if (setCredits !== undefined) {
      newCredits = Math.max(0, parseInt(setCredits, 10) || 0);
    } else if (creditsDelta !== undefined) {
      newCredits = Math.max(0, newCredits + (parseInt(creditsDelta, 10) || 0));
    }

    const newPlan = plan || org.plan;

    (await adminStore.run(`
      UPDATE organizations 
      SET included_interviews = ?, plan = ?
      WHERE id = ?
    `, newCredits, newPlan, org.id));

    await logActivity({
      action: 'CREDITS_ADJUSTED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      orgId: org.id,
      entityType: 'org',
      entityId: org.id,
      details: {
        previousCredits: org.included_interviews,
        newCredits,
        plan: newPlan,
        targetEmail: user.email
      }
    });

    res.json({
      success: true,
      message: `Updated organization credits to ${newCredits} and plan to ${newPlan}.`,
      org: { id: org.id, included_interviews: newCredits, plan: newPlan }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Delete a user and cascade org if requested
 */
adminRouter.delete('/users/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const user = (await adminStore.get('SELECT id, email, org_id, role FROM users WHERE id = ?', id));
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.role === 'superadmin') {
      return res.status(403).json({ error: 'Cannot delete Superadmin through this endpoint' });
    }

    await adminStore.run("DELETE FROM users WHERE id=? AND role<>'superadmin'",id);

    await logActivity({
      action: 'USER_DELETED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      entityType: 'user',
      entityId: id,
      details: { deletedEmail: user.email }
    });

    res.json({ success: true, message: `User ${user.email} deleted.` });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Bulk Action on Users: approve, suspend, or delete
 */
adminRouter.post('/users/bulk', requireAdmin, async (req, res) => {
  try {
    const { action, userIds } = req.body || {};
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'userIds must be a non-empty array' });
    }
    if (!['approve', 'suspend', 'delete'].includes(action)) {
      return res.status(400).json({ error: 'Action must be approve, suspend, or delete' });
    }

    let affectedCount = 0;
    const targetStatus = action === 'approve' ? 'approved' : (action === 'suspend' ? 'suspended' : null);

    const placeholders = userIds.map(()=>'?').join(',');
    const where = " WHERE role<>'superadmin' AND id IN ("+placeholders+")";
    const result = action==='delete'
      ? await adminStore.run('DELETE FROM users'+where,...userIds)
      : await adminStore.run('UPDATE users SET approval_status=?'+where,targetStatus,...userIds);
    affectedCount = result.changes;

    await logActivity({
      action: `ADMIN_BULK_${action.toUpperCase()}`,
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      entityType: 'users',
      details: { action, count: affectedCount, userIds }
    });

    res.json({
      success: true,
      affectedCount,
      message: `Successfully processed bulk ${action} on ${affectedCount} recruiter(s).`
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Dedicated Admin Audit Log endpoint
 * Provides administrative audit trail with actor filtering & export readiness
 */
adminRouter.get('/audit-logs', requireAdmin, async (req, res) => {
  try {
    const { limit = 100, offset = 0, adminId } = req.query;
    let sql = `
      SELECT 
        a.*,
        u.email as admin_email,
        u.full_name as admin_full_name
      FROM platform_activities a
      LEFT JOIN users u ON a.actor_id = u.id
      WHERE a.actor_type = 'admin' OR a.action LIKE 'ADMIN_%' OR a.action LIKE 'USER_STATUS_%' OR a.action LIKE 'CREDITS_%' OR a.action = 'USER_DELETED'
    `;
    const params = [];
    if (adminId) {
      sql += ' AND a.actor_id = ?';
      params.push(adminId);
    }
    sql += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit, 10), parseInt(offset, 10));

    const logs = (await adminStore.all(sql, ...params));
    const countRow = (await adminStore.get(`
      SELECT COUNT(*) as total 
      FROM platform_activities 
      WHERE actor_type = 'admin' OR action LIKE 'ADMIN_%' OR action LIKE 'USER_STATUS_%' OR action LIKE 'CREDITS_%' OR action = 'USER_DELETED'
    `));

    res.json({
      success: true,
      logs,
      total: countRow.total,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10)
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. GLOBAL INTERVIEWS MONITORING & DETAILS
// ─────────────────────────────────────────────────────────────────────────────

adminRouter.get('/interviews', requireAdmin, async (req, res) => {
  try {
    const interviews = (await adminStore.all(`
      SELECT 
        i.id,
        i.state,
        i.started_at,
        i.ended_at,
        i.expires_at,
        i.proctor_warnings,
        i.disqualified_reason,
        i.dispatch_channel,
        i.dispatch_status,
        j.id as job_id,
        j.title as job_title,
        j.skills as job_skills,
        o.id as org_id,
        o.name as org_name,
        c.id as candidate_id,
        c.name as candidate_name,
        c.email as candidate_email,
        c.phone as candidate_phone,
        r.json as report_json,
        (SELECT COUNT(*) FROM turns t WHERE t.interview_id = i.id) as turns_count
      FROM interviews i
      JOIN jobs j ON i.job_id = j.id
      JOIN organizations o ON j.org_id = o.id
      JOIN candidates c ON i.candidate_id = c.id
      LEFT JOIN reports r ON r.interview_id = i.id
      ORDER BY COALESCE(i.started_at, i.expires_at) DESC
      LIMIT 100
    `));

    const formatted = interviews.map(item => {
      let score = null;
      let verdict = null;
      if (item.report_json) {
        try {
          const parsed = JSON.parse(item.report_json);
          score = parsed.overall_score;
          verdict = parsed.candidate_verdict;
        } catch (e) {}
      }
      return {
        ...item,
        report_json: undefined,
        score,
        verdict
      };
    });

    res.json({ success: true, interviews: formatted });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.get('/interviews/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const interview = (await adminStore.get(`
      SELECT 
        i.*,
        j.title as job_title, j.skills as job_skills, j.category, j.max_minutes, j.max_questions,
        o.name as org_name,
        c.name as candidate_name, c.email as candidate_email, c.phone as candidate_phone, c.resume_text
      FROM interviews i
      JOIN jobs j ON i.job_id = j.id
      JOIN organizations o ON j.org_id = o.id
      JOIN candidates c ON i.candidate_id = c.id
      WHERE i.id = ?
    `, id));

    if (!interview) return res.status(404).json({ error: 'Interview round not found' });

    const turns = (await adminStore.all('SELECT idx, role, text, skill, level, created_at FROM turns WHERE interview_id = ? ORDER BY idx ASC', id));
    const reportRow = (await adminStore.get('SELECT * FROM reports WHERE interview_id = ?', id));
    const snapshots = (await adminStore.all('SELECT id, reason, image_data, created_at FROM proctor_snapshots WHERE interview_id = ? ORDER BY created_at DESC LIMIT 24', id));

    res.json({
      success: true,
      interview,
      turns,
      snapshots,
      code_history: (() => { try { return interview.code_history ? JSON.parse(interview.code_history) : []; } catch { return []; } })(),
      report: reportRow ? JSON.parse(reportRow.json) : null,
      reportMeta: reportRow ? {
        manual_decision: reportRow.manual_decision || null,
        reviewed_by: reportRow.reviewed_by || null,
        reviewer_note: reportRow.reviewer_note || ''
      } : null
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Admin action: Override candidate evaluation decision & reviewer note
 */
adminRouter.patch('/interviews/:id/decision', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const interview = (await adminStore.get(`
      SELECT i.*, j.org_id as job_org_id
      FROM interviews i
      JOIN jobs j ON i.job_id = j.id
      WHERE i.id = ?
    `, id));

    if (!interview) return res.status(404).json({ error: 'Interview round not found' });

    const rawDecision = String(req.body?.manual_decision || 'auto').toLowerCase().trim();
    const validDecisions = ['auto', 'selected', 'borderline', 'rejected'];
    if (!validDecisions.includes(rawDecision)) {
      return res.status(400).json({ error: 'Decision must be auto, selected, borderline, or rejected' });
    }

    const manualDecision = rawDecision === 'auto' ? null : rawDecision;
    const reviewerNote = typeof req.body?.reviewer_note === 'string' ? req.body.reviewer_note.trim() : null;
    const reviewerName = `${req.admin.full_name || 'Superadmin'} (Admin)`;

    const existingReport = (await adminStore.get('SELECT * FROM reports WHERE interview_id = ?', id));
    if (existingReport) {
      let parsed = {};
      try { parsed = JSON.parse(existingReport.json) || {}; } catch {}
      parsed.manual_decision = manualDecision;
      (await adminStore.run(`
        UPDATE reports
        SET json = ?, manual_decision = ?, reviewed_by = ?, reviewer_note = COALESCE(?, reviewer_note)
        WHERE interview_id = ?
      `, JSON.stringify(parsed), manualDecision, reviewerName, reviewerNote, id));
    } else {
      const reportPayload = {
        overall_score: interview.state === 'disqualified' ? 0 : null,
        candidate_verdict: manualDecision ? manualDecision.toUpperCase() : null,
        manual_decision: manualDecision,
        hiring_clarification: reviewerNote || 'Updated manually by platform administrator.',
        skills: []
      };
      (await adminStore.run(`
        INSERT INTO reports (id, interview_id, json, model, reviewed_by, reviewer_note, manual_decision)
        VALUES (?, ?, ?, 'admin-override', ?, ?, ?)
      `, 'rep_' + crypto.randomUUID(), id, JSON.stringify(reportPayload), reviewerName, reviewerNote || '', manualDecision));
    }

    await logActivity({
      action: 'CANDIDATE_DECISION_UPDATED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      orgId: interview.job_org_id,
      entityType: 'interview',
      entityId: id,
      details: { manualDecision: manualDecision || 'auto', reviewerNote }
    });

    res.json({
      success: true,
      message: manualDecision ? `Decision overridden to ${manualDecision.toUpperCase()}.` : 'Decision reverted to AI automatic.',
      manual_decision: manualDecision,
      reviewed_by: reviewerName,
      reviewer_note: reviewerNote || ''
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Admin action: Update interview session lifecycle state (expire stuck session or reopen +48h)
 */
adminRouter.post('/interviews/:id/state', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const action = String(req.body?.action || '').toLowerCase().trim();
    const interview = (await adminStore.get(`
      SELECT i.*, j.org_id as job_org_id
      FROM interviews i
      JOIN jobs j ON i.job_id = j.id
      WHERE i.id = ?
    `, id));

    if (!interview) return res.status(404).json({ error: 'Interview round not found' });

    if (action === 'expire') {
      (await adminStore.run(`
        UPDATE interviews
        SET state = 'expired', ended_at = COALESCE(ended_at, CURRENT_TIMESTAMP)
        WHERE id = ?
      `, id));
    } else if (action === 'reopen') {
      (await adminStore.run(`
        UPDATE interviews
        SET state = 'created', started_at = NULL, ended_at = NULL, expires_at = datetime('now', '+48 hours')
        WHERE id = ?
      `, id));
    } else {
      return res.status(400).json({ error: 'Invalid session action. Use expire or reopen.' });
    }

    await logActivity({
      action: 'USER_STATUS_UPDATED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      orgId: interview.job_org_id,
      entityType: 'interview',
      entityId: id,
      details: { sessionAction: action, previousState: interview.state }
    });

    res.json({
      success: true,
      message: action === 'expire' ? 'Session expired and closed.' : 'Invite reset and extended by 48 hours.'
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. Owner-managed platform team
adminRouter.get(['/team','/invites'], requireAdmin, async (_req,res) => {
  try {
    res.set('Cache-Control','no-store').json(await teamRoster());
  } catch (error) {
    recordServerEvent({level:'error',source:'admin.team',message:error.message});
    res.status(503).json({error:'Could not load team members.'});
  }
});

adminRouter.post('/invites', requireAdmin, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({error: 'Enter a valid teammate email.'});
  try {
    const emailCode = req.body.delivery === 'email';
    const permission = req.body.permission;
    if (!teamRole(permission)) return res.status(400).json({error:'Choose Developer or Administrator.'});
    if (isOwnerEmail(email) || (await teamRows('SELECT id FROM users WHERE email=?',[email])).length) {
      return res.status(409).json({error:'This email already has an account. Manage existing admins in Team.'});
    }
    if (emailCode && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) {
      return res.status(400).json({error: 'Enter one teammate email address.'});
    }
    const inviteToken = await createInvitation(email, req.admin.id, { emailCode, permission, actor:req.admin.email });
    if (emailCode) {
      const adminUrl = new URL('/admin', getSupabasePublicConfig().publicAppUrl).href;
      const delivery = await sendPlatformEmail({
        to: email,
        recipientOnly: true,
        subject: 'Your FlexHire platform admin invitation',
        html: `<p>You have been invited to register for FlexHire admin access. Your assigned role is <strong>${permission}</strong>. The owner approves each sign-in.</p>
          <p>Open the FlexHire admin sign-in page at <strong>${adminUrl}</strong> and choose <strong>Join with a code</strong>.</p>
          <p>Your invitation code is <strong>${inviteToken}</strong>.</p>
          <p>Register using this email address within 48 hours. You will receive a separate verification code to finish signup.</p>`
      }).catch(() => ({sent:false}));
      if (!delivery.sent) {
        await cancelUndelivered(inviteToken);
        return res.status(503).json({error:'Email delivery failed. Please try again.'});
      }
      await teamWrite([audit('INVITE_SENT',req.admin.email,email,permission)]);
      return res.set('Cache-Control','no-store').status(201).json({sent: true});
    }
    res.set('Cache-Control','no-store').status(201).json({inviteToken});
  } catch (error) {
    recordServerEvent({level:'error',source:'admin.invites',message:error.message});
    res.status(503).json({error:'Invitation could not be created.'});
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. PLATFORM ORDERS, REVENUE & BILLING INSPECTION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * List all billing orders & revenue statistics across the platform
 */
adminRouter.get('/orders', requireAdmin, async (req, res) => {
  try {
    const orders = (await adminStore.all(`
      SELECT 
        bo.id,
        bo.org_id,
        o.name as org_name,
        bo.type,
        bo.plan_id,
        bo.quantity,
        bo.duration_minutes,
        bo.amount_usd,
        bo.status,
        bo.coupon_code,
        bo.discount_usd,
        bo.payment_method,
        bo.utr_number,
        bo.paid_at,
        bo.created_at,
        u.email as recruiter_email,
        u.full_name as recruiter_name
      FROM billing_orders bo
      LEFT JOIN organizations o ON bo.org_id = o.id
      LEFT JOIN users u ON u.id=(SELECT MIN(u2.id) FROM users u2 WHERE u2.org_id=bo.org_id AND u2.role IN ('owner','recruiter'))
      ORDER BY bo.created_at DESC
      LIMIT 200
    `));

    const totalRevenueRow = (await adminStore.get("SELECT COALESCE(SUM(amount_usd), 0) as total FROM billing_orders WHERE status = 'paid'"));
    const paidCountRow = (await adminStore.get("SELECT COUNT(*) as c FROM billing_orders WHERE status = 'paid'"));
    const pendingCountRow = (await adminStore.get("SELECT COUNT(*) as c FROM billing_orders WHERE status IN ('pending', 'pending_verification')"));

    res.json({
      success: true,
      orders,
      stats: {
        totalRevenue: parseFloat(totalRevenueRow.total || 0),
        paidOrders: paidCountRow.c,
        pendingOrders: pendingCountRow.c,
        totalOrders: orders.length
      }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Admin action: Manually approve & mark a pending order as paid
 */
adminRouter.post('/orders/:id/mark-paid', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const order = (await adminStore.get('SELECT * FROM billing_orders WHERE id = ?', id));

    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status === 'paid') return res.status(400).json({ error: 'Order is already marked as paid' });

    let quote = {};
    try { quote = JSON.parse(order.quote_json || '{}'); } catch(e) {}

    let creditsAdded = 0;
    if (order.type === 'pay_per_use') {
      creditsAdded = order.quantity || quote.quantity || 1;
    } else if (order.type === 'subscription') {
      const plan = getPlan(order.plan_id);
      creditsAdded = plan ? plan.includedInterviews : 100;
    }

    const expiresAt = new Date();
    if (order.type==='subscription') expiresAt.setMonth(expiresAt.getMonth() + (getPlan(order.plan_id)?.months || 1));
    if (!['subscription','pay_per_use'].includes(order.type)) return res.status(400).json({error:'Unsupported order type.'});
    await teamWrite([
      ["UPDATE billing_orders SET status='paid',paid_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('pending','pending_verification')",[order.id],true],
      order.type==='pay_per_use'
        ? ['UPDATE organizations SET included_interviews=included_interviews+? WHERE id=?',[creditsAdded,order.org_id],true]
        : [`UPDATE organizations SET plan=?,included_interviews=included_interviews+?,subscription_expires_at=?,subscription_plan_id=?
           WHERE id=?`,[order.plan_id,creditsAdded,expiresAt.toISOString(),order.plan_id,order.org_id],true],
      [`INSERT INTO billing_events(id,org_id,order_id,event,amount_usd,created_at)
        VALUES(?,?,?,'manual_admin_approval',?,CURRENT_TIMESTAMP)`,['be_'+crypto.randomUUID(),order.org_id,order.id,order.amount_usd]]
    ]);

    await logActivity({
      action: 'ADMIN_ORDER_APPROVED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      orgId: order.org_id,
      entityType: 'billing_order',
      entityId: order.id,
      details: { amountUsd: order.amount_usd, creditsAdded, orderType: order.type }
    });

    const updatedOrg = (await adminStore.get('SELECT id, plan, included_interviews FROM organizations WHERE id = ?', order.org_id));

    res.json({
      success: true,
      message: `Order marked as paid. +${creditsAdded} interview credits granted to organization.`,
      orderId: order.id,
      creditsAdded,
      orgId: order.org_id,
      newCredits: updatedOrg?.included_interviews || 0,
      plan: updatedOrg?.plan || 'free_trial'
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 8. PLATFORM GLOBAL SETTINGS & SMTP CONFIGURATION
// ─────────────────────────────────────────────────────────────────────────────

adminRouter.get('/settings', requireAdmin, async (req, res) => {
  try {
    const settings = (await adminStore.all('SELECT * FROM platform_settings'));
    const settingsMap = {};
    settings.forEach(s => { settingsMap[s.key] = s.value; });

    const emailConfig = getSmtpConfig();
    const paymentConfig = getEffectivePaymentConfig();
    const authConfig = getEffectiveAuthConfig();
    const siteConfig = getEffectiveSiteConfig();
    const responseSettings = { ...settingsMap };

    // Mask passwords and API secrets for security
    const maskSecretValue = (val) => (val && String(val).length > 6 ? String(val).slice(0, 5) + '••••••••' : (val ? '••••••••' : ''));
    if (responseSettings.smtp_pass) responseSettings.smtp_pass = '••••••••';
    for (const secretKey of ['database_url','resend_api_key', 'stripe_secret_key', 'stripe_webhook_secret', 'razorpay_key_secret', 'razorpay_webhook_secret', 'supabase_service_role_key', 'turnstile_secret_key', 'hcaptcha_secret_key']) {
      if (responseSettings[secretKey]) {
        responseSettings[secretKey] = maskSecretValue(responseSettings[secretKey]);
      }
    }

    const pgHealth = await checkPostgresConnection();
    const pgConfig = getPostgresConfig();
    const captchaStatus = getEffectiveCaptchaConfig();

    res.json({ 
      success: true, 
      settings: responseSettings,
      paymentStatus: {
        upiId: paymentConfig.upiId,
        upiName: paymentConfig.upiName,
        usdToInrRate: paymentConfig.usdToInrRate,
        bankDetails: paymentConfig.bankDetails,
        bankTransferConfigured: paymentConfig.bankTransferConfigured,
        stripeConfigured: paymentConfig.stripeConfigured,
        stripePublishableKey: paymentConfig.stripePublishableKey,
        hasStripeSecret: Boolean(paymentConfig.stripeSecretKey),
        hasStripeWebhookSecret: Boolean(paymentConfig.stripeWebhookSecret),
        razorpayConfigured: paymentConfig.razorpayConfigured,
        razorpayKeyId: paymentConfig.razorpayKeyId,
        hasRazorpaySecret: Boolean(paymentConfig.razorpayKeySecret),
        hasRazorpayWebhookSecret: Boolean(paymentConfig.razorpayWebhookSecret),
        enableCard: paymentConfig.enableCard,
        enableUpiDirect: paymentConfig.enableUpiDirect,
        enableBankTransfer: paymentConfig.enableBankTransfer,
        enableRazorpay: paymentConfig.enableRazorpay,
        autoApprovePayments: paymentConfig.autoApprovePayments !== false,
      },
      authConfig,
      captchaStatus,
      siteConfig,
      emailStatus: {
        isConfigured: emailConfig.isConfigured,
        provider: emailConfig.provider,
        preferredProvider: emailConfig.preferredProvider,
        host: emailConfig.host,
        port: emailConfig.port,
        user: emailConfig.user,
        fromName: emailConfig.fromName,
        fromEmail: emailConfig.fromEmail,
        hasPass: Boolean(emailConfig.pass && emailConfig.pass.trim().length > 3),
        secure: emailConfig.secure
      },
      databaseStatus: {
        engine: pgHealth.connected ? 'PostgreSQL' : 'SQLite',
        isPostgresConnected: pgHealth.connected,
        postgresLatencyMs: pgHealth.latencyMs,
        postgresVersion: pgHealth.version || null,
        postgresError: pgHealth.error || null,
        hasDatabaseUrl: Boolean(process.env.DATABASE_URL || settingsMap.database_url),
        sqliteFile: 'ai_interviewer.db'
      },
      supabaseStatus: {
        isConfigured: isSupabaseConfigured(),
        ...getSupabasePublicConfig()
      }
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

async function upsertPlatformSettings(settings) {
  if (!settings || typeof settings !== 'object') return [];
  const upsert = `
    INSERT INTO platform_settings (key, value, updated_at) 
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
  `;

  const maskedSecretKeys = new Set([
    'database_url','smtp_pass', 'resend_api_key', 'stripe_secret_key', 'stripe_webhook_secret', 'razorpay_key_secret', 'razorpay_webhook_secret', 'supabase_service_role_key', 'turnstile_secret_key', 'hcaptcha_secret_key'
  ]);
  const preserveIfEmptyKeys = new Set([
    'email_provider', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_from_name', 'smtp_from_email'
  ]);
  const updatedKeys = [];
  const steps = [];
    for (const [key, val] of Object.entries(settings)) {
      if (maskedSecretKeys.has(key) && (String(val).includes('••••') || val === '')) {
        continue;
      }
      if (preserveIfEmptyKeys.has(key) && String(val ?? '').trim() === '') {
        continue;
      }
      steps.push([upsert,[key,String(val ?? '')]]);
      updatedKeys.push(key);
    }
  await teamWrite(steps);
  await refreshSettings();
  return updatedKeys;
}

adminRouter.put('/settings', requireAdmin, async (req, res) => {
  try {
    const { settings } = req.body || {};
    if (!settings || typeof settings !== 'object') {
      return res.status(400).json({ error: 'Settings object is required' });
    }

    await upsertPlatformSettings(settings);

    await logActivity({
      action: 'PLATFORM_SETTINGS_UPDATED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { updatedKeys: Object.keys(settings) }
    });

    res.json({ success: true, message: 'Platform settings updated successfully.' });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Dispatch live test email to verify SMTP handshake & delivery
 */
adminRouter.post('/settings/test-email', requireAdmin, async (req, res) => {
  try {
    const { recipientEmail, settings } = req.body || {};
    if (settings && typeof settings === 'object') {
      await upsertPlatformSettings(settings);
    }
    const target = (recipientEmail || req.admin.email).toLowerCase().trim();

    const result = await sendTestEmail(target);

    await logActivity({
      action: 'SMTP_TEST_SENT',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { recipient: target, messageId: result.messageId }
    });

    res.json({
      success: true,
      message: `Done — mail sent to ${target}.`,
      result
    });
  } catch (err) {
    res.status(400).json({ error: 'SMTP Test Failed: ' + err.message });
  }
});

/**
 * Test PostgreSQL Connection
 */
adminRouter.post('/settings/test-db', requireAdmin, async (req, res) => {
  try {
    const health = await checkPostgresConnection();
    if (health.connected) {
      await logActivity({
        action: 'DB_CONNECTION_TEST',
        actorType: 'admin',
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorName: req.admin.full_name,
        details: { status: 'connected', latencyMs: health.latencyMs, version: health.version }
      });
      res.json({
        success: true,
        message: `Connected to PostgreSQL in ${health.latencyMs}ms! (${health.version.split(' ')[0]} ${health.version.split(' ')[1] || ''})`,
        health
      });
    } else {
      res.status(400).json({
        success: false,
        error: `Could not connect to PostgreSQL: ${health.error}`,
        health
      });
    }
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

/**
 * Execute SQLite -> PostgreSQL Migration
 */
adminRouter.post('/settings/migrate-pg', requireAdmin, async (req, res) => {
  try {
    if (process.env.VERCEL) return res.status(409).json({error:'Production already uses PostgreSQL. Local imports are disabled.'});
    const result = await runPostgresMigration();
    await logActivity({
      action: 'DB_MIGRATION_EXECUTED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { counts: result.counts }
    });
    res.json({
      success: true,
      message: 'SQLite database successfully migrated and synchronized to PostgreSQL!',
      counts: result.counts
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: 'PostgreSQL Migration Failed: ' + err.message
    });
  }
});

/**
 * List submitted platform/candidate feedbacks
 */
adminRouter.get('/feedbacks', requireAdmin, async (req, res) => {
  try {
    const feedbacks = (await adminStore.all(`
      SELECT id, user_name, user_email, rating, category, message, source_page, email_sent, created_at
      FROM feedbacks
      ORDER BY created_at DESC
      LIMIT 100
    `));
    res.json({ success: true, feedbacks });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.delete('/feedbacks/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const info = (await adminStore.run('DELETE FROM feedbacks WHERE id = ?', id));
    if (!info.changes) return res.status(404).json({ error: 'Feedback not found' });
    res.json({ success: true, message: 'Feedback removed.' });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─── Promo / Coupon Code Management ──────────────────────────────────────────
adminRouter.get('/coupons', requireAdmin, async (req, res) => {
  try {
    const coupons = (await adminStore.all('SELECT * FROM billing_coupons ORDER BY created_at DESC'));
    res.json({ success: true, coupons });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.post('/coupons', requireAdmin, async (req, res) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const discountPercent = Math.min(100, Math.max(0, parseInt(req.body?.discountPercent || 0, 10) || 0));
    const discountUsd = Math.max(0, Number(req.body?.discountUsd || 0) || 0);
    const maxUses = Math.max(1, parseInt(req.body?.maxUses || 100, 10) || 100);
    const expiresAt = req.body?.expiresAt ? new Date(req.body.expiresAt).toISOString() : null;

    if (!code || code.length < 3) {
      return res.status(400).json({ error: 'Coupon code must be at least 3 alphanumeric characters.' });
    }
    if (discountPercent <= 0 && discountUsd <= 0) {
      return res.status(400).json({ error: 'Specify either a discount percentage (1–100) or USD flat discount.' });
    }

    (await adminStore.run(`
      INSERT INTO billing_coupons (code, discount_percent, discount_usd, max_uses, used_count, active, expires_at)
      VALUES (?, ?, ?, ?, 0, 1, ?)
      ON CONFLICT(code) DO UPDATE SET
        discount_percent = excluded.discount_percent,
        discount_usd = excluded.discount_usd,
        max_uses = excluded.max_uses,
        active = 1,
        expires_at = excluded.expires_at
    `, code, discountPercent, discountUsd, maxUses, expiresAt));

    res.json({ success: true, coupon: { code, discountPercent, discountUsd, maxUses, expiresAt } });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.delete('/coupons/:code', requireAdmin, async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const del = (await adminStore.run('DELETE FROM billing_coupons WHERE code = ?', code));
    if (!del.changes) return res.status(404).json({ error: 'Coupon not found' });
    res.json({ success: true });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─── Dynamic Subscription Plans & Pricing Control ────────────────────────────
adminRouter.get('/plans', requireAdmin, async (req, res) => {
  try {
    res.json({
      success: true,
      plans: getEffectiveSubscriptionPlans({ includeInactive: true }),
      durationTiers: getEffectiveDurationTiers(),
      defaults: { plans: SUBSCRIPTION_PLANS, durationTiers: DURATION_TIERS },
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.put('/plans', requireAdmin, async (req, res) => {
  try {
    const { plans, durationTiers } = req.body || {};
    const updates = {};
    if (Array.isArray(plans)) {
      if (plans.length === 0) return res.status(400).json({ error: 'At least one subscription plan is required.' });
      const normalizedPlans = plans.map((p) => {
        const id = String(p.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
        const label = String(p.label || '').trim();
        if (!id || !label) throw new Error('Each plan must have a valid id and label.');
        return {
          id,
          label,
          months: Math.max(1, parseInt(p.months, 10) || 1),
          priceUsd: Math.max(0, Number(p.priceUsd) || 0),
          includedInterviews: Math.max(1, parseInt(p.includedInterviews, 10) || 10),
          savingsLabel: p.savingsLabel ? String(p.savingsLabel).trim() : null,
          popular: Boolean(p.popular),
          active: p.active !== false,
          subtitle: p.subtitle ? String(p.subtitle).trim() : '',
        };
      });
      updates.subscription_plans_json = JSON.stringify(normalizedPlans);
    }

    if (Array.isArray(durationTiers) && durationTiers.length > 0) {
      const normalizedTiers = durationTiers.map((t) => ({
        minutes: Math.max(5, parseInt(t.minutes, 10) || 10),
        priceUsd: Math.max(0, Number(t.priceUsd) || 0),
        label: String(t.label || `${t.minutes} min`).trim(),
        subtitle: t.subtitle ? String(t.subtitle).trim() : '',
      }));
      updates.duration_tiers_json = JSON.stringify(normalizedTiers);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'Provide plans or durationTiers array.' });
    }

    await upsertPlatformSettings(updates);
    await logActivity({
      action: 'PRICING_PLANS_UPDATED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { updatedKeys: Object.keys(updates) },
    });

    res.json({
      success: true,
      plans: getEffectiveSubscriptionPlans({ includeInactive: true }),
      durationTiers: getEffectiveDurationTiers(),
      message: 'Subscription plans updated and pushed live to the user website.',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

adminRouter.post('/plans/reset', requireAdmin, async (req, res) => {
  try {
    await adminStore.run("DELETE FROM platform_settings WHERE key IN ('subscription_plans_json', 'duration_tiers_json')");
    await refreshSettings();
    res.json({
      success: true,
      plans: getEffectiveSubscriptionPlans({ includeInactive: true }),
      durationTiers: getEffectiveDurationTiers(),
      message: 'Reset subscription plans and pricing tiers to built-in defaults.',
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─── Direct User/Org Subscription Assignment & Email Verification ────────────
adminRouter.post('/users/:id/subscription', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { action = 'assign', planId, months, creditsDelta, setCredits } = req.body || {};

    const user = (await adminStore.get('SELECT id, email, org_id FROM users WHERE id = ?', id));
    if (!user || !user.org_id) return res.status(404).json({ error: 'User or organization not found' });

    const org = (await adminStore.get('SELECT * FROM organizations WHERE id = ?', user.org_id));
    if (!org) return res.status(404).json({ error: 'Organization not found' });

    if (action === 'cancel') {
      (await adminStore.run(`
        UPDATE organizations
        SET plan = 'free_trial',
            subscription_plan_id = NULL,
            subscription_expires_at = NULL,
            stripe_subscription_status = 'canceled'
        WHERE id = ?
      `, org.id));

      await logActivity({
        action: 'ADMIN_SUBSCRIPTION_CANCELED',
        actorType: 'admin',
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorName: req.admin.full_name,
        orgId: org.id,
        entityType: 'org',
        entityId: org.id,
        details: { targetEmail: user.email },
      });

      return res.json({ success: true, message: `Subscription canceled for ${user.email}.` });
    }

    const plan = planId ? getPlan(planId) : null;
    const addMonths = Math.max(1, parseInt(months || plan?.months || 1, 10) || 1);
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + addMonths);

    let nextCredits = org.included_interviews || 0;
    if (setCredits !== undefined && setCredits !== '') {
      nextCredits = Math.max(0, parseInt(setCredits, 10) || 0);
    } else if (creditsDelta !== undefined && creditsDelta !== '') {
      nextCredits = Math.max(0, nextCredits + (parseInt(creditsDelta, 10) || 0));
    } else if (plan) {
      nextCredits = nextCredits + plan.includedInterviews;
    }

    const nextPlanId = plan ? plan.id : (org.subscription_plan_id || 'custom');
    const nextPlanLabel = plan ? `subscription_${plan.id}` : 'subscription_custom';

    (await adminStore.run(`
      UPDATE organizations
      SET plan = ?,
          subscription_plan_id = ?,
          subscription_expires_at = ?,
          included_interviews = ?,
          stripe_subscription_status = 'active'
      WHERE id = ?
    `, nextPlanLabel, nextPlanId, expiresAt.toISOString(), nextCredits, org.id));

    await logActivity({
      action: 'ADMIN_SUBSCRIPTION_ASSIGNED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      orgId: org.id,
      entityType: 'org',
      entityId: org.id,
      details: { targetEmail: user.email, planId: nextPlanId, months: addMonths, nextCredits },
    });

    res.json({
      success: true,
      message: `Activated ${plan ? plan.label : 'Custom'} subscription (${nextCredits} credits) for ${user.email}.`,
      org: { id: org.id, plan: nextPlanLabel, subscription_plan_id: nextPlanId, subscription_expires_at: expiresAt.toISOString(), included_interviews: nextCredits },
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

adminRouter.post('/users/:id/verify-email', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { action = 'force_verify' } = req.body || {};
    const user = await adminStore.get("SELECT id,email,full_name,org_id FROM users WHERE id=? AND role<>'superadmin'",id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (action === 'send_otp') {
      const code = String(crypto.randomInt(100000, 1000000));
      (await adminStore.run('UPDATE users SET verification_code = ? WHERE id = ?', code, user.id));
      const mailRes = await sendRecruiterVerificationEmail(user.email, code, user.full_name || 'User', 'login');
      await logActivity({
        action: 'ADMIN_SENT_USER_OTP',
        actorType: 'admin',
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorName: req.admin.full_name,
        orgId: user.org_id,
        details: { targetEmail: user.email, emailSent: !!mailRes.sent },
      });
      return res.json({
        success: true,

        emailSent: !!mailRes.sent,
        message: mailRes.sent ? 'Verification email sent.' : 'Email delivery failed.',
      });
    }

    (await adminStore.run("UPDATE users SET is_verified = 1, verification_code = NULL, approval_status = 'approved' WHERE id = ?", user.id));
    await logActivity({
      action: 'ADMIN_VERIFIED_USER_EMAIL',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      orgId: user.org_id,
      details: { targetEmail: user.email },
    });
    res.json({ success: true, message: `Marked ${user.email} as email-verified & approved.` });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─── Custom Website Pages & Navigation Links CRUD ────────────────────────────
function normalizeSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

adminRouter.get('/pages', requireAdmin, async (req, res) => {
  try {
    const pages = (await adminStore.all('SELECT * FROM site_pages ORDER BY sort_order ASC, created_at DESC'));
    res.json({ success: true, pages });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.post('/pages', requireAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const slug = normalizeSlug(req.body?.slug || title);
    const content = String(req.body?.content || '');
    const linkUrl = String(req.body?.link_url ?? req.body?.linkUrl ?? '').trim();
    const placement = ['header', 'footer', 'both', 'hidden'].includes(req.body?.placement) ? req.body.placement : 'header';
    const isPublished = req.body?.is_published === false || req.body?.is_published === 0 || req.body?.isPublished === false ? 0 : 1;
    const sortOrder = parseInt(req.body?.sort_order ?? req.body?.sortOrder ?? 0, 10) || 0;

    if (!title || !slug) {
      return res.status(400).json({ error: 'Page title and valid slug are required.' });
    }
    if (linkUrl && !/^(\/|https?:\/\/|mailto:)/i.test(linkUrl)) {
      return res.status(400).json({ error: 'External/custom link must start with /, http://, https://, or mailto:.' });
    }

    const id = 'pg_' + crypto.randomUUID().slice(0, 12);
    (await adminStore.run(`
      INSERT INTO site_pages (id, slug, title, content, link_url, placement, is_published, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(slug) DO UPDATE SET
        title = excluded.title,
        content = excluded.content,
        link_url = excluded.link_url,
        placement = excluded.placement,
        is_published = excluded.is_published,
        sort_order = excluded.sort_order,
        updated_at = CURRENT_TIMESTAMP
    `, id, slug, title, content, linkUrl, placement, isPublished, sortOrder));

    const saved = (await adminStore.get('SELECT * FROM site_pages WHERE slug = ?', slug));
    await refreshSettings();
    await logActivity({
      action: 'SITE_PAGE_SAVED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { slug, title, placement, isPublished },
    });
    res.json({ success: true, page: saved });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.put('/pages/:id', requireAdmin, async (req, res) => {
  try {
    const existing = (await adminStore.get('SELECT * FROM site_pages WHERE id = ?', req.params.id));
    if (!existing) return res.status(404).json({ error: 'Page not found' });

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
    const slug = req.body?.slug !== undefined ? normalizeSlug(req.body.slug) : existing.slug;
    const content = req.body?.content !== undefined ? String(req.body.content) : existing.content;
    const linkUrl = (req.body?.link_url ?? req.body?.linkUrl) !== undefined
      ? String(req.body.link_url ?? req.body.linkUrl).trim()
      : existing.link_url;
    const placement = ['header', 'footer', 'both', 'hidden'].includes(req.body?.placement) ? req.body.placement : existing.placement;
    const isPublished = req.body?.is_published !== undefined
      ? (req.body.is_published ? 1 : 0)
      : (req.body?.isPublished !== undefined ? (req.body.isPublished ? 1 : 0) : existing.is_published);
    const sortOrder = (req.body?.sort_order ?? req.body?.sortOrder) !== undefined
      ? (parseInt(req.body.sort_order ?? req.body.sortOrder, 10) || 0)
      : existing.sort_order;

    if (!title || !slug) return res.status(400).json({ error: 'Title and slug cannot be empty.' });
    if (linkUrl && !/^(\/|https?:\/\/|mailto:)/i.test(linkUrl)) {
      return res.status(400).json({ error: 'Link URL must start with /, http://, https://, or mailto:.' });
    }
    const slugConflict = await adminStore.get('SELECT id FROM site_pages WHERE slug = ? AND id != ?', slug, existing.id);
    if (slugConflict) {
      return res.status(409).json({ error: `Slug "${slug}" is already used by another page.` });
    }

    (await adminStore.run(`
      UPDATE site_pages
      SET slug = ?, title = ?, content = ?, link_url = ?, placement = ?, is_published = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, slug, title, content, linkUrl, placement, isPublished, sortOrder, existing.id));

    await refreshSettings();
    const updated = (await adminStore.get('SELECT * FROM site_pages WHERE id = ?', existing.id));
    res.json({ success: true, page: updated });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.delete('/pages/:id', requireAdmin, async (req, res) => {
  try {
    const info = (await adminStore.run('DELETE FROM site_pages WHERE id = ?', req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Page not found' });
    await refreshSettings();
    res.json({ success: true });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─── Editorial Blog & Resources CMS ──────────────────────────────────────────
adminRouter.get('/resources', requireAdmin, async (req, res) => {
  try {
    const q = String(req.query?.q || '').trim().toLowerCase();
    const cat = String(req.query?.category || '').trim();
    const status = String(req.query?.status || '').trim();

    let sql = 'SELECT * FROM resources WHERE 1=1';
    const params = [];

    if (q) {
      sql += ' AND (LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(tags) LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (cat && cat !== 'all') {
      sql += ' AND category = ?';
      params.push(cat);
    }
    if (status === 'published') {
      sql += ' AND is_published = 1';
    } else if (status === 'draft') {
      sql += ' AND is_published = 0';
    }

    sql += ' ORDER BY sort_order ASC, created_at DESC';
    const resources = (await adminStore.all(sql, ...params));
    res.json({ success: true, resources });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.post('/resources', requireAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const slug = normalizeSlug(req.body?.slug || title);
    const summary = String(req.body?.summary || '').trim();
    const content = String(req.body?.content || '');
    const category = String(req.body?.category || 'Guides').trim();
    const authorName = String(req.body?.author_name || req.body?.authorName || 'FlexHire Team').trim();
    const authorRole = String(req.body?.author_role || req.body?.authorRole || 'Technical Recruitment').trim();
    const readTime = String(req.body?.read_time || req.body?.readTime || '5 min read').trim();
    const coverImage = String(req.body?.cover_image || req.body?.coverImage || '').trim();
    const tags = String(req.body?.tags || '').trim();
    const isPublished = req.body?.is_published === false || req.body?.is_published === 0 || req.body?.isPublished === false ? 0 : 1;
    const sortOrder = parseInt(req.body?.sort_order ?? req.body?.sortOrder ?? 0, 10) || 0;

    if (!title || !slug) {
      return res.status(400).json({ error: 'Article title and valid slug are required.' });
    }
    if (coverImage && !isSafeHttpOrRelativeUrl(coverImage, { allowMailto: false, allowHash: false })) {
      return res.status(400).json({ error: 'Cover image URL must start with https://, http://, or /.' });
    }

    const id = 'res_' + crypto.randomUUID().slice(0, 12);
    (await adminStore.run(`
      INSERT INTO resources (
        id, slug, title, summary, content, category, author_name, author_role,
        read_time, cover_image, tags, is_published, views_count, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(slug) DO UPDATE SET
        title = excluded.title,
        summary = excluded.summary,
        content = excluded.content,
        category = excluded.category,
        author_name = excluded.author_name,
        author_role = excluded.author_role,
        read_time = excluded.read_time,
        cover_image = excluded.cover_image,
        tags = excluded.tags,
        is_published = excluded.is_published,
        sort_order = excluded.sort_order,
        updated_at = CURRENT_TIMESTAMP
    `, id, slug, title, summary, content, category, authorName, authorRole, readTime, coverImage, tags, isPublished, sortOrder));

    const saved = (await adminStore.get('SELECT * FROM resources WHERE slug = ?', slug));
    await logActivity({
      action: 'RESOURCE_ARTICLE_SAVED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { slug, title, category, isPublished },
    });
    res.json({ success: true, resource: saved });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.get('/resources/:id', requireAdmin, async (req, res) => {
  try {
    const resource = (await adminStore.get('SELECT * FROM resources WHERE id = ?', req.params.id));
    if (!resource) return res.status(404).json({ error: 'Resource not found' });
    res.json({ success: true, resource });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.put('/resources/:id', requireAdmin, async (req, res) => {
  try {
    const existing = (await adminStore.get('SELECT * FROM resources WHERE id = ?', req.params.id));
    if (!existing) return res.status(404).json({ error: 'Resource not found' });

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
    const slug = req.body?.slug !== undefined ? normalizeSlug(req.body.slug) : existing.slug;
    const summary = req.body?.summary !== undefined ? String(req.body.summary).trim() : existing.summary;
    const content = req.body?.content !== undefined ? String(req.body.content) : existing.content;
    const category = req.body?.category !== undefined ? String(req.body.category).trim() : existing.category;
    const authorName = (req.body?.author_name ?? req.body?.authorName) !== undefined
      ? String(req.body.author_name ?? req.body.authorName).trim()
      : existing.author_name;
    const authorRole = (req.body?.author_role ?? req.body?.authorRole) !== undefined
      ? String(req.body.author_role ?? req.body.authorRole).trim()
      : existing.author_role;
    const readTime = (req.body?.read_time ?? req.body?.readTime) !== undefined
      ? String(req.body.read_time ?? req.body.readTime).trim()
      : existing.read_time;
    const coverImage = (req.body?.cover_image ?? req.body?.coverImage) !== undefined
      ? String(req.body.cover_image ?? req.body.coverImage).trim()
      : existing.cover_image;
    const tags = req.body?.tags !== undefined ? String(req.body.tags).trim() : existing.tags;
    const isPublished = req.body?.is_published !== undefined
      ? (req.body.is_published ? 1 : 0)
      : (req.body?.isPublished !== undefined ? (req.body.isPublished ? 1 : 0) : existing.is_published);
    const sortOrder = (req.body?.sort_order ?? req.body?.sortOrder) !== undefined
      ? (parseInt(req.body.sort_order ?? req.body.sortOrder, 10) || 0)
      : existing.sort_order;

    if (!title || !slug) return res.status(400).json({ error: 'Title and slug cannot be empty.' });
    if (coverImage && !isSafeHttpOrRelativeUrl(coverImage, { allowMailto: false, allowHash: false })) {
      return res.status(400).json({ error: 'Cover image URL must start with https://, http://, or /.' });
    }
    const slugConflict = await adminStore.get('SELECT id FROM resources WHERE slug = ? AND id != ?', slug, existing.id);
    if (slugConflict) {
      return res.status(409).json({ error: `Slug "${slug}" is already used by another article.` });
    }

    (await adminStore.run(`
      UPDATE resources
      SET slug = ?, title = ?, summary = ?, content = ?, category = ?, author_name = ?, author_role = ?,
          read_time = ?, cover_image = ?, tags = ?, is_published = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, slug, title, summary, content, category, authorName, authorRole, readTime, coverImage, tags, isPublished, sortOrder, existing.id));

    const updated = (await adminStore.get('SELECT * FROM resources WHERE id = ?', existing.id));
    await logActivity({
      action: 'RESOURCE_ARTICLE_UPDATED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { slug, title, category, isPublished },
    });
    res.json({ success: true, resource: updated });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.delete('/resources/:id', requireAdmin, async (req, res) => {
  try {
    const existing = (await adminStore.get('SELECT * FROM resources WHERE id = ?', req.params.id));
    if (!existing) return res.status(404).json({ error: 'Resource not found' });

    (await adminStore.run('DELETE FROM resources WHERE id = ?', req.params.id));
    await logActivity({
      action: 'RESOURCE_ARTICLE_DELETED',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
      details: { id: req.params.id, title: existing.title, slug: existing.slug },
    });
    res.json({ success: true });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

// ─── Email OTP / Auth Inspector & Server Operations ──────────────────────────
adminRouter.get('/auth/otps', requireAdmin, async (req, res) => {
  try {
    const userOtps = (await adminStore.all(`
      SELECT id, email, full_name, is_verified, approval_status, last_login_at
      FROM users
      WHERE verification_code IS NOT NULL AND role != 'superadmin'
      ORDER BY last_login_at DESC
      LIMIT 40
    `));

    const adminOtps = (await adminStore.all(`
      SELECT id, email, purpose, is_used AS used, expires_at, created_at
      FROM admin_otps
      ORDER BY created_at DESC
      LIMIT 30
    `));

    res.json({
      success: true,
      authConfig: getEffectiveAuthConfig(),
      rateLimits: getRateLimitStats(),
      userOtps,
      adminOtps,
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.get('/server/diagnostics', requireAdmin, async (req, res) => {
  try {
    const mem = process.memoryUsage();
    const pgHealth = await checkPostgresConnection();
    const emailCfg = getSmtpConfig();
    const payCfg = getEffectivePaymentConfig();

    const tableNames = ['organizations', 'users', 'jobs', 'candidates', 'interviews', 'billing_orders', 'billing_coupons', 'site_pages', 'platform_activities'];
    const tableCounts = {};
    for (const t of tableNames) {
      try {
        tableCounts[t] = (await adminStore.get(`SELECT COUNT(*) as c FROM ${t}`)).c;
      } catch (_) {
        tableCounts[t] = 0;
      }
    }

    res.json({
      success: true,
      runtime: {
        nodeVersion: process.version,
        pid: process.pid,
        nodeEnv: process.env.NODE_ENV || 'development',
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
        memoryHeapMb: Math.round(mem.heapUsed / (1024 * 1024)),
        loadAvg: os.loadavg().map(n => +n.toFixed(2)),
        platform: `${os.platform()} ${os.arch()}`,
      },
      database: {
        sqliteOk: true,
        postgresConfigured: Boolean(getPostgresConfig()?.connectionString),
        postgresConnected: pgHealth.connected,
        postgresLatencyMs: pgHealth.latencyMs || null,
        postgresError: pgHealth.error || null,
        tableCounts,
      },
      integrations: {
        emailConfigured: emailCfg.isConfigured,
        emailProvider: emailCfg.provider,
        stripeConfigured: payCfg.stripeConfigured,
        razorpayConfigured: payCfg.razorpayConfigured,
        upiDirectConfigured: payCfg.upiDirectConfigured,
        bankTransferConfigured: payCfg.bankAvailable,
      },
      authConfig: getEffectiveAuthConfig(),
      siteConfig: getEffectiveSiteConfig(),
      rateLimits: getRateLimitStats(),
      events: getServerEvents(80),
    });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.post('/server/clear-rate-limits', requireAdmin, async (req, res) => {
  try {
    resetRateLimits();
    failedAttempts.clear();
    await logActivity({
      action: 'ADMIN_CLEARED_RATE_LIMITS',
      actorType: 'admin',
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorName: req.admin.full_name,
    });
    res.json({ success: true, message: 'All IP and login rate-limit lockouts have been cleared.' });
  } catch (err) {
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});

adminRouter.post('/server/clear-logs', requireAdmin, async (req, res) => {
  clearServerEvents();
  res.json({ success: true, message: 'Server diagnostic log buffer cleared.' });
});

adminRouter.post('/server/test-payment', requireAdmin, async (req, res) => {
  try {
    const pay = getEffectivePaymentConfig();
    const checks = {
      directUpi: pay.upiDirectConfigured
        ? `Ready (${pay.upiId} · ₹${pay.usdToInrRate}/USD)`
        : (pay.enableUpiDirect ? 'Missing UPI ID' : 'Disabled by admin'),
      bankTransfer: pay.bankAvailable
        ? `Ready (${pay.bankDetails.bankName || 'Bank'} · ${pay.bankDetails.ifscOrSwift})`
        : (pay.enableBankTransfer ? 'Missing Account/IFSC' : 'Disabled by admin'),
      stripeCard: pay.stripeConfigured
        ? `Ready (${pay.stripeWebhookSecret ? 'with webhook secret' : 'missing webhook secret'})`
        : (pay.enableCard ? 'Missing Stripe Secret Key' : 'Disabled by admin'),
      razorpay: pay.razorpayConfigured
        ? 'Ready'
        : (pay.enableRazorpay ? 'Not configured' : 'Disabled by admin'),
    };
    const anyReady = pay.upiDirectConfigured || pay.bankAvailable || pay.stripeConfigured || pay.razorpayConfigured;
    res.json({
      success: true,
      anyReady,
      checks,
      message: anyReady
        ? 'At least one live payment method is configured and active for users.'
        : 'No live payment method is configured yet — set UPI ID, Bank details, Stripe, or Razorpay.',
    });
  } catch (err) {
    recordServerEvent({ level: 'error', source: 'admin.test_payment', message: err.message });
    recordServerEvent({level:'error',source:'admin',message:err.message});
    res.status(500).json({ error: process.env.NODE_ENV==='production'?'Admin operation failed.':err.message });
  }
});
