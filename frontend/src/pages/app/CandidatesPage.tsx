import { useEffect, useState } from 'react';
import { Eye, Search, Share2, Trash2, X } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import {
  CandidateDossierView,
  type DossierInterview,
  type DossierReportData,
  type DossierTurn,
} from '@/components/app/CandidateDossierView';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';
import type { EnrichedInterviewRow } from '@/types/app';

export function CandidatesPage() {
  useDocumentHead({
    title: 'Candidates Roster — RoundOne AI Workspace',
    description: 'Search evaluated candidates across all roles, inspect dossiers, or run DPDP erasure.',
  });

  const [rows, setRows] = useState<EnrichedInterviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'selected' | 'borderline' | 'rejected' | 'pending'>('all');

  const [activeReport, setActiveReport] = useState<{
    interview: DossierInterview;
    report: DossierReportData | null;
    turns: DossierTurn[];
  } | null>(null);
  const [shareNote, setShareNote] = useState('');

  const loadRoster = () => {
    setLoading(true);
    apiFetch<EnrichedInterviewRow[]>('/org/responses')
      .then((res) => setRows(Array.isArray(res) ? res : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRoster();
  }, []);

  const filtered = rows.filter((r) => {
    if (filter !== 'all' && r.category !== filter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.candidate_name || '').toLowerCase().includes(q) ||
      (r.candidate_email || '').toLowerCase().includes(q) ||
      (r.job_title || '').toLowerCase().includes(q)
    );
  });

  const inspectDossier = async (interviewId: string) => {
    setShareNote('');
    const data = await apiFetch<{
      interview: DossierInterview;
      report: DossierReportData | null;
      turns: DossierTurn[];
    }>(`/interviews/${encodeURIComponent(interviewId)}/report`);
    setActiveReport(data);
  };

  const handleDpdpErase = async (candidateId: string, candidateName: string) => {
    if (
      !window.confirm(
        `Permanently erase "${candidateName}" under DPDP Act 2023? Personal name, email, and resume text will be anonymized.`,
      )
    ) {
      return;
    }
    await apiFetch(`/candidates/${encodeURIComponent(candidateId)}`, { method: 'DELETE' });
    loadRoster();
  };

  const createShare = async (interviewId: string) => {
    const res = await apiFetch<{ token: string }>(`/interviews/${encodeURIComponent(interviewId)}/share`, {
      method: 'POST',
      body: JSON.stringify({ expiresHours: 72, hidePii: false }),
    });
    const url = `${window.location.origin}/share/${encodeURIComponent(res.token)}`;
    navigator.clipboard?.writeText(url);
    setShareNote(`Copied 72h share URL: ${url}`);
  };

  return (
    <RecruiterShell
      title="Candidates Roster"
      subtitle="Global candidate index across every role screen with DPDP erasure controls."
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {(['all', 'selected', 'borderline', 'rejected', 'pending'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className="rounded-[8px] border px-3 py-1.5 font-mono text-[12px] uppercase"
              style={{
                backgroundColor: filter === cat ? 'var(--accent-tint)' : 'var(--surface)',
                borderColor: filter === cat ? 'var(--accent)' : 'var(--border)',
                color: filter === cat ? 'var(--text)' : 'var(--muted)',
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate, email, role..."
            className="h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pr-3 pl-9 text-[13px]"
          />
        </div>
      </div>

      {loading ? (
        <p className="mt-6 font-mono text-[13px] text-[var(--muted)]">Loading candidate roster...</p>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-[14px] text-[var(--muted)]">
          No candidate evaluations match your current search.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg)] font-mono text-[11px] uppercase text-[var(--muted)]">
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3 text-right">Actions</th>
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
                  <td className="px-4 py-3.5 text-[13px] text-[var(--text)]">
                    {row.job_title || 'Screen'}
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold tabular-nums">
                    {typeof row.score === 'number' ? `${row.score}/100` : '—'}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[11px] uppercase">
                    <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5">
                      {row.category} · {row.state}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => inspectDossier(row.interview_id)}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-[12px] hover:border-[var(--border-strong)]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Dossier
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDpdpErase(row.candidate_id, row.candidate_name)}
                        title="DPDP Right to Erasure"
                        aria-label={`Erase ${row.candidate_name}`}
                        className="rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-1.5 text-[var(--muted)] hover:text-[var(--status-red-text)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
                  onClick={() => createShare(activeReport.interview.id)}
                  className="r1-btn-secondary h-[38px] text-[13px]"
                >
                  <Share2 className="h-4 w-4 text-[var(--accent)]" />
                  Share read-only link
                </button>
                {shareNote && (
                  <span className="font-mono text-[12px]" style={{ color: 'var(--status-green-text)' }}>
                    {shareNote}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveReport(null)}
                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)]"
                aria-label="Close dossier modal"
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
