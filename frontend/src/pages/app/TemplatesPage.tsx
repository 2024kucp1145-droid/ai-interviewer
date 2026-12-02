import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Code2, Plus, Search, Trash2 } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';
import type { LeetCodeSummary } from '@/types/app';

interface CatalogQuestion {
  id: string;
  domain?: string;
  category?: string;
  skill?: string;
  difficulty?: string;
  question: string;
  expected_answer?: string;
}

const ROLE_BLUEPRINTS = [
  {
    title: 'Senior Backend Engineer (Distributed Systems)',
    skills: 'Node.js, PostgreSQL, Redis, Distributed Locks, REST APIs',
    level: 'senior',
    max_minutes: 25,
    jd_text:
      'Design transactional payment & webhook services with atomic Lua scripts, Postgres isolation guarantees, and fault-tolerant queues.',
  },
  {
    title: 'Frontend Product Engineer (React + TypeScript)',
    skills: 'React, TypeScript, CSS Layout, State Synchronization, Accessibility',
    level: 'mid',
    max_minutes: 20,
    jd_text:
      'Build accessible multi-step interfaces with optimistic mutations, keyboard navigation, and client telemetry.',
  },
  {
    title: 'Platform & Infrastructure Engineer',
    skills: 'Linux, Docker, PostgreSQL, CI/CD, Observability, TLS',
    level: 'senior',
    max_minutes: 25,
    jd_text:
      'Operate multi-region API clusters, troubleshoot tail latency, harden secrets handling, and automate rollout safety checks.',
  },
] as const;

export function TemplatesPage() {
  useDocumentHead({
    title: 'Templates & Question Bank — RoundOne AI Workspace',
    description:
      'Browse calibrated role blueprints, question banks, custom prompts, and sandbox coding challenges.',
  });

  const navigate = useNavigate();
  const [tab, setTab] = useState<'roles' | 'bank' | 'coding' | 'custom'>('roles');
  const [catalog, setCatalog] = useState<CatalogQuestion[]>([]);
  const [customQs, setCustomQs] = useState<CatalogQuestion[]>([]);
  const [codingProblems, setCodingProblems] = useState<LeetCodeSummary[]>([]);
  const [search, setSearch] = useState('');
  const [cloningTitle, setCloningTitle] = useState('');

  // Custom question form
  const [newQ, setNewQ] = useState('');
  const [newSkill, setNewSkill] = useState('');
  const [newDiff, setNewDiff] = useState('Medium');
  const [newAnswer, setNewAnswer] = useState('');
  const [savingQ, setSavingQ] = useState(false);

  const loadCustom = () => {
    apiFetch<{ questions: CatalogQuestion[] }>('/question-bank/custom')
      .then((res) => setCustomQs(res.questions || []))
      .catch(() => {});
  };

  useEffect(() => {
    apiFetch<{ questions: CatalogQuestion[] }>('/question-bank/catalog', { skipAuth: true })
      .then((res) => setCatalog(res.questions || []))
      .catch(() => {});
    apiFetch<{ problems?: LeetCodeSummary[]; items?: LeetCodeSummary[] }>(
      '/api/leetcode/problems?limit=40',
      { skipAuth: true },
    )
      .then((res) => setCodingProblems(res.problems || res.items || []))
      .catch(() => {});
    loadCustom();
  }, []);

  const cloneBlueprint = async (bp: (typeof ROLE_BLUEPRINTS)[number]) => {
    setCloningTitle(bp.title);
    try {
      const created = await apiFetch<{ job?: { id: string }; id?: string }>('/jobs', {
        method: 'POST',
        body: JSON.stringify(bp),
      });
      const id = created.job?.id || created.id;
      if (id) navigate(`/app/interviews/${id}`);
    } finally {
      setCloningTitle('');
    }
  };

  const handleAddCustom = async (e: FormEvent) => {
    e.preventDefault();
    setSavingQ(true);
    try {
      await apiFetch('/question-bank/custom', {
        method: 'POST',
        body: JSON.stringify({
          question: newQ,
          skill: newSkill,
          difficulty: newDiff,
          expected_answer: newAnswer,
        }),
      });
      setNewQ('');
      setNewSkill('');
      setNewAnswer('');
      loadCustom();
    } finally {
      setSavingQ(false);
    }
  };

  const handleDeleteCustom = async (id: string) => {
    await apiFetch(`/question-bank/custom/${encodeURIComponent(id)}`, { method: 'DELETE' });
    setCustomQs((prev) => prev.filter((q) => q.id !== id));
  };

  const qLower = search.trim().toLowerCase();

  return (
    <RecruiterShell
      title="Templates & Question Bank"
      subtitle="120+ role & domain prompts, organization custom banks, and algorithmic tasks."
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'roles', label: 'Role Blueprints' },
              { id: 'bank', label: `Catalog (${catalog.length})` },
              { id: 'coding', label: `Coding Tasks (${codingProblems.length})` },
              { id: 'custom', label: `Org Custom (${customQs.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="rounded-[8px] border px-3 py-1.5 font-mono text-[12px]"
              style={{
                backgroundColor: tab === t.id ? 'var(--accent-tint)' : 'var(--surface)',
                borderColor: tab === t.id ? 'var(--accent)' : 'var(--border)',
                color: tab === t.id ? 'var(--text)' : 'var(--muted)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(tab === 'bank' || tab === 'coding') && (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter bank..."
              className="h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pr-3 pl-9 text-[13px]"
            />
          </div>
        )}
      </div>

      {tab === 'roles' && (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {ROLE_BLUEPRINTS.map((bp) => (
            <article
              key={bp.title}
              className="flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <div>
                <span className="font-mono text-[11px] uppercase text-[var(--accent)]">
                  {bp.level} · {bp.max_minutes} mins
                </span>
                <h2 className="mt-2 font-sans text-[18px] font-semibold text-[var(--text)]">
                  {bp.title}
                </h2>
                <p className="mt-2 text-[14px] leading-[1.6] text-[var(--muted)]">{bp.jd_text}</p>
                <p className="mt-3 font-mono text-[11px] text-[var(--text)]">{bp.skills}</p>
              </div>
              <button
                type="button"
                disabled={cloningTitle === bp.title}
                onClick={() => cloneBlueprint(bp)}
                className="mt-6 r1-btn-primary w-full text-[13px]"
              >
                <Plus className="h-4 w-4" />
                {cloningTitle === bp.title ? 'Cloning...' : 'Use blueprint'}
              </button>
            </article>
          ))}
        </div>
      )}

      {tab === 'bank' && (
        <div className="mt-6 divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
          {catalog
            .filter(
              (item) =>
                !qLower ||
                item.question.toLowerCase().includes(qLower) ||
                (item.skill || '').toLowerCase().includes(qLower) ||
                (item.domain || '').toLowerCase().includes(qLower),
            )
            .slice(0, 60)
            .map((item) => (
              <div key={item.id} className="p-4 sm:px-5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase text-[var(--muted)]">
                  <span style={{ color: 'var(--accent)' }}>{item.domain || item.category}</span>
                  {item.skill && <span>· {item.skill}</span>}
                  {item.difficulty && <span>· {item.difficulty}</span>}
                </div>
                <p className="mt-1.5 text-[15px] font-semibold text-[var(--text)]">
                  {item.question}
                </p>
              </div>
            ))}
        </div>
      )}

      {tab === 'coding' && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {codingProblems
            .filter(
              (p) =>
                !qLower ||
                p.title.toLowerCase().includes(qLower) ||
                (p.difficulty || '').toLowerCase().includes(qLower),
            )
            .map((p) => (
              <div
                key={p.id}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                    <Code2 className="h-3.5 w-3.5" /> #{p.frontend_id || p.id}
                  </span>
                  <span>{p.difficulty}</span>
                </div>
                <h3 className="mt-2 text-[16px] font-semibold text-[var(--text)]">{p.title}</h3>
                {p.description && (
                  <p className="mt-1.5 line-clamp-2 text-[13px] text-[var(--muted)]">
                    {p.description}
                  </p>
                )}
              </div>
            ))}
        </div>
      )}

      {tab === 'custom' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddCustom}
            className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 lg:col-span-5"
          >
            <h2 className="font-sans text-[16px] font-semibold text-[var(--text)]">
              Add Custom Rubric Prompt
            </h2>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Question Prompt
              </label>
              <textarea
                rows={3}
                required
                value={newQ}
                onChange={(e) => setNewQ(e.target.value)}
                placeholder="Explain idempotency keys in webhook handlers..."
                className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Skill
                </label>
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="API Design"
                  className="mt-1 h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Difficulty
                </label>
                <select
                  value={newDiff}
                  onChange={(e) => setNewDiff(e.target.value)}
                  className="mt-1 h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Expected Key Signal
              </label>
              <textarea
                rows={2}
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="Unique key header + atomic upsert..."
                className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[13px]"
              />
            </div>
            <button type="submit" disabled={savingQ} className="r1-btn-primary w-full text-[13px]">
              {savingQ ? 'Saving...' : 'Save to org bank'}
            </button>
          </form>

          <div className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
            {customQs.length === 0 ? (
              <div className="p-6 text-[14px] text-[var(--muted)]">
                No custom organization prompts saved yet.
              </div>
            ) : (
              customQs.map((q) => (
                <div key={q.id} className="flex items-start justify-between gap-4 p-5">
                  <div>
                    <span className="font-mono text-[11px] uppercase text-[var(--accent)]">
                      {q.skill || 'Custom'} · {q.difficulty}
                    </span>
                    <p className="mt-1 text-[15px] font-semibold text-[var(--text)]">
                      {q.question}
                    </p>
                    {q.expected_answer && (
                      <p className="mt-1 text-[13px] text-[var(--muted)]">
                        Signal: {q.expected_answer}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustom(q.id)}
                    aria-label="Delete custom prompt"
                    className="rounded-[6px] p-1.5 text-[var(--muted)] hover:text-[var(--status-red-text)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </RecruiterShell>
  );
}
