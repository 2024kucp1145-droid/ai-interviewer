import { getEffectivePaymentConfig } from '../../services/platform/platformConfigService.js';

export function registerRazorpayRoutes(billingRouter, { fulfillPaidOrder, verifyHmacHex }) {
  // ─── POST /billing/webhook/razorpay ───────────────────────────────────────────
  // Signed Razorpay webhook handler (payment.captured / order.paid)
  billingRouter.post('/webhook/razorpay', async (req, res) => {
    try {
      const secret = getEffectivePaymentConfig().razorpayWebhookSecret;
      if (!secret) {
        return res
          .status(503)
          .json({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured on this server.' });
      }
      const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
      const sig = req.headers['x-razorpay-signature'];
      if (!verifyHmacHex(rawBody, sig, secret)) {
        return res.status(400).json({ error: 'Invalid Razorpay webhook signature.' });
      }

      const event = req.body || {};
      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        const paymentEntity = event.payload?.payment?.entity || {};
        const orderEntity = event.payload?.order?.entity || {};
        const orderId =
          orderEntity.receipt || paymentEntity.notes?.orderId || orderEntity.notes?.orderId;
        if (!orderId)
          return res.status(400).json({ error: 'Missing orderId in Razorpay payload.' });

        const result = await fulfillPaidOrder(orderId, {
          provider: 'razorpay',
          externalRef: paymentEntity.id || orderEntity.id,
          ipAddress: req.ip,
        });
        if (!result.ok) return res.status(result.status || 404).json({ error: result.error });
        return res.json({ received: true, fulfilled: !result.alreadyPaid, orderId });
      }

      res.json({ received: true, ignored: true, event: event.event || 'unknown' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
