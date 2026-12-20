import crypto from 'crypto';
import { adminStore } from '../../db/adminStore.js';
import { logActivity } from '../../services/platform/activityService.js';
import { sendRecruiterVerificationEmail } from '../../services/notifications/emailService.js';
import { getPlan } from '../../billing/pricing.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerSubscriptionsRoutes(adminRouter, { requireAdmin }) {
  // ─── Direct User/Org Subscription Assignment & Email Verification ────────────
  adminRouter.post('/users/:id/subscription', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { action = 'assign', planId, months, creditsDelta, setCredits } = req.body || {};

      const user = await adminStore.get('SELECT id, email, org_id FROM users WHERE id = ?', id);
      if (!user || !user.org_id)
        return res.status(404).json({ error: 'User or organization not found' });

      const org = await adminStore.get('SELECT * FROM organizations WHERE id = ?', user.org_id);
      if (!org) return res.status(404).json({ error: 'Organization not found' });

      if (action === 'cancel') {
        await adminStore.run(
          `
        UPDATE organizations
        SET plan = 'free_trial',
            subscription_plan_id = NULL,
            subscription_expires_at = NULL,
            stripe_subscription_status = 'canceled'
        WHERE id = ?
      `,
          org.id,
        );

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

      const nextPlanId = plan ? plan.id : org.subscription_plan_id || 'custom';
      const nextPlanLabel = plan ? `subscription_${plan.id}` : 'subscription_custom';

      await adminStore.run(
        `
      UPDATE organizations
      SET plan = ?,
          subscription_plan_id = ?,
          subscription_expires_at = ?,
          included_interviews = ?,
          stripe_subscription_status = 'active'
      WHERE id = ?
    `,
        nextPlanLabel,
        nextPlanId,
        expiresAt.toISOString(),
        nextCredits,
        org.id,
      );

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
        org: {
          id: org.id,
          plan: nextPlanLabel,
          subscription_plan_id: nextPlanId,
          subscription_expires_at: expiresAt.toISOString(),
          included_interviews: nextCredits,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  adminRouter.post('/users/:id/verify-email', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { action = 'force_verify' } = req.body || {};
      const user = await adminStore.get(
        "SELECT id,email,full_name,org_id FROM users WHERE id=? AND role<>'superadmin'",
        id,
      );
      if (!user) return res.status(404).json({ error: 'User not found' });

      if (action === 'send_otp') {
        const code = String(crypto.randomInt(100000, 1000000));
        await adminStore.run('UPDATE users SET verification_code = ? WHERE id = ?', code, user.id);
        const mailRes = await sendRecruiterVerificationEmail(
          user.email,
          code,
          user.full_name || 'User',
          'login',
        );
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

      await adminStore.run(
        "UPDATE users SET is_verified = 1, verification_code = NULL, approval_status = 'approved' WHERE id = ?",
        user.id,
      );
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
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
