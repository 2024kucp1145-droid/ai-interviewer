import { ROLE_CATEGORIES } from '@/data/roleCatalog';
import { RoleLibrary } from './RoleLibrary';
import { DraftButton } from './DraftButton';
import type { RoleWizardModel } from './useRoleWizard';
export function RoleSkills({ model }: { model: RoleWizardModel }) {
  const {
    fromTemplate,
    title,
    category,
    roleDraft,
    setRoleDraft,
    pickerCategory,
    applyCatalogRole,
    applyQuickPreset,
    setTitle,
    setPreviewQs,
    setCategory,
    skills,
    setSkills,
    open,
    step,
    jdText,
    setJdText,
  } = model;
  return (
    <>
      <div className="space-y-4">
        {fromTemplate && (
          <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-wide text-[var(--accent)]">
                Selected role
              </p>
              <p className="mt-1 break-words text-base font-semibold">{title}</p>
              <p className="text-[13px] text-[var(--muted)]">{category}</p>
            </div>
            <button
              type="button"
              className="r1-btn-secondary shrink-0"
              aria-expanded={Boolean(roleDraft)}
              onClick={() => {
                setRoleDraft(roleDraft ? null : { title, category });
              }}
            >
              {roleDraft ? 'Cancel' : 'Change'}
            </button>
          </div>
        )}

        {(!fromTemplate || roleDraft) && (
          <div className="space-y-3">
            <div className="grid items-start gap-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-3">
              <RoleLibrary
                category={pickerCategory}
                title={roleDraft?.title ?? title}
                onSelect={applyCatalogRole}
                onPreset={fromTemplate ? undefined : applyQuickPreset}
              />
              <span className="self-center text-center font-mono text-[11px] uppercase text-[var(--muted)] sm:mt-6">
                or
              </span>
              <label className="min-w-0 text-sm font-medium">
                Enter your own role title
                <input
                  type="text"
                  required={!roleDraft}
                  maxLength={160}
                  value={roleDraft?.title ?? title}
                  onChange={(e) => {
                    if (roleDraft) setRoleDraft({ ...roleDraft, title: e.target.value });
                    else {
                      setTitle(e.target.value);
                      setPreviewQs([]);
                    }
                  }}
                  placeholder="e.g. Robotics Engineer"
                  className="mt-1.5 block h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-normal"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex min-w-0 items-center gap-2 text-xs text-[var(--muted)]">
                Industry
                <select
                  value={pickerCategory}
                  onChange={(e) => {
                    if (roleDraft) setRoleDraft({ ...roleDraft, category: e.target.value });
                    else setCategory(e.target.value);
                  }}
                  className="h-9 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-[13px] text-[var(--text)]"
                >
                  {ROLE_CATEGORIES.map((grp) => (
                    <option key={grp.category}>{grp.category}</option>
                  ))}
                </select>
              </label>
              {roleDraft && (
                <button
                  type="button"
                  className="r1-btn-secondary"
                  disabled={!roleDraft.title.trim()}
                  onClick={() => applyCatalogRole(roleDraft.title.trim(), roleDraft.category)}
                >
                  Apply role
                </button>
              )}
            </div>
          </div>
        )}

        <div>
          <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
            Evaluated Skills (comma separated)
          </label>
          <input
            type="text"
            value={skills}
            onChange={(e) => {
              setSkills(e.target.value);
              setPreviewQs([]);
            }}
            placeholder="Node.js, PostgreSQL, Redis, System Design"
            className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
          />
          <DraftButton
            field="skills"
            title={title}
            value={skills}
            active={open && step === 3 && !roleDraft}
            onChange={(text) => {
              setSkills(text);
              setPreviewQs([]);
            }}
          />
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
            Job Description / Rubric Focus *
          </label>
          <textarea
            rows={3}
            required
            value={jdText}
            onChange={(e) => {
              setJdText(e.target.value);
              setPreviewQs([]);
            }}
            placeholder="Describe technical responsibilities and depth expected..."
            className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
          />
          <DraftButton
            field="description"
            title={title}
            value={jdText}
            active={open && step === 3 && !roleDraft}
            onChange={(text) => {
              setJdText(text);
              setPreviewQs([]);
            }}
          />
        </div>
      </div>
    </>
  );
}
