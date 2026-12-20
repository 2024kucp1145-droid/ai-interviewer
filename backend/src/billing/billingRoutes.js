import express from 'express';
import crypto from 'crypto';
import Stripe from 'stripe';
import { adminStore, writeBatch } from '../db/adminStore.js';
import { isPostgresConfigured } from '../db/database.js';
import { logActivity } from '../services/platform/activityService.js';
import { getEffectivePaymentConfig } from '../services/platform/platformConfigService.js';
import { buildPayPerUseQuote, buildSubscriptionQuote, workspacePlans, getPlan } from './pricing.js';
import { registerPricingRoutes } from './routes/pricing.js';
import { registerOrdersRoutes } from './routes/orders.js';
import { registerVerificationRoutes } from './routes/verification.js';
import { registerAccountRoutes } from './routes/account.js';
import { registerStripeRoutes } from './routes/stripe.js';
import { registerRazorpayRoutes } from './routes/razorpay.js';
import { registerCheckoutRoutes } from './routes/checkout.js';

export const billingRouter = express.Router();

function amountExpression(column) {
  return isPostgresConfigured()
    ? `CASE WHEN COALESCE(${column}->>'currency','') <> 'USD' THEN (${column}->>'amountInr')::numeric END`
    : `CASE WHEN json_valid(${column}) AND COALESCE(json_extract(${column}, '$.currency'), '') != 'USD' THEN json_extract(${column}, '$.amountInr') END`;
}

function getStripeClient() {
  const cfg = getEffectivePaymentConfig();
  return cfg.stripeSecretKey ? new Stripe(cfg.stripeSecretKey) : null;
}

function getMerchantPayoutConfig() {
  return getEffectivePaymentConfig();
}

async function applyCouponDiscount(baseUsd, rawCode) {
  const code = String(rawCode || '')
    .trim()
    .toUpperCase();
  if (!code) {
    return {
      code: null,
      discountPercent: 0,
      discountUsd: 0,
      finalAmountUsd: +Number(baseUsd).toFixed(2),
      label: null,
    };
  }
  const coupon = await adminStore.get('SELECT * FROM billing_coupons WHERE code = ?', code);
  if (!coupon || !coupon.active) {
    throw new Error(`Coupon code "${code}" is invalid or inactive.`);
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
    throw new Error(`Coupon code "${code}" has expired.`);
  }
  if ((coupon.used_count || 0) >= (coupon.max_uses || 0)) {
    throw new Error(`Coupon code "${code}" has reached its redemption limit.`);
  }

  let discountUsd = 0;
  if (Number(coupon.discount_percent) > 0) {
    discountUsd = +(Number(baseUsd) * (Number(coupon.discount_percent) / 100)).toFixed(2);
  } else if (Number(coupon.discount_usd) > 0) {
    discountUsd = +Number(coupon.discount_usd).toFixed(2);
  }
  discountUsd = Math.min(Number(baseUsd), Math.max(0, discountUsd));
  const finalAmountUsd = +Math.max(0, Number(baseUsd) - discountUsd).toFixed(2);

  const label =
    Number(coupon.discount_percent) > 0
      ? `${coupon.discount_percent}% OFF (${code})`
      : `$${discountUsd.toFixed(2)} OFF (${code})`;

  return {
    code,
    originalDiscount: Number(coupon.discount_usd) || 0,
    discountPercent: Number(coupon.discount_percent) || 0,
    discountUsd,
    finalAmountUsd,
    label,
  };
}

async function ensureStripeCustomer(stripe, orgId, actorEmail) {
  const org = await adminStore.get(
    'SELECT id, name, stripe_customer_id FROM organizations WHERE id = ?',
    orgId,
  );
  if (!org) throw new Error('Organization not found');
  if (org.stripe_customer_id) return org.stripe_customer_id;

  const customer = await stripe.customers.create({
    name: org.name || 'FlexHire Customer',
    email: actorEmail || undefined,
    metadata: { orgId },
  });
  await adminStore.run(
    'UPDATE organizations SET stripe_customer_id = ? WHERE id = ?',
    customer.id,
    orgId,
  );
  return customer.id;
}

async function attachOrderInvoiceDetails(stripe, orderId, invoiceRef) {
  if (!orderId || !invoiceRef) return null;
  let inv = typeof invoiceRef === 'object' ? invoiceRef : null;
  if (!inv && typeof invoiceRef === 'string' && stripe) {
    try {
      inv = await stripe.invoices.retrieve(invoiceRef);
    } catch {
      inv = null;
    }
  }
  const invoiceId = inv?.id || (typeof invoiceRef === 'string' ? invoiceRef : null);
  const pdfUrl = inv?.invoice_pdf || null;
  const hostedUrl = inv?.hosted_invoice_url || null;
  await adminStore.run(
    `
    UPDATE billing_orders
    SET stripe_invoice_id = COALESCE(?, stripe_invoice_id),
        invoice_pdf_url = COALESCE(?, invoice_pdf_url),
        hosted_invoice_url = COALESCE(?, hosted_invoice_url)
    WHERE id = ?
  `,
    invoiceId,
    pdfUrl,
    hostedUrl,
    orderId,
  );
  return { invoiceId, pdfUrl, hostedUrl };
}

/**
 * Idempotently fulfill a paid billing order and credit the organization.
 * @param {string} orderId
 * @param {object} [opts]
 */
export async function fulfillPaidOrder(
  orderId,
  { provider = 'demo', externalRef = null, actor = null, ipAddress = null } = {},
) {
  const order = await adminStore.get('SELECT * FROM billing_orders WHERE id = ?', orderId);
  if (!order) return { ok: false, status: 404, error: 'Order not found' };
  if (order.status === 'paid') {
    const orgAlready = await adminStore.get(
      'SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?',
      order.org_id,
    );
    return { ok: true, alreadyPaid: true, order, org: orgAlready };
  }

  const quote = JSON.parse(order.quote_json);
  const steps = [
    [
      "UPDATE billing_orders SET status='paid',paid_at=CURRENT_TIMESTAMP WHERE id=? AND status!='paid'",
      [orderId],
      true,
    ],
  ];
  if (order.type === 'pay_per_use') {
    steps.push([
      'UPDATE organizations SET included_interviews=included_interviews+? WHERE id=?',
      [quote.quantity, order.org_id],
      true,
    ]);
  } else if (order.type === 'subscription') {
    const plan = getPlan(order.plan_id);
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + plan.months);
    steps.push([
      `UPDATE organizations SET plan=?,included_interviews=included_interviews+?,
        subscription_expires_at=?,subscription_plan_id=? WHERE id=?`,
      [plan.id, plan.includedInterviews, expiresAt.toISOString(), plan.id, order.org_id],
      true,
    ]);
  } else throw Error('Unknown order type');
  steps.push([
    `INSERT INTO billing_events(id,org_id,order_id,event,amount_usd,created_at)
      VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)`,
    [
      'be_' + crypto.randomUUID(),
      order.org_id,
      orderId,
      'payment_confirmed:' + provider,
      order.amount_usd,
    ],
  ]);
  try {
    await writeBatch(steps);
  } catch (err) {
    if (err.message !== 'WRITE_CONFLICT') throw err;
    const paid = await adminStore.get(
      "SELECT * FROM billing_orders WHERE id=? AND status='paid'",
      orderId,
    );
    if (!paid) throw err;
    const org = await adminStore.get(
      'SELECT plan,included_interviews,subscription_expires_at FROM organizations WHERE id=?',
      paid.org_id,
    );
    return { ok: true, alreadyPaid: true, order: paid, org };
  }

  const creditsAdded =
    order.type === 'pay_per_use' ? quote.quantity : getPlan(order.plan_id)?.includedInterviews || 0;
  await logActivity({
    action: 'BILLING_PURCHASE',
    actorType: actor ? 'user' : 'webhook',
    actorId: actor?.id || null,
    actorEmail: actor?.email || null,
    actorName: actor?.full_name || actor?.email || `${provider}_webhook`,
    orgId: order.org_id,
    entityType: 'billing_order',
    entityId: orderId,
    details: {
      type: order.type,
      amountUsd: order.amount_usd,
      creditsAdded,
      plan: order.type === 'subscription' ? order.plan_id : null,
      provider,
      externalRef,
    },
    ipAddress,
  });

  const org = await adminStore.get(
    'SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?',
    order.org_id,
  );
  return { ok: true, alreadyPaid: false, order, org, creditsAdded };
}

/**
 * Verify Stripe-style `t=<ts>,v1=<hex>` webhook signature with replay protection.
 */
function verifyStripeSignature(rawBody, sigHeader, secret, toleranceSec = 300) {
  if (!sigHeader || !secret || typeof sigHeader !== 'string') return false;
  const pairs = Object.fromEntries(
    sigHeader.split(',').map((part) => {
      const i = part.indexOf('=');
      return i > 0 ? [part.slice(0, i).trim(), part.slice(i + 1).trim()] : ['', ''];
    }),
  );
  const ts = Number(pairs.t);
  if (!Number.isFinite(ts) || !pairs.v1) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSec) return false;

  const expected = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  if (expected.length !== pairs.v1.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(pairs.v1, 'utf8'));
}

/**
 * Verify hex HMAC-SHA256 signature (used by Razorpay webhooks).
 */
function verifyHmacHex(rawBody, sigHex, secret) {
  if (!sigHex || !secret || typeof sigHex !== 'string') return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (expected.length !== sigHex.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(sigHex, 'utf8'));
}

async function createStripeCheckoutSession({
  orderId,
  type,
  quote,
  amountUsd,
  baseUrl,
  orgId,
  user,
}) {
  const stripe = getStripeClient();
  if (!stripe) return null;

  const customerId = await ensureStripeCustomer(stripe, orgId, user?.email);
  const unitAmount = Math.round(amountUsd * 100);

  const priceData = {
    currency: 'usd',
    unit_amount: unitAmount,
    product_data: {
      name: `FlexHire — ${quote.breakdown}`,
    },
  };

  const sessionPayload = {
    mode: 'payment',
    invoice_creation: { enabled: true },
    customer: customerId,
    client_reference_id: orderId,
    success_url: `${baseUrl}/billing/checkout?order=${orderId}&status=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/billing/checkout?order=${orderId}&status=cancelled`,
    metadata: { orderId, orgId, orderType: type },
    line_items: [{ quantity: 1, price_data: priceData }],
  };

  const session = await stripe.checkout.sessions.create(sessionPayload);
  await adminStore.run(
    'UPDATE billing_orders SET stripe_session_id = ? WHERE id = ?',
    session.id,
    orderId,
  );
  return { provider: 'stripe', sessionId: session.id, checkoutUrl: session.url };
}

async function createRazorpayOrder({ orderId, amountInr }) {
  const cfg = getEffectivePaymentConfig();
  const keyId = cfg.razorpayKeyId;
  const keySecret = cfg.razorpayKeySecret;
  if (!keyId || !keySecret) return null;
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const resp = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(amountInr * 100),
      currency: 'INR',
      receipt: orderId,
      notes: { orderId },
    }),
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error?.description || 'Razorpay order creation failed');
  await adminStore.run(
    'UPDATE billing_orders SET stripe_session_id = ? WHERE id = ?',
    data.id,
    orderId,
  );
  return { provider: 'razorpay', razorpayOrderId: data.id, keyId };
}

registerPricingRoutes(billingRouter, {
  getMerchantPayoutConfig,
  applyCouponDiscount,
  checkoutQuote,
});

// ─── POST /billing/quote ──────────────────────────────────────────────────────
// Generate a pricing quote (no auth required, used in checkout flow)
function checkoutQuote(request) {
  if (request.type === 'pay_per_use') return buildPayPerUseQuote(request);
  if (request.type !== 'subscription' || !workspacePlans().some((p) => p.id === request.planId)) {
    throw new Error('Choose an available interview pack or workspace plan.');
  }
  const quote = buildSubscriptionQuote(request);
  return { ...quote, totalUsd: quote.priceUsd, currency: 'USD' };
}

registerOrdersRoutes(billingRouter, {
  getMerchantPayoutConfig,
  applyCouponDiscount,
  fulfillPaidOrder,
  createStripeCheckoutSession,
  createRazorpayOrder,
  checkoutQuote,
});

registerVerificationRoutes(billingRouter, { fulfillPaidOrder, verifyHmacHex });

registerAccountRoutes(billingRouter, {
  amountExpression,
  getStripeClient,
  ensureStripeCustomer,
  attachOrderInvoiceDetails,
});

registerStripeRoutes(billingRouter, {
  getStripeClient,
  attachOrderInvoiceDetails,
  fulfillPaidOrder,
  verifyStripeSignature,
});

registerRazorpayRoutes(billingRouter, { fulfillPaidOrder, verifyHmacHex });

registerCheckoutRoutes(billingRouter, { amountExpression, getStripeClient, fulfillPaidOrder });
