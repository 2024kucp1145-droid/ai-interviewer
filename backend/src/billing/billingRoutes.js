/**
 * Billing Routes — /billing/*
 * Handles: pricing info, quote generation, order creation, subscription management
 */

import express from 'express';
import crypto from 'crypto';
import Stripe from 'stripe';
import QRCode from 'qrcode';
import { adminStore, writeBatch } from '../db/adminStore.js';
import { isPostgresConfigured } from '../db/database.js';
import { requireAuth } from '../auth/auth.js';
import { logActivity } from '../services/activityService.js';
import { getEffectivePaymentConfig } from '../services/platformConfigService.js';
import { recordServerEvent } from '../services/serverMonitorService.js';
import {
  interviewOffers,
  getEffectiveSubscriptionPlans,
  buildPayPerUseQuote,
  buildSubscriptionQuote,
  workspacePlans,
  getPlan,
} from './pricing.js';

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
  const code = String(rawCode || '').trim().toUpperCase();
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

  const label = Number(coupon.discount_percent) > 0
    ? `${coupon.discount_percent}% OFF (${code})`
    : `$${discountUsd.toFixed(2)} OFF (${code})`;

  return {
    code,
    originalDiscount: Number(coupon.discount_usd)||0,
    discountPercent: Number(coupon.discount_percent) || 0,
    discountUsd,
    finalAmountUsd,
    label,
  };
}

async function ensureStripeCustomer(stripe, orgId, actorEmail) {
  const org = await adminStore.get('SELECT id, name, stripe_customer_id FROM organizations WHERE id = ?', orgId);
  if (!org) throw new Error('Organization not found');
  if (org.stripe_customer_id) return org.stripe_customer_id;

  const customer = await stripe.customers.create({
    name: org.name || 'FlexHire Customer',
    email: actorEmail || undefined,
    metadata: { orgId },
  });
  await adminStore.run('UPDATE organizations SET stripe_customer_id = ? WHERE id = ?', customer.id, orgId);
  return customer.id;
}

async function attachOrderInvoiceDetails(stripe, orderId, invoiceRef) {
  if (!orderId || !invoiceRef) return null;
  let inv = typeof invoiceRef === 'object' ? invoiceRef : null;
  if (!inv && typeof invoiceRef === 'string' && stripe) {
    try { inv = await stripe.invoices.retrieve(invoiceRef); } catch { inv = null; }
  }
  const invoiceId = inv?.id || (typeof invoiceRef === 'string' ? invoiceRef : null);
  const pdfUrl = inv?.invoice_pdf || null;
  const hostedUrl = inv?.hosted_invoice_url || null;
  await adminStore.run(`
    UPDATE billing_orders
    SET stripe_invoice_id = COALESCE(?, stripe_invoice_id),
        invoice_pdf_url = COALESCE(?, invoice_pdf_url),
        hosted_invoice_url = COALESCE(?, hosted_invoice_url)
    WHERE id = ?
  `, invoiceId, pdfUrl, hostedUrl, orderId);
  return { invoiceId, pdfUrl, hostedUrl };
}

/**
 * Idempotently fulfill a paid billing order and credit the organization.
 * @param {string} orderId
 * @param {object} [opts]
 */
export async function fulfillPaidOrder(orderId, { provider = 'demo', externalRef = null, actor = null, ipAddress = null } = {}) {
    const order = await adminStore.get('SELECT * FROM billing_orders WHERE id = ?', orderId);
    if (!order) return { ok: false, status: 404, error: 'Order not found' };
    if (order.status === 'paid') {
      const orgAlready = await adminStore.get('SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?', order.org_id);
      return { ok: true, alreadyPaid: true, order, org: orgAlready };
    }

    const quote = JSON.parse(order.quote_json);
    const steps = [
      ["UPDATE billing_orders SET status='paid',paid_at=CURRENT_TIMESTAMP WHERE id=? AND status!='paid'",[orderId],true]
    ];
    if (order.type === 'pay_per_use') {
      steps.push(['UPDATE organizations SET included_interviews=included_interviews+? WHERE id=?',[quote.quantity,order.org_id],true]);
    } else if (order.type === 'subscription') {
      const plan = getPlan(order.plan_id);
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth()+plan.months);
      steps.push([`UPDATE organizations SET plan=?,included_interviews=included_interviews+?,
        subscription_expires_at=?,subscription_plan_id=? WHERE id=?`,
        [plan.id,plan.includedInterviews,expiresAt.toISOString(),plan.id,order.org_id],true]);
    } else throw Error('Unknown order type');
    steps.push([`INSERT INTO billing_events(id,org_id,order_id,event,amount_usd,created_at)
      VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)`,['be_'+crypto.randomUUID(),order.org_id,orderId,'payment_confirmed:'+provider,order.amount_usd]]);
    try { await writeBatch(steps); }
    catch (err) {
      if (err.message!=='WRITE_CONFLICT') throw err;
      const paid=await adminStore.get("SELECT * FROM billing_orders WHERE id=? AND status='paid'",orderId);
      if (!paid) throw err;
      const org=await adminStore.get('SELECT plan,included_interviews,subscription_expires_at FROM organizations WHERE id=?',paid.org_id);
      return {ok:true,alreadyPaid:true,order:paid,org};
    }

    const creditsAdded = order.type === 'pay_per_use' ? quote.quantity : (getPlan(order.plan_id)?.includedInterviews || 0);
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

    const org = await adminStore.get('SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?', order.org_id);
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
    })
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

async function createStripeCheckoutSession({ orderId, type, quote, amountUsd, baseUrl, orgId, user }) {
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
  await adminStore.run('UPDATE billing_orders SET stripe_session_id = ? WHERE id = ?', session.id, orderId);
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
  await adminStore.run('UPDATE billing_orders SET stripe_session_id = ? WHERE id = ?', data.id, orderId);
  return { provider: 'razorpay', razorpayOrderId: data.id, keyId };
}

// ─── GET /billing/pricing ─────────────────────────────────────────────────────
// Returns all pricing data for the frontend pricing page (no auth required)
billingRouter.get('/pricing', async (req, res) => {
  res.json({ currency: 'USD', offers: interviewOffers, subscriptionPlans: workspacePlans().map(plan => ({ ...plan, totalUsd: plan.priceUsd })) });
});

// ─── POST /billing/quote ──────────────────────────────────────────────────────
// Generate a pricing quote (no auth required, used in checkout flow)
function checkoutQuote(request) {
  if (request.type === 'pay_per_use') return buildPayPerUseQuote(request);
  if (request.type !== 'subscription' || !workspacePlans().some(p => p.id === request.planId)) {
    throw new Error('Choose an available interview pack or workspace plan.');
  }
  const quote = buildSubscriptionQuote(request);
  return {...quote, totalUsd: quote.priceUsd, currency: 'USD'};
}

billingRouter.post('/quote', async (req, res) => {
  try {
    return res.json(checkoutQuote(req.body));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── GET /billing/methods ─────────────────────────────────────────────────────
// Returns enabled checkout methods & merchant direct UPI/bank payout config
billingRouter.get('/methods', async (req, res) => {
  const payout = getMerchantPayoutConfig();
  res.json({
    stripeConfigured: payout.stripeConfigured,
    stripePublishableKey: payout.stripePublishableKey || null,
    razorpayConfigured: payout.razorpayConfigured,
    razorpayKeyId: payout.razorpayKeyId || null,
    upiDirectConfigured: payout.upiDirectConfigured,
    upiId: payout.upiId || null,
    upiName: payout.upiName,
    usdToInrRate: payout.usdToInrRate,
    autoApprovePayments: payout.autoApprovePayments !== false,
    bankTransferConfigured: payout.bankAvailable,
    bankDetails: payout.bankAvailable ? payout.bankDetails : null,
    enabledMethods: {
      card: payout.enableCard,
      upiDirect: payout.enableUpiDirect,
      bankTransfer: payout.enableBankTransfer,
      razorpay: payout.enableRazorpay,
    },
  });
});

// ─── POST /billing/coupon/validate ────────────────────────────────────────────
// Validate a promo/coupon code and calculate final discounted total
billingRouter.post('/coupon/validate', requireAuth, async (req, res) => {
  try {
    const quote = checkoutQuote(req.body);
    const result = await applyCouponDiscount(quote.totalUsd, req.body.code);
    res.json({ valid: Boolean(result.code), baseAmountUsd: quote.totalUsd, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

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

    if ((req.body.expectedAmountUsd != null && req.body.expectedAmountUsd !== amountUsd) ||
        (req.body.expectedAmountInr != null && req.body.expectedAmountInr !== amountInr)) {
      return res.status(409).json({ error: 'Pricing changed. Reload billing and review the new total.' });
    }
    const steps=[];
    if (couponInfo.code) steps.push([`UPDATE billing_coupons SET used_count=used_count+1
      WHERE code=? AND active=1 AND used_count<max_uses AND (expires_at IS NULL OR expires_at>?)
      AND discount_percent=? AND discount_usd=?`,[couponInfo.code,new Date().toISOString(),couponInfo.discountPercent,couponInfo.originalDiscount],true]);
    steps.push([`
        INSERT INTO billing_orders
          (id, org_id, type, plan_id, quantity, duration_minutes, amount_usd, status, quote_json, coupon_code, discount_usd, payment_method, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `,[
        orderId,
        orgId,
        type,
        type === 'subscription' ? quote.id : null,
        quote.quantity || null,
        quote.durationMinutes || null,
        amountUsd,
        JSON.stringify({ ...quote, amountInr, usdToInrRate: payout.usdToInrRate, coupon: couponInfo }),
        couponInfo.code,
        couponInfo.discountUsd,
        selectedMethod
      ]]);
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
      return res.status(400).json({ error: 'Direct UPI payments are currently disabled by the administrator.' });
    }
    if (selectedMethod === 'bank_transfer' && !payout.enableBankTransfer) {
      return res.status(400).json({ error: 'Direct Bank Transfer payments are currently disabled by the administrator.' });
    }
    if (selectedMethod === 'stripe' && !payout.enableCard) {
      return res.status(400).json({ error: 'Card payments are currently disabled by the administrator.' });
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
        message: 'Order created. Transfer directly and submit your UTR/Reference number for verification.',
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
    const order = await adminStore.get(`
      SELECT id, org_id, type, plan_id, quantity, duration_minutes, amount_usd, status,
             paid_at, payment_method, utr_number, created_at
      FROM billing_orders
      WHERE id = ? AND org_id = ?
    `, orderId, orgId);

    if (!order) return res.status(404).json({ error: 'Order not found' });

    const org = await adminStore.get('SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?', orgId);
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
        error: 'Instant client-side payment auto-detection is disabled in production. Complete payment via verified gateway webhook or manual UTR approval.',
      });
    }
    const orderId = req.params.id;
    const orgId = req.user.org_id;
    const order = await adminStore.get('SELECT * FROM billing_orders WHERE id = ? AND org_id = ?', orderId, orgId);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (order.status === 'paid') {
      const org = await adminStore.get('SELECT plan, included_interviews, subscription_expires_at FROM organizations WHERE id = ?', orgId);
      return res.json({
        success: true,
        alreadyPaid: true,
        status: 'paid',
        creditsRemaining: org.included_interviews,
        plan: org.plan,
        message: 'Order is already confirmed and credited!',
      });
    }

    res.json({ success: true, status: order.status, orderId, creditsAdded: 0,
      message: 'Payment confirmation is pending. Submit your transfer reference for review.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /billing/order/:id/submit-utr ───────────────────────────────────────
// Customer submits their UPI UTR or Bank Reference ID for administrator verification
billingRouter.post('/order/:id/submit-utr', requireAuth, async (req, res) => {
  try {
    const orderId = req.params.id;
    const cleanUtr = String(req.body?.utrNumber || '').trim().replace(/\s+/g, '');
    const method = String(req.body?.paymentMethod || 'upi_direct').trim();
    if (!/^[a-zA-Z0-9_-]{6,40}$/.test(cleanUtr)) {
      return res.status(400).json({ error: 'Enter a valid 6–40 character UTR / Transaction Reference ID.' });
    }

    const order = await adminStore.get('SELECT id, org_id, status, amount_usd FROM billing_orders WHERE id = ? AND org_id = ?', orderId, req.user.org_id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status === 'paid') return res.status(400).json({ error: 'Order is already paid.' });

    const duplicate = await adminStore.get("SELECT id FROM billing_orders WHERE utr_number = ? AND id != ? AND status IN ('paid', 'pending_verification')", cleanUtr, orderId);
    if (duplicate) {
      return res.status(400).json({ error: 'This UTR / Transaction Reference ID has already been submitted for another order.' });
    }

    await adminStore.run(`
      UPDATE billing_orders
      SET status = 'pending_verification', utr_number = ?, payment_method = ?
      WHERE id = ? AND status!='paid'
    `, cleanUtr, method, orderId);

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
    if (!secret) return res.status(503).json({ error: 'Razorpay is not configured on this server.' });
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing Razorpay payment verification fields.' });
    }
    if (!verifyHmacHex(`${razorpay_order_id}|${razorpay_payment_id}`, razorpay_signature, secret)) {
      return res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
    }

    const order = await adminStore.get('SELECT id, status, stripe_session_id FROM billing_orders WHERE id = ? AND org_id = ?', req.params.id, req.user.org_id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status === 'paid') return res.status(400).json({ error: 'Order is already paid.' });
    if (order.stripe_session_id && order.stripe_session_id !== String(razorpay_order_id)) {
      return res.status(400).json({ error: 'Razorpay order ID does not match this billing order.' });
    }

    await adminStore.run('UPDATE billing_orders SET payment_method = ?, utr_number = ? WHERE id = ?', 'razorpay', String(razorpay_payment_id), order.id);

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
        error: 'Direct demo confirmation is disabled in production. Complete payment via Stripe Checkout.',
      });
    }
    const orderId = req.params.id;
    const orgId = req.user.org_id;

    const existing = await adminStore.get('SELECT id, status FROM billing_orders WHERE id = ? AND org_id = ?', orderId, orgId);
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

// ─── GET /billing/balance ─────────────────────────────────────────────────────
// Get current org's interview credits & subscription status
billingRouter.get('/balance', requireAuth, async (req, res) => {
  try {
    const orgId = req.user.org_id;
    const org = await adminStore.get(`
      SELECT plan, included_interviews, subscription_expires_at, subscription_plan_id,
             stripe_customer_id, stripe_subscription_id, stripe_subscription_status
      FROM organizations WHERE id = ?
    `, orgId);
    if (!org) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    const recentOrders = await adminStore.all(`
      SELECT id, type, plan_id, quantity, duration_minutes, amount_usd,
             ${amountExpression('quote_json')} as amount_inr, status, paid_at,
             stripe_invoice_id, invoice_pdf_url, hosted_invoice_url, coupon_code, discount_usd, payment_method, utr_number, created_at
      FROM billing_orders WHERE org_id = ? ORDER BY created_at DESC LIMIT 20
    `, orgId);

    let subscriptionPlan = null;
    if (org.subscription_plan_id) {
      subscriptionPlan = getEffectiveSubscriptionPlans({ includeInactive: true }).find(p => p.id === org.subscription_plan_id) || null;
    }

    const { credits_used:creditsUsed } = await adminStore.get("SELECT COUNT(*) AS credits_used FROM usage_events WHERE org_id = ? AND kind = 'interview_completed' AND id = 'completion_' || interview_id", orgId);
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
    const orders = await adminStore.all(`
      SELECT id, type, plan_id, quantity, duration_minutes, amount_usd,
             ${amountExpression('quote_json')} as amount_inr, status, paid_at,
             quote_json, stripe_invoice_id, invoice_pdf_url, hosted_invoice_url, coupon_code, discount_usd, payment_method, utr_number, created_at
      FROM billing_orders WHERE org_id = ? ORDER BY created_at DESC
    `, orgId);

    const events = await adminStore.all(`
      SELECT e.id, e.order_id, e.event, e.amount_usd, e.created_at,
        ${amountExpression('o.quote_json')} AS amount_inr
      FROM billing_events e LEFT JOIN billing_orders o ON o.id = e.order_id AND o.org_id = e.org_id
      WHERE e.org_id = ? ORDER BY e.created_at DESC LIMIT 50
    `, orgId);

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
      return res.status(503).json({ error: 'Stripe is not configured on this server yet (STRIPE_SECRET_KEY missing).' });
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
    const order = await adminStore.get('SELECT * FROM billing_orders WHERE id = ? AND org_id = ?', req.params.id, req.user.org_id);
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

// ─── POST /billing/webhook/stripe ─────────────────────────────────────────────
// Signed Stripe webhook handler (Checkout, Payments, Recurring Subscriptions & Invoices)
billingRouter.post('/webhook/stripe', async (req, res) => {
  try {
    const secret = getEffectivePaymentConfig().stripeWebhookSecret;
    if (!secret) {
      return res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET is not configured on this server.' });
    }
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
    const sig = req.headers['stripe-signature'];
    const stripe = getStripeClient();

    let event = req.body || {};
    if (stripe) {
      try {
        event = stripe.webhooks.constructEvent(rawBody, sig, secret);
      } catch {
        return res.status(400).json({ error: 'Invalid Stripe webhook signature.' });
      }
    } else if (!verifyStripeSignature(rawBody, sig, secret)) {
      return res.status(400).json({ error: 'Invalid Stripe webhook signature.' });
    }

    const obj = event.data?.object || {};

    if (event.type === 'checkout.session.completed') {
      const orderId = obj.metadata?.orderId || obj.client_reference_id;
      if (!orderId) return res.status(400).json({ error: 'Missing orderId metadata in Stripe event.' });

      await adminStore.run('UPDATE billing_orders SET stripe_session_id = COALESCE(?, stripe_session_id) WHERE id = ?', obj.id || null, orderId);

      if (obj.invoice) {
        await attachOrderInvoiceDetails(stripe, orderId, obj.invoice);
      }
      if (obj.subscription && obj.metadata?.orgId) {
        await adminStore.run(`
          UPDATE organizations
          SET stripe_customer_id = COALESCE(?, stripe_customer_id),
              stripe_subscription_id = ?,
              stripe_subscription_status = 'active'
          WHERE id = ?
        `, obj.customer || null, String(obj.subscription), obj.metadata.orgId);
      }

      const result = await fulfillPaidOrder(orderId, {
        provider: 'stripe',
        externalRef: obj.id || event.id,
        ipAddress: req.ip,
      });
      if (!result.ok) return res.status(result.status || 404).json({ error: result.error });
      return res.json({ received: true, fulfilled: !result.alreadyPaid, orderId });
    }

    if (event.type === 'payment_intent.succeeded') {
      const orderId = obj.metadata?.orderId || obj.client_reference_id;
      if (!orderId) return res.status(400).json({ error: 'Missing orderId metadata in Stripe event.' });

      const result = await fulfillPaidOrder(orderId, {
        provider: 'stripe',
        externalRef: obj.id || event.id,
        ipAddress: req.ip,
      });
      if (!result.ok) return res.status(result.status || 404).json({ error: result.error });
      return res.json({ received: true, fulfilled: !result.alreadyPaid, orderId });
    }

    if (event.type === 'invoice.paid' || event.type === 'invoice.payment_succeeded') {
      const invoiceId = obj.id || null;
      const pdfUrl = obj.invoice_pdf || null;
      const hostedUrl = obj.hosted_invoice_url || null;

      if (invoiceId) {
        await adminStore.run(`
          UPDATE billing_orders
          SET invoice_pdf_url = COALESCE(?, invoice_pdf_url),
              hosted_invoice_url = COALESCE(?, hosted_invoice_url)
          WHERE stripe_invoice_id = ?
        `, pdfUrl, hostedUrl, invoiceId);
      }

      const metaOrderId = obj.metadata?.orderId || obj.parent?.subscription_details?.metadata?.orderId;
      if (metaOrderId) {
        await attachOrderInvoiceDetails(stripe, metaOrderId, obj);
      }

      // Auto-renewal cycle: replenish credits & extend subscription period automatically
      if (obj.billing_reason === 'subscription_cycle' && obj.subscription) {
        const subId = String(obj.subscription);
        const alreadyLogged = invoiceId
          ? await adminStore.get('SELECT id FROM billing_orders WHERE stripe_invoice_id = ?', invoiceId)
          : null;
        if (!alreadyLogged) {
          const org = await adminStore.get('SELECT id, subscription_plan_id FROM organizations WHERE stripe_subscription_id = ?', subId);
          if (org && org.subscription_plan_id) {
            const plan = getEffectiveSubscriptionPlans({ includeInactive: true }).find((p) => p.id === org.subscription_plan_id);
            if (plan) {
              if (!invoiceId) throw Error('Renewal invoice ID required');
              const renewOrderId = 'ord_ren_' + crypto.createHash('sha256').update(invoiceId).digest('hex').slice(0,40);
              const paid = obj.amount_paid != null ? obj.amount_paid / 100 : null;
              const amountInr = obj.currency === 'inr' ? paid : null;
              const rate = Number(obj.parent?.subscription_details?.metadata?.usdToInrRate || obj.subscription_details?.metadata?.usdToInrRate);
              const amountUsd = amountInr !== null ? (rate > 0 ? +(amountInr / rate).toFixed(2) : plan.priceUsd) : paid ?? plan.priceUsd;
              const quote = { ...buildSubscriptionQuote({ planId: plan.id }), amountInr };

              const expiresAt = new Date();
              expiresAt.setMonth(expiresAt.getMonth() + plan.months);
              await writeBatch([
                [`
                  INSERT INTO billing_orders
                    (id, org_id, type, plan_id, quantity, duration_minutes, amount_usd, status, paid_at, quote_json, stripe_invoice_id, invoice_pdf_url, hosted_invoice_url, created_at)
                  VALUES (?, ?, 'subscription', ?, NULL, NULL, ?, 'paid', CURRENT_TIMESTAMP, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                `,[renewOrderId, org.id, plan.id, amountUsd, JSON.stringify(quote), invoiceId, pdfUrl, hostedUrl],true],
                [`
                  UPDATE organizations
                  SET included_interviews = included_interviews + ?,
                      subscription_expires_at = ?,
                      stripe_subscription_status = 'active'
                  WHERE id = ?
                `,[plan.includedInterviews, expiresAt.toISOString(), org.id],true],
                [`
                  INSERT INTO billing_events (id, org_id, order_id, event, amount_usd, created_at)
                  VALUES (?, ?, ?, 'payment_confirmed:stripe_renewal', ?, CURRENT_TIMESTAMP)
                `,['be_' + crypto.randomUUID(), org.id, renewOrderId, amountUsd],true]
              ]);

              return res.json({ received: true, renewed: true, orderId: renewOrderId });
            }
          }
        }
      }
      return res.json({ received: true, invoiceRecorded: true });
    }

    if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const subId = obj.id;
      const nextStatus = event.type === 'customer.subscription.deleted' ? 'canceled' : (obj.status || 'active');
      if (subId) {
        await adminStore.run('UPDATE organizations SET stripe_subscription_status = ? WHERE stripe_subscription_id = ?', nextStatus, String(subId));
      }
      return res.json({ received: true, subscriptionStatus: nextStatus });
    }

    res.json({ received: true, ignored: true, type: event.type || 'unknown' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /billing/webhook/razorpay ───────────────────────────────────────────
// Signed Razorpay webhook handler (payment.captured / order.paid)
billingRouter.post('/webhook/razorpay', async (req, res) => {
  try {
    const secret = getEffectivePaymentConfig().razorpayWebhookSecret;
    if (!secret) {
      return res.status(503).json({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured on this server.' });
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
      const orderId = orderEntity.receipt || paymentEntity.notes?.orderId || orderEntity.notes?.orderId;
      if (!orderId) return res.status(400).json({ error: 'Missing orderId in Razorpay payload.' });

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

// ─── GET /billing/checkout ───────────────────────────────────────────────────
// Clean checkout landing / return page for demo checkout & Stripe success/cancel redirects
billingRouter.get('/checkout', async (req, res) => {
  const orderId = String(req.query.order || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const statusParam = String(req.query.status || '').toLowerCase();
  let order = orderId ? await adminStore.get(`SELECT id, type, plan_id, amount_usd, ${amountExpression('quote_json')} AS amount_inr, status, stripe_session_id FROM billing_orders WHERE id = ?`, orderId) : null;
  if (order && statusParam === 'success' && order.status !== 'paid' && req.query.session_id) {
    try {
      const stripe = getStripeClient();
      if (stripe) {
        const session = await stripe.checkout.sessions.retrieve(String(req.query.session_id));
        if (session?.payment_status === 'paid' && session.id === order.stripe_session_id && session.metadata?.orderId === order.id) {
          await fulfillPaidOrder(order.id, {
            provider: 'stripe_return',
            externalRef: session.id,
          });
          order = await adminStore.get(`SELECT id, type, plan_id, amount_usd, ${amountExpression('quote_json')} AS amount_inr, status, stripe_session_id FROM billing_orders WHERE id = ?`, orderId);
        }
      }
    } catch (stripeErr) {
      recordServerEvent({ level: 'warn', source: 'billing.checkout', message: stripeErr.message });
    }
  }
  const isPaid = order?.status === 'paid';
  const title = isPaid ? 'Payment Confirmed' : (statusParam === 'cancelled' ? 'Checkout Cancelled' : 'Complete Billing Order');
  const displayedAmount = order?.amount_inr != null
    ? `₹${Number(order.amount_inr).toFixed(2)}`
    : `$${Number(order?.amount_usd || 0).toFixed(2)} USD`;
  const subtitle = isPaid
    ? 'Your FlexHire credits and subscription benefits are now active.'
    : (order ? `Order ${order.id} · ${displayedAmount} (${order.status})` : 'No active order selected.');

  res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} — FlexHire</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:1rem;}.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;max-width:460px;width:100%;padding:2rem;box-shadow:0 10px 25px rgba(15,23,42,.06);text-align:center;}.btn{display:inline-block;margin-top:1.25rem;padding:.65rem 1.25rem;border-radius:8px;background:#0f172a;color:#fff;text-decoration:none;font-weight:600;font-size:.875rem;}</style>
</head><body><div class="card">
<h2 style="margin:0 0 .5rem;">${title}</h2>
<p style="color:#475569;font-size:.9rem;margin:0;">${subtitle}</p>
<a class="btn" href="/#metrics">Return to FlexHire Dashboard</a>
</div></body></html>`);
});
