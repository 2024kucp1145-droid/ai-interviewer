import { Trash2 } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { AdminConsoleModel } from './useAdminConsole';
export function UsersPanel({ model }: { model: AdminConsoleModel }) {
  const {
    isOwner,
    tab,
    loadingData,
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
              aria-label="Search accounts"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search by name, email or company"
              className="h-10 w-full max-w-sm rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[14px]"
            />
            <select
              aria-label="Account status"
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[14px]"
            >
              <option value="all">All statuses</option>
              <option value="approved">Approved</option>
              <option value="pending_approval">Pending approval</option>
              <option value="suspended">Suspended</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <MagicBentoPanel bodyClassName="overflow-x-auto" radius={12}>
            {!filteredUsers.length ? (
              <div className="p-6 text-center text-sm">
                <p role="status">
                  {loadingData
                    ? 'Loading accounts…'
                    : userSearch || userStatusFilter !== 'all'
                      ? 'No accounts match these filters.'
                      : 'No recruiter accounts yet.'}
                </p>
                {!loadingData && (userSearch || userStatusFilter !== 'all') && (
                  <button
                    className="fh-admin-link"
                    onClick={() => {
                      setUserSearch('');
                      setUserStatusFilter('all');
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <table
                aria-label="Recruiter accounts"
                className="fh-account-table w-full border-collapse text-left text-[13px]"
              >
                <thead>
                  <tr className="border-b border-[var(--border)] font-mono text-[11px] uppercase text-[var(--muted)]">
                    <th className="p-3.5">Recruiter</th>
                    <th className="p-3.5">Organization</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Credits</th>
                    {isOwner && <th className="p-3.5 text-right">Actions</th>}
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
                        <p>{u.org_name || 'No organization'}</p>
                        <p className="font-mono text-[11px] text-[var(--muted)]">
                          {u.total_jobs} jobs · {u.total_interviews} interviews
                        </p>
                      </td>
                      <td className="p-3.5 font-mono text-[12px]">
                        <span
                          className="inline-block rounded-full px-2.5 py-0.5 capitalize"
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
                          {u.approval_status.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-semibold">
                            {u.org_credits ?? 0} <span className="lg:hidden">credits</span>
                          </span>
                          {isOwner && (
                            <>
                              <input
                                type="number"
                                value={creditAdjustMap[u.id] ?? ''}
                                placeholder="±"
                                step={1}
                                onChange={(e) =>
                                  setCreditAdjustMap((prev) => ({
                                    ...prev,
                                    [u.id]: e.target.value,
                                  }))
                                }
                                aria-label={`Credit adjustment for ${u.email}`}
                                className="h-7 w-14 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-1.5 font-mono text-[12px]"
                              />
                              <button
                                type="button"
                                disabled={
                                  !Number.isSafeInteger(Number(creditAdjustMap[u.id])) ||
                                  !Number(creditAdjustMap[u.id])
                                }
                                onClick={() => void handleAdjustCredits(u.id)}
                                className="rounded-[6px] border border-[var(--border)] px-2 py-1 font-mono text-[11px]"
                              >
                                {Number(creditAdjustMap[u.id]) < 0 ? 'Remove' : 'Add'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      {isOwner && (
                        <td className="p-3.5 lg:text-right">
                          <div className="inline-flex flex-wrap gap-1.5 lg:justify-end">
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
                            {u.approval_status === 'pending_approval' && (
                              <button
                                type="button"
                                className="rounded-[6px] bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--button-ink)]"
                                onClick={() => {
                                  if (window.confirm('Approve the account for ' + u.email + '?'))
                                    void handleUserStatus(u.id, 'approved');
                                }}
                              >
                                Approve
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
                              {u.approval_status === 'suspended' ? 'Restore' : 'Suspend'}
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
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </MagicBentoPanel>
        </div>
      )}
    </>
  );
}
