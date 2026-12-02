import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Code2, Plus, Search, Trash2, X } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';
import type { JobRecord, LeetCodeSummary } from '@/types/app';

type StageFilter = 'all' | 'active' | 'scored' | 'blueprints';

export function InterviewsPage() {
  useDocumentHead({
    title: 'Interviews — RoundOne AI Workspace',
    description: 'Manage role blueprints, active screenings, and scored interview pipelines.',
  });

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [problems, setProblems] = useState<LeetCodeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<StageFilter>('all');
  const [search, setSearch] = useState('');

  const [showCreate, setShowCreate] = useState(() => searchParams.get('create') === '1');
  const [title, setTitle] = useState('');
  const [jdText, setJdText] = useState('');
  const [skills, setSkills] = useState('');
  const [level, setLevel] = useState('mid');
  const [maxMinutes, setMaxMinutes] = useState(20);
  const [maxQuestions, setMaxQuestions] = useState(6);
  const [questionMode, setQuestionMode] = useState('ai_adaptive');
  const [customQuestions, setCustomQuestions] = useState('');
  const [selectedProblemId, setSelectedProblemId] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const loadJobs = () => {
    setLoading(true);
    apiFetch<JobRecord[]>('/jobs')
      .then((res) => setJobs(Array.isArray(res) ? res : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadJobs();
    apiFetch<{ problems?: LeetCodeSummary[]; items?: LeetCodeSummary[] }>(
      '/api/leetcode/problems?limit=40',
      { skipAuth: true },
    )
      .then((res) => {
        setProblems(res.problems || res.items || []);
      })
      .catch(() => {});
  }, []);

  const filtered = jobs.filter((job) => {
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      job.title.toLowerCase().includes(q) ||
      (job.skills || '').toLowerCase().includes(q);
    if (!matchText) return false;
    if (stage === 'active') return (job.total_candidates ?? 0) > 0 && (job.pending_candidates ?? 0) > 0;
    if (stage === 'scored') return (job.completed_candidates ?? 0) > 0;
    if (stage === 'blueprints') return (job.total_candidates ?? 0) === 0;
    return true;
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const created = await apiFetch<{ job?: JobRecord; id?: string }>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          jd_text: jdText.trim(),
          skills: skills.trim() || undefined,
          level,
          max_minutes: maxMinutes,
          max_questions: maxQuestions,
          question_mode: questionMode,
          custom_questions: customQuestions.trim(),
          leetcode_problem: selectedProblemId,
          terminal_required: selectedProblemId ? 1 : 0,
        }),
      });
      const newId = created.job?.id || created.id;
      setShowCreate(false);
      setSearchParams({});
      setTitle('');
      setJdText('');
      setSkills('');
      if (newId) {
        navigate(`/app/interviews/${newId}`);
      } else {
        loadJobs();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create interview role.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (jobId: string, jobTitle: string) => {
    if (!window.confirm(`Delete "${jobTitle}" and unlink pending invites?`)) return;
    try {
      await apiFetch(`/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <RecruiterShell
      title="Role Interviews"
      subtitle="Create interview blueprints, track candidate completion, and open rubric editors."
      actions={
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="r1-btn-primary text-[14px]"
        >
          <Plus className="h-4 w-4" />
          New role screen
        </button>
      }
    >
      {/* Pipeline Filter & Search */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `All (${jobs.length})` },
              {
                id: 'blueprints',
                label: `Blueprints (${jobs.filter((j) => (j.total_candidates ?? 0) === 0).length})`,
              },
              {
                id: 'active',
                label: `Active (${jobs.filter((j) => (j.total_candidates ?? 0) > 0 && (j.pending_candidates ?? 0) > 0).length})`,
              },
              {
                id: 'scored',
                label: `Scored (${jobs.filter((j) => (j.completed_candidates ?? 0) > 0).length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStage(tab.id)}
              className="rounded-[8px] border px-3 py-1.5 font-mono text-[12px]"
              style={{
                backgroundColor: stage === tab.id ? 'var(--accent-tint)' : 'var(--surface)',
                borderColor: stage === tab.id ? 'var(--accent)' : 'var(--border)',
                color: stage === tab.id ? 'var(--text)' : 'var(--muted)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by role or skill..."
            className="h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pr-3 pl-9 text-[13px]"
          />
        </div>
      </div>

      {/* Jobs Grid / List */}
      {loading ? (
        <p className="mt-8 font-mono text-[13px] text-[var(--muted)]">Loading role screens...</p>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-[15px] text-[var(--muted)]">No interview blueprints match this view.</p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="mt-4 r1-btn-primary text-[14px]"
          >
            Create role screen
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((job) => (
            <article
              key={job.id}
              className="flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] uppercase text-[var(--accent)]">
                      {job.level} · {job.max_minutes} mins
                    </span>
                    <h2 className="mt-1 font-sans text-[18px] font-semibold text-[var(--text)]">
                      {job.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(job.id, job.title)}
                    aria-label={`Delete ${job.title}`}
                    className="rounded-[6px] p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--status-red-text)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-2 line-clamp-2 text-[13px] text-[var(--muted)]">
                  {job.skills || job.jd_text}
                </p>

                {job.leetcode_problem && (
                  <span className="mt-3 inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--text)]">
                    <Code2 className="h-3 w-3 text-[var(--accent)]" />
                    IDE problem #{job.leetcode_problem}
                  </span>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-2.5 font-mono text-[11px]">
                  <div>
                    <span className="block text-[var(--muted)]">Invited</span>
                    <span className="font-semibold text-[var(--text)]">
                      {job.total_candidates ?? 0}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[var(--muted)]">Scored</span>
                    <span className="font-semibold text-[var(--text)]">
                      {job.completed_candidates ?? 0}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[var(--muted)]">Avg</span>
                    <span className="font-semibold text-[var(--text)]">
                      {job.avg_score !== null && job.avg_score !== undefined
                        ? `${job.avg_score}%`
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[var(--border)] pt-4">
                <Link
                  to={`/app/interviews/${job.id}`}
                  className="r1-btn-secondary h-[36px] flex-1 px-3 text-[13px] no-underline"
                >
                  Configure &amp; Invite
                </Link>
                <Link
                  to={`/app/interviews/${job.id}/results`}
                  className="r1-btn-primary h-[36px] flex-1 px-3 text-[13px] no-underline"
                >
                  Results <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Role Modal */}
      {showCreate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-[600px] overflow-y-auto rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase text-[var(--accent)]">
                  New Screening Blueprint
                </p>
                <h2 className="mt-1 font-display text-[30px] text-[var(--text)]">
                  Configure Role Interview
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setSearchParams({});
                }}
                className="rounded-[6px] p-1 text-[var(--muted)] hover:text-[var(--text)]"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <p className="mt-3 text-[13px]" style={{ color: 'var(--status-red-text)' }}>
                {error}
              </p>
            )}

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                  Role Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Senior Backend Engineer"
                  className="mt-1 h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                />
              </div>

              <div>
                <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                  Job Description / Focus Areas
                </label>
                <textarea
                  rows={3}
                  required
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                  placeholder="Distributed caching, Postgres transactions, TypeScript services..."
                  className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                    Level
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="mt-1 h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                  >
                    <option value="junior">Junior (0-2 yrs)</option>
                    <option value="mid">Mid-level (2-5 yrs)</option>
                    <option value="senior">Senior / Staff (5+ yrs)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={maxMinutes}
                    onChange={(e) => setMaxMinutes(Number(e.target.value))}
                    className="mt-1 h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                    Questions
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={15}
                    value={maxQuestions}
                    onChange={(e) => setMaxQuestions(Number(e.target.value))}
                    className="mt-1 h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                    Core Skills (comma separated)
                  </label>
                  <input
                    type="text"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Node.js, PostgreSQL, Redis"
                    className="mt-1 h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                    Question Mode
                  </label>
                  <select
                    value={questionMode}
                    onChange={(e) => setQuestionMode(e.target.value)}
                    className="mt-1 h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                  >
                    <option value="ai_adaptive">AI Adaptive Follow-Up</option>
                    <option value="hybrid">Hybrid (Fixed + Follow-Ups)</option>
                    <option value="custom">Custom Bank Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                  Attach Live Coding Exercise (optional)
                </label>
                <select
                  value={selectedProblemId}
                  onChange={(e) => setSelectedProblemId(e.target.value)}
                  className="mt-1 h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                >
                  <option value="">Voice-only screening (no IDE coding task)</option>
                  {problems.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.frontend_id || p.id} · {p.title} ({p.difficulty})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[12px] uppercase text-[var(--muted)]">
                  Required Prompts (one per line, optional)
                </label>
                <textarea
                  rows={2}
                  value={customQuestions}
                  onChange={(e) => setCustomQuestions(e.target.value)}
                  placeholder="How do you prevent race conditions during webhook retries?"
                  className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="r1-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="r1-btn-primary">
                  {creating ? 'Creating...' : 'Create & configure'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </RecruiterShell>
  );
}
