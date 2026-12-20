import { teamWrite } from '../adminTeam.js';
import crypto from 'crypto';
import { adminStore } from '../../db/adminStore.js';
import { logActivity } from '../../services/platform/activityService.js';
import { getPlan } from '../../billing/pricing.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerOrdersRoutes(adminRouter, { requireAdmin }) {
  // ─────────────────────────────────────────────────────────────────────────────
  // 7. PLATFORM ORDERS, REVENUE & BILLING INSPECTION
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * List all billing orders & revenue statistics across the platform
   */
  adminRouter.get('/orders', requireAdmin, async (req, res) => {
    try {
      const orders = await adminStore.all(`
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
    `);

      const totalRevenueRow = await adminStore.get(
        "SELECT COALESCE(SUM(amount_usd), 0) as total FROM billing_orders WHERE status = 'paid'",
      );
      const paidCountRow = await adminStore.get(
        "SELECT COUNT(*) as c FROM billing_orders WHERE status = 'paid'",
      );
      const pendingCountRow = await adminStore.get(
        "SELECT COUNT(*) as c FROM billing_orders WHERE status IN ('pending', 'pending_verification')",
      );

      res.json({
        success: true,
        orders,
        stats: {
          totalRevenue: parseFloat(totalRevenueRow.total || 0),
          paidOrders: paidCountRow.c,
          pendingOrders: pendingCountRow.c,
          totalOrders: orders.length,
        },
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  /**
   * Admin action: Manually approve & mark a pending order as paid
   */
  adminRouter.post('/orders/:id/mark-paid', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const order = await adminStore.get('SELECT * FROM billing_orders WHERE id = ?', id);

      if (!order) return res.status(404).json({ error: 'Order not found' });
      if (order.status === 'paid')
        return res.status(400).json({ error: 'Order is already marked as paid' });

      let quote = {};
      try {
        quote = JSON.parse(order.quote_json || '{}');
      } catch (e) {}

      let creditsAdded = 0;
      if (order.type === 'pay_per_use') {
        creditsAdded = order.quantity || quote.quantity || 1;
      } else if (order.type === 'subscription') {
        const plan = getPlan(order.plan_id);
        creditsAdded = plan ? plan.includedInterviews : 100;
      }

      const expiresAt = new Date();
      if (order.type === 'subscription')
        expiresAt.setMonth(expiresAt.getMonth() + (getPlan(order.plan_id)?.months || 1));
      if (!['subscription', 'pay_per_use'].includes(order.type))
        return res.status(400).json({ error: 'Unsupported order type.' });
      await teamWrite([
        [
          "UPDATE billing_orders SET status='paid',paid_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('pending','pending_verification')",
          [order.id],
          true,
        ],
        order.type === 'pay_per_use'
          ? [
              'UPDATE organizations SET included_interviews=included_interviews+? WHERE id=?',
              [creditsAdded, order.org_id],
              true,
            ]
          : [
              `UPDATE organizations SET plan=?,included_interviews=included_interviews+?,subscription_expires_at=?,subscription_plan_id=?
           WHERE id=?`,
              [order.plan_id, creditsAdded, expiresAt.toISOString(), order.plan_id, order.org_id],
              true,
            ],
        [
          `INSERT INTO billing_events(id,org_id,order_id,event,amount_usd,created_at)
        VALUES(?,?,?,'manual_admin_approval',?,CURRENT_TIMESTAMP)`,
          ['be_' + crypto.randomUUID(), order.org_id, order.id, order.amount_usd],
        ],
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
        details: { amountUsd: order.amount_usd, creditsAdded, orderType: order.type },
      });

      const updatedOrg = await adminStore.get(
        'SELECT id, plan, included_interviews FROM organizations WHERE id = ?',
        order.org_id,
      );

      res.json({
        success: true,
        message: `Order marked as paid. +${creditsAdded} interview credits granted to organization.`,
        orderId: order.id,
        creditsAdded,
        orgId: order.org_id,
        newCredits: updatedOrg?.included_interviews || 0,
        plan: updatedOrg?.plan || 'free_trial',
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
