import { EXPERIENCE_OPTIONS, QUALIFICATION_TAGS } from '@/data/roleCatalog';
import type { RoleWizardModel } from './useRoleWizard';
export function Qualifications({ model }: { model: RoleWizardModel }) {
  const {
    setExperienceRequired,
    experienceRequired,
    qualifications,
    toggleQualTag,
    setQualifications,
  } = model;
  return (
    <>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-[11px] uppercase text-[var(--muted)]">Experience Tier</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EXPERIENCE_OPTIONS.map((exp) => (
              <button
                key={exp}
                type="button"
                onClick={() => setExperienceRequired(exp)}
                className="rounded-[10px] border px-3 py-3 font-mono text-[13px] font-semibold"
                style={{
                  backgroundColor: experienceRequired === exp ? 'var(--accent-tint)' : 'var(--bg)',
                  borderColor: experienceRequired === exp ? 'var(--accent)' : 'var(--border)',
                }}
              >
                {exp}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
            Preferred Qualifications (Click to toggle)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUALIFICATION_TAGS.map((tag) => {
              const active = qualifications.toLowerCase().includes(tag.toLowerCase());
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleQualTag(tag)}
                  className="rounded-full border px-3 py-1 font-mono text-[12px]"
                  style={{
                    backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <textarea
            rows={2}
            value={qualifications}
            onChange={(e) => setQualifications(e.target.value)}
            className="mt-3 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[13px]"
          />
        </div>
      </div>
    </>
  );
}
