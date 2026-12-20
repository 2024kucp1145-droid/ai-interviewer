import MagicBento, { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { AdminConsoleModel } from './useAdminConsole';
export function Overview({ model }: { model: AdminConsoleModel }) {
  const { tab, statsData, activities } = model;
  return (
    <>
      {tab === 'overview' && statsData && (
        <div className="space-y-8">
          <MagicBento
            columns={4}
            minCellWidth={190}
            rowHeight={132}
            autoHeight
            interactive
            enableTilt
            intro={false}
            textAutoHide={false}
            gap={14}
            radius={14}
            items={[
              {
                id: 'adm-users',
                title: 'Recruiters & Orgs',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                      Recruiters &amp; Orgs
                    </span>
                    <p className="mt-2 font-display text-[38px] leading-none">
                      {statsData.users.total}
                    </p>
                    <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
                      {statsData.orgs} orgs · {statsData.users.pending} pending
                    </p>
                  </div>
                ),
              },
              {
                id: 'adm-interviews',
                title: 'Interviews',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                      Interviews
                    </span>
                    <p className="mt-2 font-display text-[38px] leading-none">
                      {statsData.interviews.total}
                    </p>
                    <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
                      {statsData.interviews.completed} completed · {statsData.completionRate}% rate
                    </p>
                  </div>
                ),
              },
              {
                id: 'adm-score',
                title: 'Avg Candidate Score',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                      Avg Candidate Score
                    </span>
                    <p className="mt-2 font-display text-[38px] leading-none">
                      {statsData.avgScore ?? '—'}
                    </p>
                    <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
                      {statsData.candidates} candidates · {statsData.jobs} roles
                    </p>
                  </div>
                ),
              },
              {
                id: 'adm-spend',
                title: 'Est. AI Inference Spend',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                      Est. AI Inference Spend
                    </span>
                    <p className="mt-2 font-display text-[38px] leading-none">
                      ${statsData.tokens.estCostUsd}
                    </p>
                    <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
                      ₹{statsData.tokens.estCostInr} · {statsData.activitiesToday} events today
                    </p>
                  </div>
                ),
              },
            ]}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <MagicBentoPanel bodyClassName="p-6" radius={12}>
              <h2 className="font-sans text-[16px] font-semibold">Top Organizations</h2>
              <div className="mt-4 divide-y divide-[var(--border)]">
                {(statsData.topCompanies || []).map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-3 text-[14px]">
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="font-mono text-[12px] text-[var(--muted)]">
                        {c.plan || 'free_trial'} · {c.included_interviews ?? 0} credits
                      </p>
                    </div>
                    <span className="font-mono text-[13px] text-[var(--text)]">
                      {c.completed_count}/{c.interview_count} done
                    </span>
                  </div>
                ))}
                {statsData.topCompanies?.length === 0 && (
                  <p className="py-4 text-[14px] text-[var(--muted)]">
                    No organization activity yet.
                  </p>
                )}
              </div>
            </MagicBentoPanel>

            <MagicBentoPanel bodyClassName="p-6" radius={12}>
              <h2 className="font-sans text-[16px] font-semibold">Recent admin activity</h2>
              <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto">
                {activities.map((a, i) => (
                  <div
                    key={a.id || i}
                    className="flex items-start justify-between gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[12px] font-semibold">{a.action}</p>
                      <p className="truncate text-[12px] text-[var(--muted)]">
                        {a.actor_email || a.actor_name || 'System'}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--muted)]">
                      {String(a.created_at || '').slice(0, 16)}
                    </span>
                  </div>
                ))}
              </div>
            </MagicBentoPanel>
          </div>
        </div>
      )}
    </>
  );
}
