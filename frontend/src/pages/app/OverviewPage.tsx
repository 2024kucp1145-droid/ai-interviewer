import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, CheckCircle2, CreditCard, Plus, Users } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';
import type { EnrichedInterviewRow, JobRecord } from '@/types/app';

interface UsageResponse {
  totalJobs: number;
  completedInterviews: number;
  stats?: {
    total_interviews?: number;
  };
}

interface BillingBalanceResponse {
  creditsRemaining: number;
  plan: string;
}

export function OverviewPage() {
  useDocumentHead({
    title: 'Overview — RoundOne AI Workspace',
    description: 'Overview of active role interviews, candidate scores, and screening credits.',
  });

  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [balance, setBalance] = useState<BillingBalanceResponse | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [responses, setResponses] = useState<EnrichedInterviewRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<UsageResponse>('/usage').catch(() => null),
      apiFetch<BillingBalanceResponse>('/billing/balance').catch(() => null),
      apiFetch<JobRecord[]>('/jobs').catch(() => []),
      apiFetch<EnrichedInterviewRow[]>('/org/responses').catch(() => []),
    ])
      .then(([u, b, j, r]) => {
        setUsage(u);
        setBalance(b);
        setJobs(Array.isArray(j) ? j : []);
        setResponses(Array.isArray(r) ? r : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const selectedCount = responses.filter((r) => r.category === 'selected').length;
  const completedCount =
    usage?.completedInterviews ??
    responses.filter((r) => r.state === 'completed' || r.state === 'report_ready').length;

  return (
    <RecruiterShell
      title="Workspace Overview"
      subtitle="Active technical screens, credit headroom, and recent scored dossiers."
      actions={
        <Link to="/app/interviews?create=1" className="r1-btn-primary text-[14px] no-underline">
          <Plus className="h-4 w-4" />
          New role screen
        </Link>
      }
    >
      {/* Top KPI Ledger */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--muted)]">
            <span>Remaining Credits</span>
            <CreditCard className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="mt-2 font-display text-[38px] leading-none text-[var(--text)] tabular-nums">
            {balance ? balance.creditsRemaining : '—'}
          </p>
          <Link
            to="/app/billing"
            className="mt-2 inline-flex items-center gap-1 font-mono text-[12px] text-[var(--muted)] no-underline hover:text-[var(--text)]"
          >
            {(balance?.plan || 'free_trial').replace(/_/g, ' ')} plan · Manage billing
          </Link>
        </div>

        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--muted)]">
            <span>Role Screens</span>
            <Briefcase className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="mt-2 font-display text-[38px] leading-none text-[var(--text)] tabular-nums">
            {jobs.length || usage?.totalJobs || 0}
          </p>
          <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
            Active &amp; draft blueprints
          </p>
        </div>

        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--muted)]">
            <span>Completed Calls</span>
            <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="mt-2 font-display text-[38px] leading-none text-[var(--text)] tabular-nums">
            {completedCount}
          </p>
          <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
            Of {responses.length} invited total
          </p>
        </div>

        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--muted)]">
            <span>Shortlisted</span>
            <Users className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="mt-2 font-display text-[38px] leading-none text-[var(--text)] tabular-nums">
            {selectedCount}
          </p>
          <p className="mt-2 font-mono text-[12px] text-[var(--muted)]">
            Meeting target cutoff
          </p>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 font-mono text-[13px] text-[var(--muted)]">
          Loading workspace records...
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Active Role Screens */}
          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] xl:col-span-6">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <h2 className="font-sans text-[16px] font-semibold text-[var(--text)]">
                Recent Role Screens
              </h2>
              <Link
                to="/app/interviews"
                className="inline-flex items-center gap-1 font-mono text-[12px] text-[var(--accent)] no-underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {jobs.length === 0 ? (
              <div className="p-6 text-[14px] text-[var(--muted)]">
                No role interviews created yet.{' '}
                <Link to="/app/interviews?create=1" className="text-[var(--accent)] underline">
                  Create your first role blueprint
                </Link>{' '}
                or clone one from Templates.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {jobs.slice(0, 6).map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/app/interviews/${job.id}`}
                        className="block truncate text-[15px] font-semibold text-[var(--text)] no-underline hover:underline"
                      >
                        {job.title}
                      </Link>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--muted)]">
                        {job.level} · {job.max_minutes}m · {job.total_candidates ?? 0} candidates
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/app/interviews/${job.id}/results`}
                        className="rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--text)] no-underline hover:border-[var(--border-strong)]"
                      >
                        Merit ({job.completed_candidates ?? 0})
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Evaluations */}
          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] xl:col-span-6">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <h2 className="font-sans text-[16px] font-semibold text-[var(--text)]">
                Recent Candidate Dossiers
              </h2>
              <Link
                to="/app/candidates"
                className="inline-flex items-center gap-1 font-mono text-[12px] text-[var(--accent)] no-underline"
              >
                Roster <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {responses.length === 0 ? (
              <div className="p-6 text-[14px] text-[var(--muted)]">
                No candidates have completed a screening call yet. Invite candidates inside any
                role blueprint.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {responses.slice(0, 6).map((row) => (
                  <div
                    key={row.interview_id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-[var(--text)]">
                        {row.candidate_name}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[var(--muted)]">
                        {row.job_title || 'Screen'} · {row.state}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {typeof row.score === 'number' && (
                        <span className="font-mono text-[14px] font-semibold text-[var(--text)] tabular-nums">
                          {row.score}/100
                        </span>
                      )}
                      <span
                        className="rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase"
                        style={{
                          color:
                            row.category === 'selected'
                              ? 'var(--status-green-text)'
                              : row.category === 'borderline'
                                ? 'var(--status-amber-text)'
                                : row.category === 'rejected'
                                  ? 'var(--status-red-text)'
                                  : 'var(--muted)',
                          backgroundColor:
                            row.category === 'selected'
                              ? 'var(--status-green-bg)'
                              : row.category === 'borderline'
                                ? 'var(--status-amber-bg)'
                                : row.category === 'rejected'
                                  ? 'var(--status-red-bg)'
                                  : 'var(--surface-subtle)',
                        }}
                      >
                        {row.category}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </RecruiterShell>
  );
}
