import crypto from 'crypto';
import QRCode from 'qrcode';
import { adminStore, writeBatch } from '../../db/adminStore.js';
import { requireAuth } from '../../auth/auth.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerOrdersRoutes(
  billingRouter,
  {
    getMerchantPayoutConfig,
    applyCouponDiscount,
    fulfillPaidOrder,
    createStripeCheckoutSession,
    createRazorpayOrder,
    checkoutQuote,
  },
) {
  // ─── POST /billing/order ──────────────────────────────────────────────────────
  // Create an order (Card/Stripe, Razorpay UPI/Card, Direct 0%-fee UPI QR, Bank Transfer, or Coupon)
  billingRouter.post('/order', requireAuth, async (req, res) => {
    try {
      const { type, gateway, couponCode } = req.body;
      const orgId = req.user.org_id;

      const quote = checkoutQuote(req.body);
      const orderId = 'ord_' + crypto.randomUUID();
      const payout = getMerchantPayoutConfig();
      const rate = payout.usdToInrRate;
      const couponInfo = await applyCouponDiscount(quote.totalUsd, couponCode);
      const amountUsd = couponInfo.finalAmountUsd;
      const amountInr = +(amountUsd * rate).toFixed(2);
      const selectedMethod = String(gateway || 'stripe');

      if (
        (req.body.expectedAmountUsd != null && req.body.expectedAmountUsd !== amountUsd) ||
        (req.body.expectedAmountInr != null && req.body.expectedAmountInr !== amountInr)
      ) {
        return res
          .status(409)
          .json({ error: 'Pricing changed. Reload billing and review the new total.' });
      }
      const steps = [];
      if (couponInfo.code)
        steps.push([
          `UPDATE billing_coupons SET used_count=used_count+1
      WHERE code=? AND active=1 AND used_count<max_uses AND (expires_at IS NULL OR expires_at>?)
      AND discount_percent=? AND discount_usd=?`,
          [
            couponInfo.code,
            new Date().toISOString(),
            couponInfo.discountPercent,
            couponInfo.originalDiscount,
          ],
          true,
        ]);
      steps.push([
        `
        INSERT INTO billing_orders
          (id, org_id, type, plan_id, quantity, duration_minutes, amount_usd, status, quote_json, coupon_code, discount_usd, payment_method, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `,
        [
          orderId,
          orgId,
          type,
          type === 'subscription' ? quote.id : null,
          quote.quantity || null,
          quote.durationMinutes || null,
          amountUsd,
          JSON.stringify({
            ...quote,
            amountInr,
            usdToInrRate: payout.usdToInrRate,
            coupon: couponInfo,
          }),
          couponInfo.code,
          couponInfo.discountUsd,
          selectedMethod,
        ],
      ]);
      await writeBatch(steps);

      // 100% free coupon order -> fulfill immediately
      if (amountInr <= 0) {
        const freeResult = await fulfillPaidOrder(orderId, {
          provider: 'coupon',
          externalRef: couponInfo.code,
          actor: req.user,
          ipAddress: req.ip,
        });
        return res.json({
          orderId,
          quote,
          coupon: couponInfo,
          amountUsd: 0,
          amountInr: 0,
          paidImmediately: true,
          provider: 'coupon',
          creditsRemaining: freeResult.org.included_interviews,
          plan: freeResult.org.plan,
          message: `Coupon ${couponInfo.code} applied (100% off)! Credits added immediately.`,
        });
      }

      if (selectedMethod === 'upi_direct' && !payout.enableUpiDirect) {
        return res
          .status(400)
          .json({ error: 'Direct UPI payments are currently disabled by the administrator.' });
      }
      if (selectedMethod === 'bank_transfer' && !payout.enableBankTransfer) {
        return res.status(400).json({
          error: 'Direct Bank Transfer payments are currently disabled by the administrator.',
        });
      }
      if (selectedMethod === 'stripe' && !payout.enableCard) {
        return res
          .status(400)
          .json({ error: 'Card payments are currently disabled by the administrator.' });
      }
      const baseUrl = `${req.protocol}://${req.get('host')}`;

      // Direct 0%-fee UPI QR or Bank Transfer payout directly to merchant bank/UPI
      if (selectedMethod === 'upi_direct' || selectedMethod === 'bank_transfer') {
        let upiDeepLink = null;
        let qrDataUrl = null;
        if (selectedMethod === 'upi_direct' && payout.upiId) {
          upiDeepLink = `upi://pay?pa=${encodeURIComponent(payout.upiId)}&pn=${encodeURIComponent(payout.upiName)}&am=${amountInr.toFixed(2)}&cu=INR&tn=${encodeURIComponent(orderId.slice(0, 20))}`;
          qrDataUrl = await QRCode.toDataURL(upiDeepLink, { width: 220, margin: 1 });
        }
        return res.json({
          orderId,
          quote,
          coupon: couponInfo,
          amountUsd,
          amountInr,
          provider: selectedMethod,
          upiId: payout.upiId || null,
          upiName: payout.upiName,
          upiDeepLink,
          qrDataUrl,
          bankDetails: payout.bankTransferConfigured ? payout.bankDetails : null,
          message:
            'Order created. Transfer directly and submit your UTR/Reference number for verification.',
        });
      }

      let providerSession = null;
      if (selectedMethod === 'razorpay' && payout.razorpayConfigured) {
        providerSession = await createRazorpayOrder({ orderId, amountInr });
      } else if (payout.stripeConfigured && selectedMethod !== 'demo') {
        providerSession = await createStripeCheckoutSession({
          orderId,
          type,
          quote,
          amountUsd,
          baseUrl,
          orgId,
          user: req.user,
        });
      }

      res.json({
        orderId,
        quote,
        coupon: couponInfo,
        amountUsd,
        amountInr,
        provider: providerSession?.provider || 'demo',
        providerSession,
        checkoutUrl: providerSession?.checkoutUrl || `/billing/checkout?order=${orderId}`,
        message: 'Order created. Proceed to checkout to complete payment.',
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'billing.order', message: err.message });
      res.status(400).json({ error: err.message });
    }
  });

  // ─── GET /billing/order/:id/status ─────────────────────────────────────────
  // Real-time active status check for polling during checkout detection
  billingRouter.get('/order/:id/status', requireAuth, async (req, res) => {
    try {
      const orderId = req.params.id;
      const orgId = req.user.org_id;
      const order = await adminStore.get(
        `
      SELECT id, org_id, type, plan_id, quantity, duration_minutes, amount_usd, status,
             paid_at, payment_method, utr_number, created_at
      FROM billing_orders
      WHERE id = ? AND org_id = ?
    `,
        orderId,
        orgId,
      );

      if (!order) return res.status(404).json({ error: 'Order not found' });

      const org = await adminStore.get(
        'SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?',
        orgId,
      );
      res.json({
        orderId: order.id,
        status: order.status,
        isPaid: order.status === 'paid',
        type: order.type,
        planId: order.plan_id,
        amountUsd: order.amount_usd,
        paymentMethod: order.payment_method,
        utrNumber: order.utr_number,
        paidAt: order.paid_at,
        createdAt: order.created_at,
        creditsRemaining: org?.included_interviews || 0,
        plan: org?.plan || 'free_trial',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── POST /billing/order/:id/auto-detect ──────────────────────────────────────
  // Read the latest payment status without changing the order
  billingRouter.post('/order/:id/auto-detect', requireAuth, async (req, res) => {
    try {
      if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_BILLING !== 'true') {
        return res.status(403).json({
          error:
            'Instant client-side payment auto-detection is disabled in production. Complete payment via verified gateway webhook or manual UTR approval.',
        });
      }
      const orderId = req.params.id;
      const orgId = req.user.org_id;
      const order = await adminStore.get(
        'SELECT * FROM billing_orders WHERE id = ? AND org_id = ?',
        orderId,
        orgId,
      );
      if (!order) return res.status(404).json({ error: 'Order not found' });

      if (order.status === 'paid') {
        const org = await adminStore.get(
          'SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?',
          orgId,
        );
        return res.json({
          success: true,
          alreadyPaid: true,
          status: 'paid',
          creditsRemaining: org.included_interviews,
          plan: org.plan,
          message: 'Order is already confirmed and credited!',
        });
      }

      res.json({
        success: true,
        status: order.status,
        orderId,
        creditsAdded: 0,
        message: 'Payment confirmation is pending. Submit your transfer reference for review.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
