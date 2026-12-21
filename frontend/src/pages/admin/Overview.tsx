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
                title: 'Recruiter accounts',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                      Recruiter accounts
                    </span>
                    <p className="mt-2 font-display text-[38px] leading-none">
                      {statsData.users.total}
                    </p>
                    <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
                      {statsData.orgs}{' '}
                      {Number(statsData.orgs) === 1 ? 'organization' : 'organizations'} ·{' '}
                      {statsData.users.pending} pending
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
                      {Number(statsData.interviews.total) > 0
                        ? `${statsData.interviews.completed} completed (${statsData.completionRate}%)`
                        : 'No interviews yet'}
                    </p>
                  </div>
                ),
              },
              {
                id: 'adm-score',
                title: 'Average score',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                      Average score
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
                title: 'Estimated AI cost',
                content: (
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                      Estimated AI cost
                    </span>
                    <p className="mt-2 font-display text-[38px] leading-none">
                      {Number(statsData.tokens.estCostInr).toLocaleString('en-IN', {
                        style: 'currency',
                        currency: 'INR',
                        maximumFractionDigits: 2,
                      })}
                    </p>
                    <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
                      ${statsData.tokens.estCostUsd} USD
                    </p>
                  </div>
                ),
              },
            ]}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <MagicBentoPanel bodyClassName="p-6" radius={12}>
              <h2 className="font-sans text-[16px] font-semibold">Top organizations</h2>
              <div className="mt-4 divide-y divide-[var(--border)]">
                {(statsData.topCompanies || []).map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-[14px] [overflow-wrap:anywhere]"
                  >
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="font-mono text-[12px] text-[var(--muted)]">
                        {(c.plan || 'Free trial').replaceAll('_', ' ')} ·{' '}
                        {c.included_interviews ?? 0} credits
                      </p>
                    </div>
                    <span className="font-mono text-[13px] text-[var(--text)]">
                      {Number(c.interview_count) > 0
                        ? `${c.completed_count} of ${c.interview_count} completed`
                        : 'No interviews yet'}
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
                {!activities.length && (
                  <p className="text-sm text-[var(--muted)]">No recent activity.</p>
                )}
                {activities.map((a, i) => (
                  <div
                    key={a.id || i}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold [overflow-wrap:anywhere]">
                        {a.action
                          .replaceAll('_', ' ')
                          .toLowerCase()
                          .replace(/^./, (letter) => letter.toUpperCase())}
                      </p>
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
