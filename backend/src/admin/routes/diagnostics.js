import os from 'os';
import { adminStore } from '../../db/adminStore.js';
import { logActivity } from '../../services/platform/activityService.js';
import { getSmtpConfig } from '../../services/notifications/emailService.js';
import {
  getEffectivePaymentConfig,
  getEffectiveAuthConfig,
  getEffectiveSiteConfig,
} from '../../services/platform/platformConfigService.js';
import {
  getServerEvents,
  clearServerEvents,
  recordServerEvent,
} from '../../services/platform/serverMonitorService.js';
import { resetRateLimits, getRateLimitStats } from '../../middleware/rateLimit.js';
import { checkPostgresConnection, getPostgresConfig } from '../../db/postgres.js';

export function registerDiagnosticsRoutes(adminRouter, { failedAttempts, requireAdmin }) {
  // ─── Email OTP / Auth Inspector & Server Operations ──────────────────────────
  adminRouter.get('/auth/otps', requireAdmin, async (req, res) => {
    try {
      const userOtps = await adminStore.all(`
      SELECT id, email, full_name, is_verified, approval_status, last_login_at
      FROM users
      WHERE verification_code IS NOT NULL AND role != 'superadmin'
      ORDER BY last_login_at DESC
      LIMIT 40
    `);

      const adminOtps = await adminStore.all(`
      SELECT id, email, purpose, is_used AS used, expires_at, created_at
      FROM admin_otps
      ORDER BY created_at DESC
      LIMIT 30
    `);

      res.json({
        success: true,
        authConfig: getEffectiveAuthConfig(),
        rateLimits: getRateLimitStats(),
        userOtps,
        adminOtps,
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  adminRouter.get('/server/diagnostics', requireAdmin, async (req, res) => {
    try {
      const mem = process.memoryUsage();
      const pgHealth = await checkPostgresConnection();
      const emailCfg = getSmtpConfig();
      const payCfg = getEffectivePaymentConfig();

      const tableNames = [
        'organizations',
        'users',
        'jobs',
        'candidates',
        'interviews',
        'billing_orders',
        'billing_coupons',
        'site_pages',
        'platform_activities',
      ];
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
          loadAvg: os.loadavg().map((n) => +n.toFixed(2)),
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
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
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
      res.json({
        success: true,
        message: 'All IP and login rate-limit lockouts have been cleared.',
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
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
          : pay.enableUpiDirect
            ? 'Missing UPI ID'
            : 'Disabled by admin',
        bankTransfer: pay.bankAvailable
          ? `Ready (${pay.bankDetails.bankName || 'Bank'} · ${pay.bankDetails.ifscOrSwift})`
          : pay.enableBankTransfer
            ? 'Missing Account/IFSC'
            : 'Disabled by admin',
        stripeCard: pay.stripeConfigured
          ? `Ready (${pay.stripeWebhookSecret ? 'with webhook secret' : 'missing webhook secret'})`
          : pay.enableCard
            ? 'Missing Stripe Secret Key'
            : 'Disabled by admin',
        razorpay: pay.razorpayConfigured
          ? 'Ready'
          : pay.enableRazorpay
            ? 'Not configured'
            : 'Disabled by admin',
      };
      const anyReady =
        pay.upiDirectConfigured ||
        pay.bankAvailable ||
        pay.stripeConfigured ||
        pay.razorpayConfigured;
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
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
