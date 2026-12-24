import { termsFeed, privacyFooter } from '../../privacy/termsFeed.js';
import { pageTheme } from '../../routes/pageTheme.js';
import { adminStore } from '../../db/adminStore.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerCheckoutRoutes(
  billingRouter,
  { amountExpression, getStripeClient, fulfillPaidOrder },
) {
  // ─── GET /billing/checkout ───────────────────────────────────────────────────
  // Clean checkout landing / return page for demo checkout & Stripe success/cancel redirects
  billingRouter.get('/checkout', async (req, res) => {
    const orderId = String(req.query.order || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const statusParam = String(req.query.status || '').toLowerCase();
    let order = orderId
      ? await adminStore.get(
          `SELECT id, type, plan_id, amount_usd, ${amountExpression('quote_json')} AS amount_inr, status, stripe_session_id FROM billing_orders WHERE id = ?`,
          orderId,
        )
      : null;
    if (order && statusParam === 'success' && order.status !== 'paid' && req.query.session_id) {
      try {
        const stripe = getStripeClient();
        if (stripe) {
          const session = await stripe.checkout.sessions.retrieve(String(req.query.session_id));
          if (
            session?.payment_status === 'paid' &&
            session.id === order.stripe_session_id &&
            session.metadata?.orderId === order.id
          ) {
            await fulfillPaidOrder(order.id, {
              provider: 'stripe_return',
              externalRef: session.id,
            });
            order = await adminStore.get(
              `SELECT id, type, plan_id, amount_usd, ${amountExpression('quote_json')} AS amount_inr, status, stripe_session_id FROM billing_orders WHERE id = ?`,
              orderId,
            );
          }
        }
      } catch (stripeErr) {
        recordServerEvent({
          level: 'warn',
          source: 'billing.checkout',
          message: stripeErr.message,
        });
      }
    }
    const isPaid = order?.status === 'paid';
    const title = isPaid
      ? 'Payment Confirmed'
      : statusParam === 'cancelled'
        ? 'Checkout Cancelled'
        : 'Complete Billing Order';
    const displayedAmount =
      order?.amount_inr != null
        ? `₹${Number(order.amount_inr).toFixed(2)}`
        : `$${Number(order?.amount_usd || 0).toFixed(2)} USD`;
    const subtitle = isPaid
      ? 'Your FlexHire credits and subscription benefits are now active.'
      : order
        ? `Order ${order.id} · ${displayedAmount} (${order.status})`
        : 'No active order selected.';

    res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} — FlexHire</title>
<style>${pageTheme}
  body{font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:1rem;}
  .card{background:var(--surface);border:1px solid var(--border);border-radius:12px;max-width:460px;width:100%;padding:2rem;box-shadow:0 10px 25px rgba(25,47,41,.06);text-align:center;}
  .btn{display:inline-block;margin-top:1.25rem;padding:.65rem 1.25rem;border-radius:8px;background:var(--accent);color:var(--btn-ink);text-decoration:none;font-weight:600;font-size:.875rem;}
</style>
${termsFeed}
</head><body><div class="card">
<h2 style="margin:0 0 .5rem;">${title}</h2>
<p style="color:var(--muted);font-size:.9rem;margin:0;">${subtitle}</p>
<a class="btn" href="/#metrics">Return to FlexHire Dashboard</a>
${privacyFooter}</div></body></html>`);
  });
}
