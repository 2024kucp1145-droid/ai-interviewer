import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Copy, Eye, Plus, RefreshCw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { RoleWizardModal } from '@/components/app/interviews/RoleWizardModal';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import { apiFetch } from '@/lib/api';
import type { EnrichedInterviewRow, JobRecord } from '@/types/app';

type PipelineRow = EnrichedInterviewRow & { inviteToken?: string };

const GROUPS = [
  { key: 'selected', label: 'Selected', tone: 'green' },
  { key: 'borderline', label: 'Borderline', tone: 'amber' },
  { key: 'rejected', label: 'Unselected', tone: 'red' },
  { key: 'pending', label: 'Pending', tone: '' },
] as const;

const finished = (row: EnrichedInterviewRow) =>
  ['completed', 'report_ready', 'disqualified'].includes(row.state);
const scoreText = (row: EnrichedInterviewRow) => (row.score == null ? '—' : `${row.score}/100`);
const roomUrl = (token: string) =>
  new URL(`/interview/${encodeURIComponent(token)}`, window.location.origin).href;

interface PipelineProps {
  jobs: JobRecord[];
  onAssessmentSaved: (job: JobRecord) => void;
  onInspect: (interviewId: string) => Promise<void>;
}

export function CandidatePipeline({ jobs, onAssessmentSaved, onInspect }: PipelineProps) {
  const [params, setParams] = useSearchParams();
  const sourceId =
    jobs.find((job) => job.id === params.get('round1'))?.id ||
    jobs.find((job) => (job.completed_candidates ?? 0) > 0)?.id ||
    jobs[0]?.id ||
    '';
  const targetId =
    jobs.find((job) => job.id === params.get('round2') && job.id !== sourceId)?.id || '';
  const [snapshot, setSnapshot] = useState<{
    sourceId: string;
    targetId: string;
    first: PipelineRow[];
    second: PipelineRow[];
  } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');

  const current =
    snapshot?.sourceId === sourceId && snapshot.targetId === targetId ? snapshot : null;
  useEffect(() => {
    if (!sourceId) return;
    let active = true;
    let inFlight = false;
    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const getRows = (id: string) =>
          apiFetch<PipelineRow[]>(`/jobs/${encodeURIComponent(id)}/pipeline`);
        const [first, second] = await Promise.all([
          getRows(sourceId),
          targetId ? getRows(targetId) : [],
        ]);
        if (!Array.isArray(first) || !Array.isArray(second))
          throw new Error('Invalid candidate list');
        if (active) {
          setSnapshot({ sourceId, targetId, first, second });
          setLoadError('');
        }
      } catch {
        if (active) setLoadError('Could not load the candidate pipeline. Use Refresh to retry.');
      } finally {
        inFlight = false;
      }
    };

    void load();
    const interval = targetId
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible') void load();
        }, 20000)
      : undefined;
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [sourceId, targetId, revision]);

  const changeRounds = (nextSource: string, nextTarget: string) => {
    const next = new URLSearchParams(params);
    next.set('round1', nextSource);
    if (nextTarget) next.set('round2', nextTarget);
    else next.delete('round2');
    setParams(next, { replace: true });
    if (sourceId !== nextSource || targetId) setSelected([]);
    setLoadError('');
    setError('');
    setNotice('');
  };

  const matches = useMemo(() => {
    const result = new Map<string, PipelineRow>();
    for (const row of current?.second ?? []) {
      if (row.inviteToken && !result.has(row.candidate_id)) result.set(row.candidate_id, row);
    }
    return result;
  }, [current]);
  const groups = GROUPS.map((group) => ({
    ...group,
    rows: (current?.first ?? [])
      .filter((row) => row.category === group.key)
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
  }));
  const eligible = (row: EnrichedInterviewRow) =>
    row.category === 'selected' && finished(row) && !matches.has(row.candidate_id);
  const selectedRows = groups
    .flatMap((group) => group.rows)
    .filter((row) => eligible(row) && selected.includes(row.interview_id));
  const toggleGroup = (ids: string[]) =>
    setSelected((previous) =>
      ids.every((id) => previous.includes(id))
        ? previous.filter((id) => !ids.includes(id))
        : [...new Set([...previous, ...ids])],
    );

  const addToRoundTwo = async () => {
    if (!targetId || !selectedRows.length || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    let created = 0;
    let failed = 0;
    try {
      for (let index = 0; index < selectedRows.length; index += 20) {
        const { results } = await apiFetch<{
          results: Array<{
            sourceInterviewId: string;
            status: 'created' | 'existing' | 'failed';
          }>;
        }>(`/jobs/${encodeURIComponent(targetId)}/round-two`, {
          method: 'POST',
          body: JSON.stringify({
            sourceJobId: sourceId,
            interviewIds: selectedRows.slice(index, index + 20).map((row) => row.interview_id),
          }),
        });
        created += results.filter((result) => result.status === 'created').length;
        failed += results.filter((result) => result.status === 'failed').length;
        const handled = results
          .filter((result) => result.status !== 'failed')
          .map((result) => result.sourceInterviewId);
        setSelected((previous) => previous.filter((id) => !handled.includes(id)));
      }
      if (created) {
        setNotice(
          `${created} Round 2 ${created === 1 ? 'interview' : 'interviews'} created. Copy the links to invite candidates.`,
        );
      }
      if (failed)
        setError(`${failed} interviews could not be saved. Retry the remaining selection.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create Round 2 interviews. Please retry.',
      );
    } finally {
      setBusy(false);
      setRevision((value) => value + 1);
    }
  };

  const copy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(message);
    } catch {
      setError(
        'Clipboard access is unavailable. Open the interview link to copy it from the address bar.',
      );
    }
  };

  const inviteRows = groups
    .flatMap((group) => group.rows)
    .flatMap((row) => {
      const next = matches.get(row.candidate_id);
      return row.category === 'selected' && next?.inviteToken && !finished(next)
        ? [{ name: row.candidate_name, id: next.inviteToken }]
        : [];
    });

  if (!jobs.length) {
    return (
      <div className="r1-card mt-6 p-7">
        <h2 className="text-2xl">Invite your first candidate</h2>
        <p className="mt-2 mb-5 text-[var(--muted)]">
          Set up an interview to track invitations, answers and hiring decisions here.
        </p>
        <Link className="r1-btn-primary" to="/app/templates">
          Choose a template <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-4">
      <MagicBentoPanel radius={12} bodyClassName="p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_auto]">
          <label className="grid min-w-0 gap-1.5 text-[12px] font-semibold">
            Round 1
            <select
              value={sourceId}
              disabled={busy}
              onChange={(event) => changeRounds(event.target.value, '')}
              className="h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-normal"
            >
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-[12px] font-semibold">
            Round 2
            <select
              value={targetId}
              disabled={busy}
              onChange={(event) => changeRounds(sourceId, event.target.value)}
              className="h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-normal"
            >
              <option value="">Choose follow-up assessment</option>
              {jobs
                .filter((job) => job.id !== sourceId)
                .map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-1">
            <button
              type="button"
              className="r1-btn-secondary h-[38px] px-3 text-[12px]"
              disabled={busy}
              onClick={() => setWizardOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" /> New assessment
            </button>
            <button
              type="button"
              className="r1-btn-secondary h-[38px] px-3"
              aria-label="Refresh pipeline results"
              disabled={busy}
              onClick={() => setRevision((value) => value + 1)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
          <button
            type="button"
            disabled={!targetId || !selectedRows.length || busy || Boolean(loadError)}
            className="r1-btn-primary h-[36px] px-3 text-[12px] disabled:opacity-50"
            onClick={() => void addToRoundTwo()}
          >
            {busy ? 'Creating interviews…' : `Add to Round 2 (${selectedRows.length})`}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          {!!inviteRows.length && (
            <button
              type="button"
              className="r1-btn-secondary h-[36px] px-3 text-[12px]"
              onClick={() =>
                void copy(
                  inviteRows.map((row) => `${row.name}\t${roomUrl(row.id)}`).join('\n'),
                  'Round 2 invite links copied.',
                )
              }
            >
              <Copy className="h-3.5 w-3.5" /> Copy invite links
            </button>
          )}
          {!targetId && (
            <span className="text-[12px] text-[var(--muted)]">
              Choose or create a Round 2 assessment, then select candidates below.
            </span>
          )}
          <span role="status" className="text-[12px] text-[var(--muted)]">
            {notice}
          </span>
        </div>
        {(error || loadError) && (
          <p role="alert" className="mt-2 text-[12px] text-[var(--status-red-text)]">
            {error || loadError}
          </p>
        )}
      </MagicBentoPanel>

      {!current && !loadError && (
        <p role="status" className="text-[13px] text-[var(--muted)]">
          Loading candidates…
        </p>
      )}
      {current && !current.first.length && !loadError && (
        <div className="r1-card p-6">
          <h2 className="text-xl font-semibold">No candidates in this round yet</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Invite candidates to the first interview before setting up the next round.
          </p>
          <Link
            className="r1-btn-secondary mt-4"
            to={`/app/interviews/${encodeURIComponent(sourceId)}`}
          >
            Open interview
          </Link>
        </div>
      )}
      {current &&
        current.first.length > 0 &&
        groups.map((group) => {
          const ids = group.rows.filter(eligible).map((row) => row.interview_id);
          const checked = ids.length > 0 && ids.every((id) => selected.includes(id));
          const mixed = !checked && ids.some((id) => selected.includes(id));
          return (
            <MagicBentoPanel
              key={group.key}
              as="section"
              radius={12}
              accentLeftColor={group.tone ? `var(--status-${group.tone}-text)` : undefined}
              bodyClassName="p-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <h2 className="text-[14px] font-semibold">
                  {group.label}{' '}
                  <span className="ml-1 font-mono text-[12px] text-[var(--muted)]">
                    {group.rows.length}
                  </span>
                </h2>
                {!!ids.length && (
                  <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--muted)]">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={busy}
                      aria-label={`Select all ${group.label.toLowerCase()} candidates`}
                      ref={(input) => {
                        if (input) input.indeterminate = mixed;
                      }}
                      onChange={() => toggleGroup(ids)}
                      className="accent-[var(--accent)]"
                    />
                    Select all
                  </label>
                )}
              </div>
              {group.rows.length === 0 ? (
                <p className="border-t border-[var(--border)] px-4 py-3 text-[12px] text-[var(--muted)]">
                  No candidates in this group.
                </p>
              ) : (
                <div className="border-t border-[var(--border)]">
                  <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] border-b border-[var(--border)] bg-[var(--bg)] font-mono text-[10px] uppercase text-[var(--muted)]">
                    <div className="px-4 py-2">Candidate · Round 1</div>
                    <div className="border-l border-[var(--border)] px-3 py-2">Round 2 result</div>
                  </div>
                  <ul className="divide-y divide-[var(--border)]">
                    {group.rows.map((row) => {
                      const next = matches.get(row.candidate_id);
                      const nextGroup = GROUPS.find((item) => item.key === next?.category);
                      return (
                        <li
                          key={row.interview_id}
                          className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
                        >
                          <div className="flex min-w-0 items-start gap-2.5 px-4 py-3">
                            {eligible(row) && (
                              <input
                                type="checkbox"
                                aria-label={`Select ${row.candidate_name}`}
                                checked={selected.includes(row.interview_id)}
                                disabled={busy}
                                onChange={() => toggleGroup([row.interview_id])}
                                className="mt-1 accent-[var(--accent)]"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="break-words text-[13px] font-semibold">
                                {row.candidate_name}
                              </p>
                              <p className="break-all text-[11px] text-[var(--muted)]">
                                {row.candidate_email}
                              </p>
                              <p className="mt-1.5 font-mono text-[11px] text-[var(--muted)]">
                                {scoreText(row)}
                              </p>
                            </div>
                          </div>
                          <div className="min-w-0 border-l border-[var(--border)] px-3 py-3">
                            {next ? (
                              <>
                                <p
                                  className="text-[12px] font-semibold"
                                  style={{
                                    color:
                                      finished(next) && nextGroup?.tone
                                        ? `var(--status-${nextGroup.tone}-text)`
                                        : undefined,
                                  }}
                                >
                                  {finished(next)
                                    ? next.category === 'pending'
                                      ? 'Needs review'
                                      : nextGroup?.label
                                    : next.state === 'in_progress'
                                      ? 'In progress'
                                      : 'Ready to invite'}
                                  {next.score != null && (
                                    <>
                                      {' '}
                                      · <span className="font-mono">{scoreText(next)}</span>
                                    </>
                                  )}
                                </p>
                                {finished(next) ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void onInspect(next.interview_id).catch(() =>
                                        setError('Could not load the Round 2 report.'),
                                      )
                                    }
                                    className="mt-1.5 inline-flex items-center gap-1 text-[12px] text-[var(--accent)] hover:underline"
                                  >
                                    <Eye className="h-3.5 w-3.5" /> View report
                                  </button>
                                ) : (
                                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[var(--accent)]">
                                    <button
                                      type="button"
                                      className="hover:underline"
                                      aria-label={`Copy Round 2 invite for ${row.candidate_name}`}
                                      onClick={() =>
                                        void copy(
                                          roomUrl(next.inviteToken!),
                                          'Round 2 invite link copied.',
                                        )
                                      }
                                    >
                                      Copy link
                                    </button>
                                    <a
                                      className="hover:underline"
                                      href={roomUrl(next.inviteToken!)}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      Open interview
                                    </a>
                                  </div>
                                )}
                              </>
                            ) : (
                              <p className="text-[12px] text-[var(--muted)]">
                                {targetId ? 'Not added to Round 2' : 'Choose a Round 2 assessment'}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </MagicBentoPanel>
          );
        })}
      <RoleWizardModal
        showCreatedSummary={false}
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSaved={(job) => {
          onAssessmentSaved(job);
          changeRounds(sourceId, job.id);
          setWizardOpen(false);
        }}
      />
    </div>
  );
}
