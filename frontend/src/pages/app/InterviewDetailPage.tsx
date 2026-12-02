import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Copy, Send, Users } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';
import type { EnrichedInterviewRow, JobRecord, LeetCodeSummary } from '@/types/app';

export function InterviewDetailPage() {
  const { id = '' } = useParams<{ id: string }>();

  const [job, setJob] = useState<JobRecord | null>(null);
  const [interviews, setInterviews] = useState<EnrichedInterviewRow[]>([]);
  const [problems, setProblems] = useState<LeetCodeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Editable fields
  const [title, setTitle] = useState('');
  const [skills, setSkills] = useState('');
  const [jdText, setJdText] = useState('');
  const [customQuestions, setCustomQuestions] = useState('');
  const [maxMinutes, setMaxMinutes] = useState(20);
  const [maxQuestions, setMaxQuestions] = useState(6);
  const [leetcodeProblem, setLeetcodeProblem] = useState('');
  const [selectedCutoff, setSelectedCutoff] = useState(70);
  const [borderlineCutoff, setBorderlineCutoff] = useState(50);
  const [saving, setSaving] = useState(false);

  // Single candidate invite
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candPhone, setCandPhone] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [generatedLink, setGeneratedLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Batch dispatch
  const [batchLines, setBatchLines] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  useDocumentHead({
    title: job ? `${job.title} — Configure Screen` : 'Configure Role Screen — RoundOne AI',
    description: 'Edit rubric weights, attach coding questions, and dispatch candidate interview invites.',
  });

  const refreshData = () => {
    setLoading(true);
    Promise.all([
      apiFetch<JobRecord>(`/jobs/${encodeURIComponent(id)}`),
      apiFetch<EnrichedInterviewRow[]>(`/jobs/${encodeURIComponent(id)}/interviews`),
    ])
      .then(([j, ivs]) => {
        setJob(j);
        setTitle(j.title);
        setSkills(j.skills || '');
        setJdText(j.jd_text || '');
        setCustomQuestions(j.custom_questions || '');
        setMaxMinutes(j.max_minutes || 20);
        setMaxQuestions(j.max_questions || 6);
        setLeetcodeProblem(j.leetcode_problem || '');
        setSelectedCutoff(j.selected_threshold ?? 70);
        setBorderlineCutoff(j.borderline_threshold ?? 50);
        setInterviews(Array.isArray(ivs) ? ivs : []);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load interview.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    refreshData();
    apiFetch<{ problems?: LeetCodeSummary[]; items?: LeetCodeSummary[] }>(
      '/api/leetcode/problems?limit=40',
      { skipAuth: true },
    )
      .then((res) => setProblems(res.problems || res.items || []))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await apiFetch(`/jobs/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          title,
          skills,
          jd_text: jdText,
          custom_questions: customQuestions,
          max_minutes: maxMinutes,
          max_questions: maxQuestions,
          leetcode_problem: leetcodeProblem,
          terminal_required: leetcodeProblem ? 1 : 0,
        }),
      });
      await apiFetch(`/jobs/${encodeURIComponent(id)}/results-settings`, {
        method: 'PUT',
        body: JSON.stringify({
          selected_threshold: selectedCutoff,
          borderline_threshold: borderlineCutoff,
        }),
      });
      setMessage('Role rubric & cutoff configuration saved cleanly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleInviteCandidate = async (e: FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setError('');
    setMessage('');
    try {
      const res = await apiFetch<{ token: string; inviteUrl: string; emailSent?: boolean }>(
        `/jobs/${encodeURIComponent(id)}/interviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: candName.trim(),
            email: candEmail.trim(),
            phone: candPhone.trim() || undefined,
            send_notification: sendEmail,
          }),
        },
      );
      const spaLink = `${window.location.origin}/interview/${encodeURIComponent(res.token)}`;
      setGeneratedLink(spaLink);
      setCandName('');
      setCandEmail('');
      setCandPhone('');
      setMessage(
        res.emailSent
          ? 'Invite generated and email dispatched cleanly.'
          : 'Interview invite link created and ready to share.',
      );
      refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to invite candidate.');
    } finally {
      setInviting(false);
    }
  };

  const handleBatchDispatch = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = batchLines
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [partA, partB] = line.split(',').map((s) => s.trim());
        if (partB && partB.includes('@')) return { name: partA, email: partB };
        return { email: partA };
      });
    if (parsed.length === 0) return;

    setBatchBusy(true);
    setError('');
    setMessage('');
    try {
      await apiFetch(`/jobs/${encodeURIComponent(id)}/dispatch-batch`, {
        method: 'POST',
        body: JSON.stringify({ candidates: parsed, channel: 'email' }),
      });
      setBatchLines('');
      setMessage(`Batch dispatch processed for ${parsed.length} candidate(s).`);
      refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch dispatch failed.');
    } finally {
      setBatchBusy(false);
    }
  };

  return (
    <RecruiterShell
      title={job?.title || 'Configure Interview'}
      subtitle="Rubric weights, coding benchmark attachment, and direct candidate invite links."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link to="/app/interviews" className="r1-btn-secondary text-[13px] no-underline">
            <ArrowLeft className="h-4 w-4" />
            All interviews
          </Link>
          <Link
            to={`/app/interviews/${id}/results`}
            className="r1-btn-primary text-[13px] no-underline"
          >
            Merit Ranking ({interviews.length}) <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      }
    >
      {error && (
        <div
          className="mb-5 rounded-[8px] border px-4 py-3 text-[14px]"
          style={{
            borderColor: 'var(--status-red-text)',
            backgroundColor: 'var(--status-red-bg)',
            color: 'var(--status-red-text)',
          }}
        >
          {error}
        </div>
      )}
      {message && (
        <div
          className="mb-5 rounded-[8px] border px-4 py-3 text-[14px]"
          style={{
            borderColor: 'var(--status-green-text)',
            backgroundColor: 'var(--status-green-bg)',
            color: 'var(--status-green-text)',
          }}
        >
          {message}
        </div>
      )}

      {loading ? (
        <p className="font-mono text-[13px] text-[var(--muted)]">Loading role configuration...</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 7: Rubric & Threshold Configuration */}
          <form
            onSubmit={handleSaveConfig}
            className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 xl:col-span-7"
          >
            <h2 className="font-sans text-[17px] font-semibold text-[var(--text)]">
              Role Blueprint &amp; Cutoffs
            </h2>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Role Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Target Skills
              </label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Job Description
              </label>
              <textarea
                rows={4}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Custom Rubric Questions
              </label>
              <textarea
                rows={3}
                value={customQuestions}
                onChange={(e) => setCustomQuestions(e.target.value)}
                placeholder="One prompt per line..."
                className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Max Minutes
                </label>
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={maxMinutes}
                  onChange={(e) => setMaxMinutes(Number(e.target.value))}
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Question Count
                </label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={maxQuestions}
                  onChange={(e) => setMaxQuestions(Number(e.target.value))}
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Coding Sandbox Problem
              </label>
              <select
                value={leetcodeProblem}
                onChange={(e) => setLeetcodeProblem(e.target.value)}
                className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              >
                <option value="">Voice-only screening</option>
                {problems.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.frontend_id || p.id} · {p.title} ({p.difficulty})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Selected Cutoff (%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={99}
                  value={selectedCutoff}
                  onChange={(e) => setSelectedCutoff(Number(e.target.value))}
                  className="mt-1 h-[38px] w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-[14px]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Borderline Cutoff (%)
                </label>
                <input
                  type="number"
                  min={5}
                  max={95}
                  value={borderlineCutoff}
                  onChange={(e) => setBorderlineCutoff(Number(e.target.value))}
                  className="mt-1 h-[38px] w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-[14px]"
                />
              </div>
            </div>

            <button type="submit" disabled={saving} className="r1-btn-primary">
              {saving ? 'Saving...' : 'Save rubric configuration'}
            </button>
          </form>

          {/* Right 5: Invite & Batch Dispatch */}
          <div className="space-y-6 xl:col-span-5">
            <form
              onSubmit={handleInviteCandidate}
              className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <h2 className="font-sans text-[17px] font-semibold text-[var(--text)]">
                Invite Candidate
              </h2>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Candidate Name
                </label>
                <input
                  type="text"
                  value={candName}
                  onChange={(e) => setCandName(e.target.value)}
                  placeholder="Rohan Mehta"
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  Candidate Email
                </label>
                <input
                  type="email"
                  required
                  value={candEmail}
                  onChange={(e) => setCandEmail(e.target.value)}
                  placeholder="rohan@example.com"
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                  WhatsApp / Phone (optional)
                </label>
                <input
                  type="tel"
                  value={candPhone}
                  onChange={(e) => setCandPhone(e.target.value)}
                  placeholder="+91..."
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                />
              </div>

              <label className="flex items-center gap-2 text-[13px] text-[var(--muted)]">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                />
                Email candidate invitation link automatically
              </label>

              <button type="submit" disabled={inviting} className="r1-btn-primary w-full">
                <Send className="h-4 w-4" />
                {inviting ? 'Generating invite...' : 'Generate interview link'}
              </button>

              {generatedLink && (
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3">
                  <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
                    Candidate Interview URL
                  </p>
                  <p className="mt-1 truncate font-mono text-[12px] text-[var(--text)]">
                    {generatedLink}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(generatedLink);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px]"
                    >
                      {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedLink ? 'Copied' : 'Copy link'}
                    </button>
                    <a
                      href={generatedLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--text)] no-underline"
                    >
                      Open portal
                    </a>
                  </div>
                </div>
              )}
            </form>

            <form
              onSubmit={handleBatchDispatch}
              className="space-y-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="font-sans text-[16px] font-semibold text-[var(--text)]">
                  Batch Invite Dispatch
                </h2>
              </div>
              <textarea
                rows={3}
                value={batchLines}
                onChange={(e) => setBatchLines(e.target.value)}
                placeholder={'Alex Kim, alex@domain.com\njordan@domain.com'}
                className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[12px]"
              />
              <button type="submit" disabled={batchBusy} className="r1-btn-secondary w-full text-[13px]">
                {batchBusy ? 'Dispatching...' : 'Send batch invitations'}
              </button>
            </form>
          </div>
        </div>
      )}
    </RecruiterShell>
  );
}
