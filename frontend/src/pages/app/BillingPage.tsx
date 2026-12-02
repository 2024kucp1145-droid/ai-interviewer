import { useEffect, useState, type FormEvent } from 'react';
import { CreditCard, ExternalLink, Receipt } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';

interface BillingOrder {
  id: string;
  type: string;
  plan_id?: string | null;
  quantity?: number | null;
  amount_usd: number;
  status: string;
  payment_method?: string;
  utr_number?: string;
  created_at?: string;
}

interface BillingMethods {
  stripeConfigured: boolean;
  upiDirectConfigured: boolean;
  upiId?: string | null;
  upiName?: string;
  usdToInrRate: number;
  enabledMethods: {
    card: boolean;
    upiDirect: boolean;
    bankTransfer: boolean;
    razorpay: boolean;
  };
}

export function BillingPage() {
  useDocumentHead({
    title: 'Billing & Credits — RoundOne AI Workspace',
    description: 'Manage interview credits, top-ups, coupons, UPI/Stripe payments, and invoices.',
  });

  const [credits, setCredits] = useState(0);
  const [plan, setPlan] = useState('free_trial');
  const [orders, setOrders] = useState<BillingOrder[]>([]);
  const [methods, setMethods] = useState<BillingMethods | null>(null);
  const [loading, setLoading] = useState(true);

  const [quantity, setQuantity] = useState(10);
  const [minutes, setMinutes] = useState(30);
  const [couponCode, setCouponCode] = useState('');
  const [gateway, setGateway] = useState('stripe');
  const [utrOrderId, setUtrOrderId] = useState('');
  const [utrValue, setUtrValue] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadBilling = () => {
    setLoading(true);
    Promise.all([
      apiFetch<{ creditsRemaining: number; plan: string; recentOrders?: BillingOrder[] }>(
        '/billing/balance',
      ).catch(() => null),
      apiFetch<BillingMethods>('/billing/methods', { skipAuth: true }).catch(() => null),
      apiFetch<{ orders: BillingOrder[] }>('/billing/history').catch(() => null),
    ])
      .then(([bal, meth, hist]) => {
        if (bal) {
          setCredits(bal.creditsRemaining ?? 0);
          setPlan(bal.plan || 'free_trial');
        }
        if (meth) {
          setMethods(meth);
          if (!meth.stripeConfigured && meth.enabledMethods?.upiDirect) {
            setGateway('upi_direct');
          }
        }
        setOrders(hist?.orders || bal?.recentOrders || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBilling();
  }, []);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiFetch<{
        orderId: string;
        paidImmediately?: boolean;
        checkoutUrl?: string;
        message?: string;
      }>('/billing/order', {
        method: 'POST',
        body: JSON.stringify({
          type: 'pay_per_use',
          quantity,
          minutes,
          gateway,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }
      if (res.paidImmediately) {
        setStatusMsg(res.message || 'Credits credited immediately.');
        loadBilling();
      } else {
        setUtrOrderId(res.orderId);
        setStatusMsg(
          `Order ${res.orderId} created cleanly. ${gateway === 'upi_direct' && methods?.upiId ? `Pay to UPI ${methods.upiId} and submit UTR below.` : ''}`,
        );
        loadBilling();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to initiate order.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitUtr = async (e: FormEvent) => {
    e.preventDefault();
    if (!utrOrderId) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ message?: string }>(
        `/billing/order/${encodeURIComponent(utrOrderId)}/submit-utr`,
        {
          method: 'POST',
          body: JSON.stringify({ utr: utrValue.trim() }),
        },
      );
      setStatusMsg(res.message || 'UTR submitted for verification.');
      setUtrOrderId('');
      setUtrValue('');
      loadBilling();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'UTR submission failed.');
    } finally {
      setBusy(false);
    }
  };

  const openPortal = async () => {
    setErrorMsg('');
    try {
      const res = await apiFetch<{ url: string }>('/billing/portal', { method: 'POST' });
      if (res.url) window.open(res.url, '_blank', 'noreferrer');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Stripe billing portal unavailable.');
    }
  };

  return (
    <RecruiterShell
      title="Billing & Credits"
      subtitle="Workspace credit headroom, pay-as-you-go bundles, coupon redemption, and receipts."
      actions={
        methods?.stripeConfigured ? (
          <button type="button" onClick={openPortal} className="r1-btn-secondary text-[13px]">
            <ExternalLink className="h-4 w-4" />
            Stripe portal
          </button>
        ) : undefined
      }
    >
      {errorMsg && (
        <div
          className="mb-5 rounded-[8px] border px-4 py-3 text-[14px]"
          style={{
            borderColor: 'var(--status-red-text)',
            backgroundColor: 'var(--status-red-bg)',
            color: 'var(--status-red-text)',
          }}
        >
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div
          className="mb-5 rounded-[8px] border px-4 py-3 text-[14px]"
          style={{
            borderColor: 'var(--status-green-text)',
            backgroundColor: 'var(--status-green-bg)',
            color: 'var(--status-green-text)',
          }}
        >
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Balance + Top-up */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--muted)]">
              <span>Current Balance</span>
              <CreditCard className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <p className="mt-2 font-display text-[48px] leading-none text-[var(--text)] tabular-nums">
              {loading ? '—' : credits}
            </p>
            <p className="mt-2 font-mono text-[12px] uppercase text-[var(--muted)]">
              Active plan: {plan.replace(/_/g, ' ')}
            </p>
          </div>

          <form
            onSubmit={handleCheckout}
            className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
          >
            <h2 className="font-sans text-[17px] font-semibold text-[var(--text)]">
              Buy Interview Bundle
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Credits
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[14px]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Duration Tier
                </label>
                <select
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[14px]"
                >
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                  <option value={60}>60 min</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Promo / Coupon Code
              </label>
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Optional code"
                className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px] uppercase"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Payment Method
              </label>
              <select
                value={gateway}
                onChange={(e) => setGateway(e.target.value)}
                className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              >
                {(methods?.enabledMethods?.card ?? true) && (
                  <option value="stripe">Card (Stripe)</option>
                )}
                {(methods?.enabledMethods?.upiDirect ?? true) && (
                  <option value="upi_direct">Direct UPI (0% fee)</option>
                )}
                {(methods?.enabledMethods?.bankTransfer ?? true) && (
                  <option value="bank_transfer">Bank Transfer</option>
                )}
              </select>
            </div>

            <button type="submit" disabled={busy} className="r1-btn-primary w-full">
              {busy ? 'Creating order...' : 'Create top-up order'}
            </button>
          </form>

          {utrOrderId && (
            <form
              onSubmit={handleSubmitUtr}
              className="space-y-3 rounded-[12px] border border-[var(--accent)] bg-[var(--surface)] p-5"
            >
              <h3 className="text-[15px] font-semibold">Submit UPI UTR for {utrOrderId}</h3>
              <input
                type="text"
                required
                value={utrValue}
                onChange={(e) => setUtrValue(e.target.value)}
                placeholder="12-digit UTR number"
                className="h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[14px]"
              />
              <button type="submit" disabled={busy} className="r1-btn-primary w-full text-[13px]">
                Verify UTR
              </button>
            </form>
          )}
        </div>

        {/* Right: Order Ledger */}
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-[var(--border)] px-5 py-4">
            <Receipt className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="font-sans text-[16px] font-semibold text-[var(--text)]">
              Order &amp; Invoice History
            </h2>
          </div>

          {orders.length === 0 ? (
            <p className="p-6 text-[14px] text-[var(--muted)]">No billing orders recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg)] font-mono text-[11px] uppercase text-[var(--muted)]">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-4 py-3 font-mono text-[12px]">{ord.id.slice(0, 14)}</td>
                      <td className="px-4 py-3 font-mono font-semibold">
                        ${Number(ord.amount_usd || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-[var(--muted)]">
                        {ord.payment_method || ord.type}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] uppercase">{ord.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </RecruiterShell>
  );
}
