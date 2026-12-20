import { requireAuth } from '../../auth/auth.js';
import { interviewOffers, workspacePlans } from '../pricing.js';

export function registerPricingRoutes(
  billingRouter,
  { getMerchantPayoutConfig, applyCouponDiscount, checkoutQuote },
) {
  // ─── GET /billing/pricing ─────────────────────────────────────────────────────
  // Returns all pricing data for the frontend pricing page (no auth required)
  billingRouter.get('/pricing', async (req, res) => {
    res.json({
      currency: 'USD',
      offers: interviewOffers,
      subscriptionPlans: workspacePlans().map((plan) => ({ ...plan, totalUsd: plan.priceUsd })),
    });
  });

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
}
