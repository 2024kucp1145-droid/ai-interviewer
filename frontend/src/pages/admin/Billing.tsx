import { Plus } from 'lucide-react';
import MagicBento, { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { AdminConsoleModel } from './useAdminConsole';
export function Billing({ model }: { model: AdminConsoleModel }) {
  const {
    isOwner,
    tab,
    orderStats,
    handleCreateCoupon,
    newCouponCode,
    setNewCouponCode,
    newCouponPct,
    setNewCouponPct,
    coupons,
    handleDeleteCoupon,
    orders,
    handleMarkOrderPaid,
  } = model;
  return (
    <>
      {tab === 'billing' && (
        <div className="space-y-8">
          <MagicBento
            columns={3}
            minCellWidth={200}
            rowHeight={116}
            autoHeight
            interactive
            enableTilt
            intro={false}
            textAutoHide={false}
            gap={14}
            radius={14}
            items={[
              {
                id: 'adm-rev',
                title: 'Paid Revenue',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase text-[var(--muted)]">
                      Paid Revenue
                    </span>
                    <p className="mt-2 font-display text-[36px] leading-none">
                      ${orderStats.totalRevenue.toFixed(2)}
                    </p>
                  </div>
                ),
              },
              {
                id: 'adm-paid',
                title: 'Paid Orders',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase text-[var(--muted)]">
                      Paid Orders
                    </span>
                    <p className="mt-2 font-display text-[36px] leading-none">
                      {orderStats.paidOrders}
                    </p>
                  </div>
                ),
              },
              {
                id: 'adm-pending',
                title: 'Pending Verification',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase text-[var(--muted)]">
                      Pending Verification
                    </span>
                    <p className="mt-2 font-display text-[36px] leading-none">
                      {orderStats.pendingOrders}
                    </p>
                  </div>
                ),
              },
            ]}
          />

          <MagicBentoPanel bodyClassName="p-6" radius={12}>
            <h2 className="font-sans text-[16px] font-semibold">Promo Coupons</h2>
            {isOwner && (
              <>
                <form onSubmit={handleCreateCoupon} className="mt-4 flex flex-wrap gap-3">
                  <input
                    type="text"
                    required
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value)}
                    placeholder="COUPON25"
                    className="h-10 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px] uppercase"
                  />
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={newCouponPct}
                    onChange={(e) => setNewCouponPct(e.target.value)}
                    className="h-10 w-28 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px]"
                  />
                  <button type="submit" className="r1-btn-primary h-10 text-[13px]">
                    <Plus className="h-4 w-4" />
                    Create coupon
                  </button>
                </form>
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {coupons.map((c) => (
                <div
                  key={c.code}
                  className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-[12px]"
                >
                  <span className="font-semibold">{c.code}</span>
                  <span className="text-[var(--muted)]">{c.discount_percent}% off</span>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCoupon(c.code)}
                        aria-label={`Delete coupon ${c.code}`}
                        className="text-[var(--status-red-text)]"
                      >
                        ×
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          </MagicBentoPanel>

          <MagicBentoPanel bodyClassName="overflow-x-auto" radius={12}>
            <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border)] font-mono text-[11px] uppercase text-[var(--muted)]">
                  <th className="p-3.5">Organization</th>
                  <th className="p-3.5">Type / Plan</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Method / Ref</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="p-3.5">
                      <p className="font-medium">{o.org_name || o.org_id}</p>
                      <p className="font-mono text-[11px] text-[var(--muted)]">
                        {o.recruiter_email || '—'}
                      </p>
                    </td>
                    <td className="p-3.5 font-mono text-[12px]">
                      {o.type === 'subscription' ? o.plan_id : `${o.quantity || 1} credits`}
                    </td>
                    <td className="p-3.5 font-mono font-semibold">${o.amount_usd}</td>
                    <td className="p-3.5 font-mono text-[12px] text-[var(--muted)]">
                      {o.payment_method || 'manual'} {o.utr_number ? `· ${o.utr_number}` : ''}
                    </td>
                    <td className="p-3.5 font-mono text-[12px]">{o.status}</td>
                    <td className="p-3.5 text-right">
                      {isOwner && o.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => void handleMarkOrderPaid(o.id)}
                          className="rounded-[7px] border border-[var(--border)] px-3 py-1 font-mono text-[11px] font-medium hover:border-[var(--accent)]"
                        >
                          Mark paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </MagicBentoPanel>
        </div>
      )}
    </>
  );
}
