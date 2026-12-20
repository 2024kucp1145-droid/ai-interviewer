import { Trash2 } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { AdminConsoleModel } from './useAdminConsole';
export function UsersPanel({ model }: { model: AdminConsoleModel }) {
  const {
    isOwner,
    tab,
    userSearch,
    setUserSearch,
    userStatusFilter,
    setUserStatusFilter,
    filteredUsers,
    creditAdjustMap,
    setCreditAdjustMap,
    handleAdjustCredits,
    handleVerifyUserEmail,
    handleUserStatus,
    handleDeleteUser,
  } = model;
  return (
    <>
      {tab === 'users' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search recruiter name, email, or organization…"
              className="h-10 w-full max-w-sm rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[14px]"
            />
            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[14px]"
            >
              <option value="all">All statuses</option>
              <option value="approved">Approved</option>
              <option value="pending_approval">Pending approval</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <MagicBentoPanel bodyClassName="overflow-x-auto" radius={12}>
            <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border)] font-mono text-[11px] uppercase text-[var(--muted)]">
                  <th className="p-3.5">Recruiter</th>
                  <th className="p-3.5">Organization</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Credits</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3.5">
                      <p className="font-medium text-[var(--text)]">{u.full_name}</p>
                      <p className="font-mono text-[12px] text-[var(--muted)]">{u.email}</p>
                    </td>
                    <td className="p-3.5">
                      <p>{u.org_name || '—'}</p>
                      <p className="font-mono text-[11px] text-[var(--muted)]">
                        {u.total_jobs} jobs · {u.total_interviews} interviews
                      </p>
                    </td>
                    <td className="p-3.5 font-mono text-[12px]">
                      <span
                        className="rounded-full px-2.5 py-0.5"
                        style={{
                          backgroundColor:
                            u.approval_status === 'approved'
                              ? 'var(--status-green-bg)'
                              : u.approval_status === 'suspended'
                                ? 'var(--status-red-bg)'
                                : 'var(--status-amber-bg)',
                          color:
                            u.approval_status === 'approved'
                              ? 'var(--status-green-text)'
                              : u.approval_status === 'suspended'
                                ? 'var(--status-red-text)'
                                : 'var(--status-amber-text)',
                        }}
                      >
                        {u.approval_status}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold">{u.org_credits ?? 0}</span>
                        {isOwner && (
                          <>
                            <input
                              type="number"
                              value={creditAdjustMap[u.id] ?? '10'}
                              onChange={(e) =>
                                setCreditAdjustMap((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                              aria-label="Credits delta"
                              className="h-7 w-14 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-1.5 font-mono text-[12px]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAdjustCredits(u.id)}
                              className="rounded-[6px] border border-[var(--border)] px-2 py-1 font-mono text-[11px]"
                            >
                              +Add
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="p-3.5 text-right">
                      {isOwner && (
                        <>
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {!u.is_verified && (
                              <button
                                type="button"
                                onClick={() => void handleVerifyUserEmail(u.id)}
                                title="Verify email"
                                className="rounded-[6px] border border-[var(--border)] px-2 py-1 font-mono text-[11px]"
                              >
                                Verify
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void handleUserStatus(
                                  u.id,
                                  u.approval_status === 'suspended' ? 'approved' : 'suspended',
                                )
                              }
                              className="rounded-[6px] border border-[var(--border)] px-2 py-1 font-mono text-[11px]"
                            >
                              {u.approval_status === 'suspended' ? 'Approve' : 'Suspend'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteUser(u.id, u.email)}
                              aria-label={`Delete ${u.email}`}
                              className="rounded-[6px] border border-[var(--border)] p-1.5 text-[var(--status-red-text)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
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
