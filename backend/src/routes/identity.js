import { db, isPostgresConfigured, pgQueryOne } from '../db/database.js';
import { signToken, requireAuth } from '../auth/auth.js';
import {
  persistOrgAndUserToPostgres,
  hydrateUserFromPostgres,
} from '../services/supabaseLiveSync.js';
import {
  getSupabaseRuntimeConfig,
  verifySupabaseToken,
  syncSupabaseUser,
  sendSupabaseMagicLink,
} from '../services/supabaseService.js';
import {
  getEffectiveCaptchaConfig,
  issueBuiltinCaptchaChallenge,
} from '../services/security/captchaService.js';

export function registerIdentityRoutes(app, { verifyAuthCaptchaIfApplicable }) {
  app.get('/auth/me', requireAuth, async (req, res) => {
    try {
      if (
        isPostgresConfigured() &&
        db
          .prepare("SELECT 1 FROM users WHERE id = ? AND password_hash = 'jwt_rehydrated'")
          .get(req.user.id)
      ) {
        await hydrateUserFromPostgres({ id: req.user.id });
      }
      let user = db
        .prepare(
          "SELECT id, full_name, email, phone, job_title, role, COALESCE(org_role, role, 'owner') as org_role, is_verified, approval_status FROM users WHERE id = ?",
        )
        .get(req.user.id);
      if (!user) {
        await hydrateUserFromPostgres({ id: req.user.id, email: req.user.email });
        user = db
          .prepare(
            "SELECT id, full_name, email, phone, job_title, role, COALESCE(org_role, role, 'owner') as org_role, is_verified, approval_status FROM users WHERE id = ?",
          )
          .get(req.user.id);
      }
      const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(req.user.org_id);
      // A profile save and the next refresh can reach different Vercel instances.
      if (org && isPostgresConfigured()) {
        const company = await pgQueryOne(
          `SELECT name, industry, company_size, country,
        to_jsonb(o)->>'discovery_source' AS discovery_source FROM organizations o WHERE id = $1`,
          [org.id],
        );
        if (company) Object.assign(org, company);
      }
      res.json({ user, org });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── Supabase Authentication & User Sync Endpoints ───────────────────────────

  /**
   * Issue a CAPTCHA challenge & return active CAPTCHA configuration (Turnstile / hCaptcha / Built-in Shield)
   */
  app.get('/api/auth/captcha/challenge', (req, res) => {
    try {
      const cfg = getEffectiveCaptchaConfig();
      if (!cfg.enabled) {
        return res.json({ success: true, enabled: false, provider: 'disabled' });
      }

      if (cfg.provider === 'turnstile' || cfg.provider === 'hcaptcha') {
        return res.json({
          success: true,
          enabled: true,
          provider: cfg.provider,
          siteKey: cfg.siteKey,
        });
      }

      const challenge = issueBuiltinCaptchaChallenge();
      return res.json({
        success: true,
        enabled: true,
        provider: 'builtin',
        siteKey: '',
        ...challenge,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * Returns safe public configuration for client-side Supabase SDK, active OAuth providers, and CAPTCHA settings
   */
  app.get('/api/auth/supabase/config', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const config = await getSupabaseRuntimeConfig({ forceRefresh });
      const captchaCfg = getEffectiveCaptchaConfig();

      res.json({
        success: true,
        ...config,
        captcha: {
          enabled: captchaCfg.enabled || Boolean(config.supabaseCaptchaEnabled),
          provider: captchaCfg.provider,
          siteKey: captchaCfg.siteKey,
          supabaseNativeEnabled: Boolean(config.supabaseCaptchaEnabled),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * Syncs a Supabase authenticated session with local database
   * Automatically creates recruiter profile and organization if first login
   */
  app.post('/api/auth/supabase/sync', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const bodyToken = req.body?.accessToken || req.body?.token;
      const token =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : bodyToken;

      if (!token) {
        return res.status(400).json({ error: 'Supabase access token is required' });
      }

      const supabaseUser = await verifySupabaseToken(token);
      if (!supabaseUser) {
        return res
          .status(401)
          .json({ error: 'Invalid or expired Supabase authentication session' });
      }

      const { companyName } = req.body || {};
      if (isPostgresConfigured()) await hydrateUserFromPostgres({ email: supabaseUser.email });
      const synced = syncSupabaseUser({
        supabaseUser,
        orgName: companyName,
      });
      const fullLocalUser =
        db.prepare('SELECT * FROM users WHERE id = ?').get(synced.user.id) || synced.user;
      await persistOrgAndUserToPostgres(synced.org, fullLocalUser);

      // Existing workspaces may predate OAuth and use a different durable user id.
      const account = isPostgresConfigured()
        ? await pgQueryOne(
            'SELECT id, org_id, org_role, role FROM users WHERE LOWER(email) = LOWER($1)',
            [supabaseUser.email],
          )
        : null;
      const sessionUser =
        account?.org_id === synced.org.id ? { ...synced.user, ...account } : synced.user;
      const jwtToken = signToken({
        id: sessionUser.id,
        org_id: sessionUser.org_id,
        email: sessionUser.email,
        role: sessionUser.role,
      });

      res.json({
        success: true,
        token: jwtToken,
        user: sessionUser,
        org: synced.org,
        supabaseUser: {
          id: supabaseUser.id,
          email: supabaseUser.email,
          app_metadata: supabaseUser.app_metadata,
        },
      });
    } catch (err) {
      console.error('Supabase user sync error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * Dispatch Supabase Auth passwordless Magic Link or invite email
   */
  app.post('/api/auth/supabase/magic-link', async (req, res) => {
    try {
      const captchaCheck = await verifyAuthCaptchaIfApplicable(req);
      if (!captchaCheck.valid) {
        return res.status(400).json({ error: captchaCheck.error, captchaFailed: true });
      }

      const { email, redirectTo, captchaToken } = req.body || {};
      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      const cleanEmail = email.toLowerCase().trim();
      const result = await sendSupabaseMagicLink(cleanEmail, redirectTo, captchaToken);

      if (!result.sent) {
        return res.status(400).json({ error: result.error || 'Failed to dispatch magic link' });
      }

      res.json({
        success: true,
        message: `Supabase magic link dispatched to ${cleanEmail}. Check your inbox to sign in instantly.`,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
