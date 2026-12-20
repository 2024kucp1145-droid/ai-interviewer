import { adminStore } from '../../db/adminStore.js';
import { requireAuth } from '../../auth/auth.js';
import { getEffectivePaymentConfig } from '../../services/platform/platformConfigService.js';
import { getEffectiveSubscriptionPlans } from '../pricing.js';

export function registerAccountRoutes(
  billingRouter,
  { amountExpression, getStripeClient, ensureStripeCustomer, attachOrderInvoiceDetails },
) {
  // ─── GET /billing/balance ─────────────────────────────────────────────────────
  // Get current org's interview credits & subscription status
  billingRouter.get('/balance', requireAuth, async (req, res) => {
    try {
      const orgId = req.user.org_id;
      const org = await adminStore.get(
        `
      SELECT plan, included_interviews, subscription_expires_at, subscription_plan_id,
             stripe_customer_id, stripe_subscription_id, stripe_subscription_status
      FROM organizations WHERE id = ?
    `,
        orgId,
      );
      if (!org) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      const recentOrders = await adminStore.all(
        `
      SELECT id, type, plan_id, quantity, duration_minutes, amount_usd,
             ${amountExpression('quote_json')} as amount_inr, status, paid_at,
             stripe_invoice_id, invoice_pdf_url, hosted_invoice_url, coupon_code, discount_usd, payment_method, utr_number, created_at
      FROM billing_orders WHERE org_id = ? ORDER BY created_at DESC LIMIT 20
    `,
        orgId,
      );

      let subscriptionPlan = null;
      if (org.subscription_plan_id) {
        subscriptionPlan =
          getEffectiveSubscriptionPlans({ includeInactive: true }).find(
            (p) => p.id === org.subscription_plan_id,
          ) || null;
      }

      const { credits_used: creditsUsed } = await adminStore.get(
        "SELECT COUNT(*) AS credits_used FROM usage_events WHERE org_id = ? AND kind = 'interview_completed' AND id = 'completion_' || interview_id",
        orgId,
      );
      res.json({
        creditsUsed,
        creditsRemaining: org.included_interviews,
        plan: org.plan,
        subscriptionExpiresAt: org.subscription_expires_at,
        subscriptionPlan,
        stripeSubscriptionStatus: org.stripe_subscription_status || null,
        hasStripeCustomer: Boolean(org.stripe_customer_id),
        stripeConfigured: getEffectivePaymentConfig().stripeConfigured,
        recentOrders,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── GET /billing/history ─────────────────────────────────────────────────────
  // Full billing history
  billingRouter.get('/history', requireAuth, async (req, res) => {
    try {
      const orgId = req.user.org_id;
      const orders = await adminStore.all(
        `
      SELECT id, type, plan_id, quantity, duration_minutes, amount_usd,
             ${amountExpression('quote_json')} as amount_inr, status, paid_at,
             quote_json, stripe_invoice_id, invoice_pdf_url, hosted_invoice_url, coupon_code, discount_usd, payment_method, utr_number, created_at
      FROM billing_orders WHERE org_id = ? ORDER BY created_at DESC
    `,
        orgId,
      );

      const events = await adminStore.all(
        `
      SELECT e.id, e.order_id, e.event, e.amount_usd, e.created_at,
        ${amountExpression('o.quote_json')} AS amount_inr
      FROM billing_events e LEFT JOIN billing_orders o ON o.id = e.order_id AND o.org_id = e.org_id
      WHERE e.org_id = ? ORDER BY e.created_at DESC LIMIT 50
    `,
        orgId,
      );

      res.json({ orders, events });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── POST /billing/portal ─────────────────────────────────────────────────────
  // Launch Stripe Customer Portal so orgs can manage cards, subscriptions & PDF invoices
  billingRouter.post('/portal', requireAuth, async (req, res) => {
    try {
      const stripe = getStripeClient();
      if (!stripe) {
        return res.status(503).json({
          error: 'Stripe is not configured on this server yet (STRIPE_SECRET_KEY missing).',
        });
      }
      const customerId = await ensureStripeCustomer(stripe, req.user.org_id, req.user?.email);
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const portalSession = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${baseUrl}/`,
      });
      res.json({ url: portalSession.url });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── GET /billing/orders/:id/invoice ──────────────────────────────────────────
  // Fetch or hydrate downloadable Stripe PDF invoice & hosted receipt URL
  billingRouter.get('/orders/:id/invoice', requireAuth, async (req, res) => {
    try {
      const order = await adminStore.get(
        'SELECT * FROM billing_orders WHERE id = ? AND org_id = ?',
        req.params.id,
        req.user.org_id,
      );
      if (!order) return res.status(404).json({ error: 'Order not found' });

      if (order.invoice_pdf_url || order.hosted_invoice_url) {
        return res.json({
          orderId: order.id,
          stripeInvoiceId: order.stripe_invoice_id,
          invoicePdfUrl: order.invoice_pdf_url,
          hostedInvoiceUrl: order.hosted_invoice_url,
        });
      }

      const stripe = getStripeClient();
      if (!stripe) {
        return res.status(404).json({ error: 'No Stripe invoice attached for this order.' });
      }

      let invoiceId = order.stripe_invoice_id;
      if (!invoiceId && order.stripe_session_id) {
        const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
        invoiceId = typeof session.invoice === 'string' ? session.invoice : session.invoice?.id;
      }
      if (!invoiceId) {
        return res.status(404).json({ error: 'Invoice is not yet available for this order.' });
      }

      const attached = await attachOrderInvoiceDetails(stripe, order.id, invoiceId);
      res.json({
        orderId: order.id,
        stripeInvoiceId: attached?.invoiceId || invoiceId,
        invoicePdfUrl: attached?.pdfUrl || null,
        hostedInvoiceUrl: attached?.hostedUrl || null,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
