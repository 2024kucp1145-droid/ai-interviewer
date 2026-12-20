import { PURPOSE_OPTIONS } from '@/data/roleCatalog';
import { DURATION_PRESETS } from './options';
import type { RoleWizardModel } from './useRoleWizard';
export function Purpose({ model }: { model: RoleWizardModel }) {
  const {
    purpose,
    setPurpose,
    maxMinutes,
    setMaxMinutes,
    showTimer,
    setShowTimer,
    autoSubmitTimer,
    setAutoSubmitTimer,
  } = model;
  return (
    <>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
            What are you hiring for?
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {PURPOSE_OPTIONS.map((opt) => {
              const selected = purpose === opt.key;
              return (
                <button
                  key={opt.key}
                  aria-pressed={selected}
                  type="button"
                  onClick={() => setPurpose(opt.key)}
                  className="rounded-[10px] border p-3.5 text-left transition-colors"
                  style={{
                    backgroundColor: selected ? 'var(--accent-tint)' : 'var(--bg)',
                    borderColor: selected ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <strong className="block text-[14px] text-[var(--text)]">{opt.label}</strong>
                  <span className="mt-1 block text-[12px] text-[var(--muted)]">{opt.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
            Interview length ({maxMinutes} min)
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                aria-pressed={maxMinutes === mins}
                type="button"
                onClick={() => setMaxMinutes(mins)}
                className="rounded-[8px] border px-3 py-1.5 font-mono text-[12px]"
                style={{
                  backgroundColor: maxMinutes === mins ? 'var(--accent)' : 'var(--bg)',
                  borderColor: maxMinutes === mins ? 'var(--accent)' : 'var(--border)',
                  color: maxMinutes === mins ? 'var(--button-ink)' : 'var(--text)',
                }}
              >
                {mins} min
              </button>
            ))}
            <input
              type="number"
              min={10}
              max={60}
              step={10}
              value={maxMinutes}
              onChange={(e) =>
                setMaxMinutes(Math.max(10, Math.min(60, Number(e.target.value) || 20)))
              }
              aria-label="Custom minutes"
              className="h-[34px] w-20 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-[12px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-2">
          <label className="flex items-center gap-2.5 text-[13px]">
            <input
              type="checkbox"
              checked={showTimer}
              onChange={(e) => setShowTimer(e.target.checked)}
            />
            Show live countdown timer to candidate
          </label>
          <label className="flex items-center gap-2.5 text-[13px]">
            <input
              type="checkbox"
              checked={autoSubmitTimer}
              onChange={(e) => setAutoSubmitTimer(e.target.checked)}
            />
            Auto-submit &amp; evaluate when timer expires
          </label>
        </div>
      </div>
    </>
  );
}
