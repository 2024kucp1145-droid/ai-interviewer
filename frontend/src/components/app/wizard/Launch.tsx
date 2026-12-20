import { Eye } from 'lucide-react';
import type { RoleWizardModel } from './useRoleWizard';
export function Launch({ model }: { model: RoleWizardModel }) {
  const {
    maxQuestions,
    setMaxQuestions,
    maxMinutes,
    showTimer,
    title,
    category,
    purpose,
    experienceRequired,
    skills,
    dsaEnabled,
    selectedProblemIds,
    dsaMode,
    dsaTimeLimit,
    runPreview,
    loadingPreview,
    previewQs,
  } = model;
  return (
    <>
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
              Total Interview Questions
            </label>
            <input
              type="number"
              min={2}
              max={25}
              value={maxQuestions}
              onChange={(e) => setMaxQuestions(Number(e.target.value) || 6)}
              className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[14px]"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
              Duration
            </label>
            <div className="mt-1 flex h-[40px] items-center rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px]">
              {maxMinutes} mins · {showTimer ? 'Timed' : 'Untimed'}
            </div>
          </div>
        </div>

        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-[13px]">
          <p className="font-mono text-[11px] uppercase text-[var(--accent)]">Summary</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <span className="text-[var(--muted)]">Role:</span> <strong>{title || '—'}</strong>
            </div>
            <div>
              <span className="text-[var(--muted)]">Category:</span> <strong>{category}</strong>
            </div>
            <div>
              <span className="text-[var(--muted)]">Purpose:</span> <strong>{purpose}</strong>
            </div>
            <div>
              <span className="text-[var(--muted)]">Experience:</span>{' '}
              <strong>{experienceRequired}</strong>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[var(--muted)]">Skills:</span>{' '}
              {skills || 'Auto-detected from JD'}
            </div>
            <div className="sm:col-span-2">
              <span className="text-[var(--muted)]">Coding tasks:</span>{' '}
              {dsaEnabled && selectedProblemIds.length > 0
                ? `${selectedProblemIds.join(', ')} (${dsaMode}, ${dsaTimeLimit}ms)`
                : 'Voice-only screening'}
            </div>
          </div>
        </div>

        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase text-[var(--muted)]">
              AI Planned Questions Preview
            </span>
            <button
              type="button"
              onClick={runPreview}
              disabled={loadingPreview}
              className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px]"
            >
              <Eye className="h-3 w-3" />
              {loadingPreview ? 'Generating...' : 'Refresh Preview'}
            </button>
          </div>
          <div className="mt-2.5 space-y-2 text-[13px]">
            {previewQs.slice(0, 4).map((q, i) => (
              <div
                key={i}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
              >
                <span className="font-mono text-[10px] text-[var(--accent)]">
                  Q{i + 1} · {q.skill || q.type || 'Core'}:
                </span>{' '}
                {q.question || q.text}
              </div>
            ))}
            {previewQs.length === 0 && !loadingPreview && (
              <p className="text-[12px] text-[var(--muted)]">
                Click Refresh Preview to inspect planned questions for this role.
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
