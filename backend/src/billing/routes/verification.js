import { adminStore } from '../../db/adminStore.js';
import { requireAuth } from '../../auth/auth.js';
import { logActivity } from '../../services/platform/activityService.js';
import { getEffectivePaymentConfig } from '../../services/platform/platformConfigService.js';

export function registerVerificationRoutes(billingRouter, { fulfillPaidOrder, verifyHmacHex }) {
  // ─── POST /billing/order/:id/submit-utr ───────────────────────────────────────
  // Customer submits their UPI UTR or Bank Reference ID for administrator verification
  billingRouter.post('/order/:id/submit-utr', requireAuth, async (req, res) => {
    try {
      const orderId = req.params.id;
      const cleanUtr = String(req.body?.utrNumber || '')
        .trim()
        .replace(/\s+/g, '');
      const method = String(req.body?.paymentMethod || 'upi_direct').trim();
      if (!/^[a-zA-Z0-9_-]{6,40}$/.test(cleanUtr)) {
        return res
          .status(400)
          .json({ error: 'Enter a valid 6–40 character UTR / Transaction Reference ID.' });
      }

      const order = await adminStore.get(
        'SELECT id, org_id, status, amount_usd FROM billing_orders WHERE id = ? AND org_id = ?',
        orderId,
        req.user.org_id,
      );
      if (!order) return res.status(404).json({ error: 'Order not found' });
      if (order.status === 'paid') return res.status(400).json({ error: 'Order is already paid.' });

      const duplicate = await adminStore.get(
        "SELECT id FROM billing_orders WHERE utr_number = ? AND id != ? AND status IN ('paid', 'pending_verification')",
        cleanUtr,
        orderId,
      );
      if (duplicate) {
        return res.status(400).json({
          error:
            'This UTR / Transaction Reference ID has already been submitted for another order.',
        });
      }

      await adminStore.run(
        `
      UPDATE billing_orders
      SET status = 'pending_verification', utr_number = ?, payment_method = ?
      WHERE id = ? AND status!='paid'
    `,
        cleanUtr,
        method,
        orderId,
      );

      await logActivity({
        action: 'BILLING_UTR_SUBMITTED',
        actorType: 'user',
        actorId: req.user.id,
        actorEmail: req.user.email,
        actorName: req.user.full_name || req.user.email,
        orgId: req.user.org_id,
        entityType: 'billing_order',
        entityId: orderId,
        details: { utrNumber: cleanUtr, paymentMethod: method, amountUsd: order.amount_usd },
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        orderId,
        status: 'pending_verification',
        paidImmediately: false,
        utrNumber: cleanUtr,
        message: 'Payment reference submitted! Pending administrator verification.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── POST /billing/order/:id/verify-razorpay ──────────────────────────────────
  // Verify client-side Razorpay Checkout signature & credit order immediately
  billingRouter.post('/order/:id/verify-razorpay', requireAuth, async (req, res) => {
    try {
      const secret = getEffectivePaymentConfig().razorpayKeySecret;
      if (!secret)
        return res.status(503).json({ error: 'Razorpay is not configured on this server.' });
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ error: 'Missing Razorpay payment verification fields.' });
      }
      if (
        !verifyHmacHex(`${razorpay_order_id}|${razorpay_payment_id}`, razorpay_signature, secret)
      ) {
        return res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
      }

      const order = await adminStore.get(
        'SELECT id, status, stripe_session_id FROM billing_orders WHERE id = ? AND org_id = ?',
        req.params.id,
        req.user.org_id,
      );
      if (!order) return res.status(404).json({ error: 'Order not found' });
      if (order.status === 'paid') return res.status(400).json({ error: 'Order is already paid.' });
      if (order.stripe_session_id && order.stripe_session_id !== String(razorpay_order_id)) {
        return res
          .status(400)
          .json({ error: 'Razorpay order ID does not match this billing order.' });
      }

      await adminStore.run(
        'UPDATE billing_orders SET payment_method = ?, utr_number = ? WHERE id = ?',
        'razorpay',
        String(razorpay_payment_id),
        order.id,
      );

      const result = await fulfillPaidOrder(order.id, {
        provider: 'razorpay',
        externalRef: String(razorpay_payment_id),
        actor: req.user,
        ipAddress: req.ip,
      });
      if (!result.ok) return res.status(result.status || 400).json({ error: result.error });

      res.json({
        success: true,
        creditsRemaining: result.org.included_interviews,
        plan: result.org.plan,
        message: 'Razorpay payment verified and credits added!',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── POST /billing/order/:id/confirm ─────────────────────────────────────────
  // Confirm/complete an order (demo checkout confirmation when webhooks are not active)
  billingRouter.post('/order/:id/confirm', requireAuth, async (req, res) => {
    try {
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({
          error:
            'Direct demo confirmation is disabled in production. Complete payment via Stripe Checkout.',
        });
      }
      const orderId = req.params.id;
      const orgId = req.user.org_id;

      const existing = await adminStore.get(
        'SELECT id, status FROM billing_orders WHERE id = ? AND org_id = ?',
        orderId,
        orgId,
      );
      if (!existing) return res.status(404).json({ error: 'Order not found' });
      if (existing.status === 'paid') return res.status(400).json({ error: 'Order already paid' });

      const result = await fulfillPaidOrder(orderId, {
        provider: 'demo',
        actor: req.user,
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        message: 'Payment confirmed! Interviews credited to your account.',
        creditsRemaining: result.org.included_interviews,
        plan: result.org.plan,
        subscriptionExpiresAt: result.org.subscription_expires_at || null,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
