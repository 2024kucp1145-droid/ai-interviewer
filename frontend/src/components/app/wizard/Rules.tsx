import { STANDARD_ASSESSMENT_RULES } from '@/data/roleCatalog';
import type { RoleWizardModel } from './useRoleWizard';
export function Rules({ model }: { model: RoleWizardModel }) {
  const { selectedRuleKeys, setSelectedRuleKeys, customRules, setCustomRules } = model;
  return (
    <>
      <div className="space-y-4">
        <p className="text-[14px] text-[var(--muted)]">
          Select integrity and evaluation rules displayed to candidates before joining.
        </p>
        <div className="space-y-2.5">
          {STANDARD_ASSESSMENT_RULES.map((rule) => {
            const checked = selectedRuleKeys.includes(rule.key);
            return (
              <label
                key={rule.key}
                className="flex items-center gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-[14px]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedRuleKeys((prev) =>
                      checked ? prev.filter((k) => k !== rule.key) : [...prev, rule.key],
                    )
                  }
                />
                <span>{rule.text}</span>
              </label>
            );
          })}
        </div>
        <div>
          <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
            Additional Custom Instructions / Rules
          </label>
          <textarea
            rows={3}
            value={customRules}
            onChange={(e) => setCustomRules(e.target.value)}
            placeholder="e.g. No external monitors or dual laptops permitted."
            className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[13px]"
          />
        </div>
      </div>
    </>
  );
}
