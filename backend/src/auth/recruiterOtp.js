import crypto from 'crypto';
import { verifyStatelessOtpChallenge } from './auth.js';
import {
  getEffectiveCaptchaConfig,
  verifyCaptchaResponse,
} from '../services/security/captchaService.js';

// --- Auth Endpoints ---
// --- Recruiter Email + Password + Email OTP Auth Endpoints ---
const usedRecruiterOtpTokens = new Set();

export function generate6DigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function markRecruiterOtpUsed(otpToken) {
  if (!otpToken) return;
  if (usedRecruiterOtpTokens.size > 5000) usedRecruiterOtpTokens.clear();
  usedRecruiterOtpTokens.add(otpToken);
}

export function verifyRecruiterOtpCode({
  dbUser,
  cleanEmail,
  code,
  purposes = ['recruiter_signup', 'recruiter_login'],
  otpToken,
}) {
  const cleanCode = String(code || '').trim();
  if (!cleanCode) {
    return { valid: false, error: 'Please enter the 6-digit verification code.' };
  }

  if (dbUser && dbUser.verification_code && String(dbUser.verification_code).trim() === cleanCode) {
    return { valid: true, via: 'db', decoded: null };
  }

  if (otpToken) {
    if (usedRecruiterOtpTokens.has(otpToken)) {
      return {
        valid: false,
        error: 'This verification code has already been used. Please request a new code.',
      };
    }
    let lastError = null;
    for (const purpose of purposes) {
      const check = verifyStatelessOtpChallenge(otpToken, cleanEmail, cleanCode, purpose);
      if (check.valid) {
        return { valid: true, via: 'stateless', decoded: check.decoded };
      }
      if (check.error && !check.error.includes('purpose')) {
        lastError = check.error;
      }
    }
    return { valid: false, error: lastError || 'Invalid or expired verification code.' };
  }

  return {
    valid: false,
    error: 'Invalid verification code. Please check your email and try again.',
  };
}

export async function verifyAuthCaptchaIfApplicable(req) {
  const captchaCfg = getEffectiveCaptchaConfig();
  if (!captchaCfg.enabled) return { valid: true };

  const hasCaptchaPayload = Boolean(
    req.headers['x-captcha-ui'] === '1' ||
    req.body?.captchaToken ||
    req.body?.captchaChallengeToken,
  );

  if (!hasCaptchaPayload && !captchaCfg.strictApiEnforcement) {
    return { valid: true };
  }

  return await verifyCaptchaResponse({
    captchaToken: req.body?.captchaToken,
    captchaChallengeToken: req.body?.captchaChallengeToken,
    captchaAnswer: req.body?.captchaAnswer,
    remoteIp: req.ip,
  });
}
