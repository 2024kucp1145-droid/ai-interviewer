import { adminStore } from '../../db/adminStore.js';
import { logActivity } from '../../services/platform/activityService.js';
import {
  DURATION_TIERS,
  SUBSCRIPTION_PLANS,
  getEffectiveDurationTiers,
  getEffectiveSubscriptionPlans,
} from '../../billing/pricing.js';
import { refreshSettings } from '../../services/platform/platformConfigService.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerPlansRoutes(adminRouter, { requireAdmin, upsertPlatformSettings }) {
  // ─── Promo / Coupon Code Management ──────────────────────────────────────────
  adminRouter.get('/coupons', requireAdmin, async (req, res) => {
    try {
      const coupons = await adminStore.all(
        'SELECT * FROM billing_coupons ORDER BY created_at DESC',
      );
      res.json({ success: true, coupons });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  adminRouter.post('/coupons', requireAdmin, async (req, res) => {
    try {
      const code = String(req.body?.code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '');
      const discountPercent = Math.min(
        100,
        Math.max(0, parseInt(req.body?.discountPercent || 0, 10) || 0),
      );
      const discountUsd = Math.max(0, Number(req.body?.discountUsd || 0) || 0);
      const maxUses = Math.max(1, parseInt(req.body?.maxUses || 100, 10) || 100);
      const expiresAt = req.body?.expiresAt ? new Date(req.body.expiresAt).toISOString() : null;

      if (!code || code.length < 3) {
        return res
          .status(400)
          .json({ error: 'Coupon code must be at least 3 alphanumeric characters.' });
      }
      if (discountPercent <= 0 && discountUsd <= 0) {
        return res
          .status(400)
          .json({ error: 'Specify either a discount percentage (1–100) or USD flat discount.' });
      }

      await adminStore.run(
        `
      INSERT INTO billing_coupons (code, discount_percent, discount_usd, max_uses, used_count, active, expires_at)
      VALUES (?, ?, ?, ?, 0, 1, ?)
      ON CONFLICT(code) DO UPDATE SET
        discount_percent = excluded.discount_percent,
        discount_usd = excluded.discount_usd,
        max_uses = excluded.max_uses,
        active = 1,
        expires_at = excluded.expires_at
    `,
        code,
        discountPercent,
        discountUsd,
        maxUses,
        expiresAt,
      );

      res.json({
        success: true,
        coupon: { code, discountPercent, discountUsd, maxUses, expiresAt },
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  adminRouter.delete('/coupons/:code', requireAdmin, async (req, res) => {
    try {
      const code = String(req.params.code || '')
        .trim()
        .toUpperCase();
      const del = await adminStore.run('DELETE FROM billing_coupons WHERE code = ?', code);
      if (!del.changes) return res.status(404).json({ error: 'Coupon not found' });
      res.json({ success: true });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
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
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  adminRouter.put('/plans', requireAdmin, async (req, res) => {
    try {
      const { plans, durationTiers } = req.body || {};
      const updates = {};
      if (Array.isArray(plans)) {
        if (plans.length === 0)
          return res.status(400).json({ error: 'At least one subscription plan is required.' });
        const normalizedPlans = plans.map((p) => {
          const id = String(p.id || '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '_');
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
      await adminStore.run(
        "DELETE FROM platform_settings WHERE key IN ('subscription_plans_json', 'duration_tiers_json')",
      );
      await refreshSettings();
      res.json({
        success: true,
        plans: getEffectiveSubscriptionPlans({ includeInactive: true }),
        durationTiers: getEffectiveDurationTiers(),
        message: 'Reset subscription plans and pricing tiers to built-in defaults.',
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
