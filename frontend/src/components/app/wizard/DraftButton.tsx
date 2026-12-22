import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PenLine } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export function DraftButton({
  field,
  title,
  value,
  onChange,
  active,
}: {
  field: 'skills' | 'description';
  title: string;
  value: string;
  onChange: (text: string) => void;
  active: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState<{ before: string; after: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    setMessage('');
    setBusy(false);
    return () => request.current?.abort();
  }, [active, title, value]);
  useEffect(() => {
    setUndo(null);
  }, [title, active]);

  const write = async () => {
    if (!title.trim() || busy || !active) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setMessage('');
    try {
      const { draft } = await apiFetch<{ draft: string }>('/jobs/draft-field', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), field }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!draft?.trim()) throw new Error();
      setUndo({ before: value, after: draft });
      onChange(draft);
    } catch {
      if (!controller.signal.aborted)
        setMessage('Couldn’t write a draft. Try again or type your own.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <button
        type="button"
        disabled={!active || !title.trim() || busy}
        onClick={() => void write()}
        aria-label={
          field === 'skills'
            ? 'Write with AI for evaluated skills'
            : 'Write with AI for job description'
        }
        className="inline-flex items-center gap-1.5 py-1 font-medium text-[var(--accent)] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
      >
        <PenLine size={16} aria-hidden="true" /> {busy ? 'Writing…' : 'Write with AI'}
      </button>
      {undo && undo.after === value && !busy && (
        <button
          type="button"
          className="underline"
          onClick={() => {
            onChange(undo.before);
            setUndo(null);
          }}
        >
          Undo
        </button>
      )}
      <span role="status" className="text-[var(--muted)]">
        {message}
      </span>
    </div>
  );
}
