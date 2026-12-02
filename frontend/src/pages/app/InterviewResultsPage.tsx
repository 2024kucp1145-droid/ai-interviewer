import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Share2, X } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import {
  CandidateDossierView,
  type DossierInterview,
  type DossierReportData,
  type DossierTurn,
} from '@/components/app/CandidateDossierView';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';
import type { EnrichedInterviewRow, JobRecord } from '@/types/app';

export function InterviewResultsPage() {
  const { id = '' } = useParams<{ id: string }>();

  const [job, setJob] = useState<JobRecord | null>(null);
  const [rows, setRows] = useState<EnrichedInterviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'selected' | 'borderline' | 'rejected' | 'pending'
  >('all');

  const [activeReport, setActiveReport] = useState<{
    interview: DossierInterview;
    report: DossierReportData | null;
    turns: DossierTurn[];
  } | null>(null);
  const [shareUrl, setShareUrl] = useState('');
  const [decisionBusyId, setDecisionBusyId] = useState('');

  useDocumentHead({
    title: job ? `${job.title} Merit Ranking — RoundOne AI` : 'Merit Ranking — RoundOne AI',
    description: 'Inspect weighted candidate ranking, transcript evidence, and expiring share links.',
  });

  const loadData = () => {
    setLoading(true);
    Promise.all([
      apiFetch<JobRecord>(`/jobs/${encodeURIComponent(id)}`),
      apiFetch<EnrichedInterviewRow[]>(`/jobs/${encodeURIComponent(id)}/interviews`),
    ])
      .then(([j, ivs]) => {
        setJob(j);
        setRows(
          (Array.isArray(ivs) ? ivs : []).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const openReport = async (interviewId: string) => {
    setShareUrl('');
    const data = await apiFetch<{
      interview: DossierInterview;
      report: DossierReportData | null;
      turns: DossierTurn[];
    }>(`/interviews/${encodeURIComponent(interviewId)}/report`);
    setActiveReport(data);
  };

  const handleDecisionChange = async (
    interviewId: string,
    manual_decision: 'auto' | 'selected' | 'borderline' | 'rejected',
  ) => {
    setDecisionBusyId(interviewId);
    try {
      await apiFetch(`/interviews/${encodeURIComponent(interviewId)}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({ manual_decision }),
      });
      loadData();
    } finally {
      setDecisionBusyId('');
    }
  };

  const handleShare = async (interviewId: string) => {
    const res = await apiFetch<{ token: string }>(`/interviews/${encodeURIComponent(interviewId)}/share`, {
      method: 'POST',
      body: JSON.stringify({ expiresHours: 72, hidePii: false }),
    });
    const url = `${window.location.origin}/share/${encodeURIComponent(res.token)}`;
    setShareUrl(url);
    navigator.clipboard?.writeText(url);
  };

  const filtered = rows.filter((r) => categoryFilter === 'all' || r.category === categoryFilter);

  return (
    <RecruiterShell
      title={job ? `${job.title} — Merit Ranking` : 'Merit Ranking'}
      subtitle="Weighted evaluation ranking, reviewer decision overrides, and panel share links."
      actions={
        <Link to={`/app/interviews/${id}`} className="r1-btn-secondary text-[13px] no-underline">
          <ArrowLeft className="h-4 w-4" />
          Edit role &amp; invite
        </Link>
      }
    >
      <div className="flex flex-wrap gap-2">
        {(['all', 'selected', 'borderline', 'rejected', 'pending'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className="rounded-[8px] border px-3 py-1.5 font-mono text-[12px] uppercase"
            style={{
              backgroundColor: categoryFilter === cat ? 'var(--accent-tint)' : 'var(--surface)',
              borderColor: categoryFilter === cat ? 'var(--accent)' : 'var(--border)',
              color: categoryFilter === cat ? 'var(--text)' : 'var(--muted)',
            }}
          >
            {cat} (
            {cat === 'all' ? rows.length : rows.filter((r) => r.category === cat).length})
          </button>
        ))}
      </div>

      {loading ? (
        <p className="mt-6 font-mono text-[13px] text-[var(--muted)]">
          Loading candidate ranking...
        </p>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-[14px] text-[var(--muted)]">
          No candidates in this ranking bucket yet.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg)] font-mono text-[11px] uppercase text-[var(--muted)]">
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Override</th>
                <th className="px-4 py-3 text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.map((row) => (
                <tr key={row.interview_id}>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-[var(--text)]">{row.candidate_name}</p>
                    <p className="font-mono text-[11px] text-[var(--muted)]">
                      {row.candidate_email}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-[var(--text)] tabular-nums">
                    {typeof row.score === 'number' ? `${row.score}/100` : '—'}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 font-mono text-[11px] uppercase">
                      {row.category} · {row.state}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      aria-label={`Decision for ${row.candidate_name}`}
                      disabled={decisionBusyId === row.interview_id}
                      value={row.manual_decision || 'auto'}
                      onChange={(e) =>
                        handleDecisionChange(
                          row.interview_id,
                          e.target.value as 'auto' | 'selected' | 'borderline' | 'rejected',
                        )
                      }
                      className="h-[34px] rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-[12px]"
                    >
                      <option value="auto">AI Auto</option>
                      <option value="selected">Selected</option>
                      <option value="borderline">Borderline</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openReport(row.interview_id)}
                        className="rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-[12px] text-[var(--text)] hover:border-[var(--border-strong)]"
                      >
                        Inspect dossier
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Full Dossier Inspector Modal */}
      {activeReport && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="max-h-[92vh] w-full max-w-[1040px] overflow-y-auto rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleShare(activeReport.interview.id)}
                  className="r1-btn-secondary h-[38px] text-[13px]"
                >
                  <Share2 className="h-4 w-4 text-[var(--accent)]" />
                  Create 72h share link
                </button>
                {shareUrl && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1 font-mono text-[12px]"
                    style={{
                      color: 'var(--status-green-text)',
                      backgroundColor: 'var(--status-green-bg)',
                    }}
                  >
                    <Check className="h-3.5 w-3.5" /> Copied: {shareUrl}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveReport(null)}
                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                aria-label="Close dossier inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <CandidateDossierView
              interview={activeReport.interview}
              report={activeReport.report}
              turns={activeReport.turns || []}
            />
          </div>
        </div>
      )}
    </RecruiterShell>
  );
}
