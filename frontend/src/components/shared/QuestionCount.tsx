export function questionCount(n?: number | null, mode?: string) {
  return Math.min(n || 6, mode === 'prompt_studio' ? 30 : 6);
}
export function QuestionCount({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <label className="grid gap-1 text-sm text-[var(--muted)]">
      Questions
      <select
        className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--text)]"
        value={questionCount(value)}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {[1, 2, 3, 4, 5, 6]
          .filter((n) => n > 1 || value === 1)
          .map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
      </select>
    </label>
  );
}
