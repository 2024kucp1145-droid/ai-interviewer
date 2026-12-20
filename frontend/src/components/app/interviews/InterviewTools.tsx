import { Code2, FileText } from 'lucide-react';
import { COMPILER_LANGUAGE_OPTIONS } from '@/data/roleCatalog';

interface ToolProps {
  compiler: boolean;
  written: boolean;
  hasTasks: boolean;
  languages: string[];
  onCompiler: (enabled: boolean) => void;
  onWritten: (enabled: boolean) => void;
  onLanguages: (languages: string[]) => void;
}

export function InterviewTools({
  compiler,
  written,
  hasTasks,
  languages,
  onCompiler,
  onWritten,
  onLanguages,
}: ToolProps) {
  const tools = [
    {
      name: 'Compiler',
      icon: Code2,
      enabled: compiler,
      change: onCompiler,
      hint: 'Write and run code in the languages you select.',
    },
    {
      name: 'Written docs',
      icon: FileText,
      enabled: written,
      change: onWritten,
      hint: 'Use a larger writing area for detailed answers and case studies.',
    },
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--muted)]">
        Choose either tool, both, or leave both off for a standard interview.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {tools.map(({ name, icon: Icon, enabled, change, hint }) => (
          <label
            key={name}
            className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 transition-colors hover:border-[var(--accent)] has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--accent-tint)]"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Icon size={18} className="text-[var(--accent)]" />
              {name}
              <input
                type="checkbox"
                aria-label={name}
                checked={enabled}
                onChange={(e) => change(e.target.checked)}
                className="ml-auto h-4 w-4 accent-[var(--accent)]"
              />
            </span>
            <span className="mt-2 block text-[13px] leading-5 text-[var(--muted)]">{hint}</span>
          </label>
        ))}
      </div>
      {compiler && (
        <fieldset className="rounded-xl border border-[var(--border)] p-4">
          <legend className="px-1 text-sm font-semibold">Compiler languages</legend>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--muted)]" aria-live="polite">
              {languages.length} selected · Keep at least one language
            </span>
            <button
              type="button"
              className="text-[var(--accent)] hover:underline disabled:opacity-50"
              disabled={languages.length === COMPILER_LANGUAGE_OPTIONS.length}
              onClick={() => onLanguages(COMPILER_LANGUAGE_OPTIONS.map((lang) => lang.id))}
            >
              Select all
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {COMPILER_LANGUAGE_OPTIONS.map(({ id, label }) => {
              const active = languages.includes(id);
              return (
                <label
                  key={id}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-[13px] has-[:checked]:bg-[var(--accent-tint)]"
                >
                  <input
                    type="checkbox"
                    checked={active}
                    disabled={active && languages.length === 1}
                    className="accent-[var(--accent)]"
                    onChange={() =>
                      onLanguages(
                        active ? languages.filter((lang) => lang !== id) : [...languages, id],
                      )
                    }
                  />
                  {label}
                </label>
              );
            })}
          </div>
          {hasTasks && (
            <p className="mt-3 text-xs text-[var(--muted)]">
              Turning off the compiler also removes coding tasks from this interview.
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
