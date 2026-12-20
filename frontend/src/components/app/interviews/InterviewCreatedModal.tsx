import { useRef, useState } from 'react';
import { Check, CheckCircle2, Copy, X } from 'lucide-react';
import { ModalDialog } from '@/components/shared/ModalDialog';
import { candidateLink, interviewChannels } from '@/lib/interviewLinks';
import type { JobRecord } from '@/types/app';

export function InterviewCreatedModal({ job, onClose }: { job: JobRecord; onClose: () => void }) {
  const [source, setSource] = useState('');
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const input = useRef<HTMLInputElement>(null);
  const url = candidateLink(job.id, source);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      if (input.current?.value === url) setStatus('copied');
    } catch {
      if (input.current?.value !== url) return;
      input.current.select();
      setStatus('manual');
    }
  }

  return (
    <ModalDialog
      aria-labelledby="created-title"
      onCloseRequest={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
            <CheckCircle2 size={19} /> Interview created
          </div>
          <button
            type="button"
            aria-label="Close and return to interviews"
            onClick={onClose}
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--bg)]"
          >
            <X size={18} />
          </button>
        </div>
        <h2 id="created-title" className="mt-3 break-words font-display text-2xl leading-tight">
          {job.title}
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {[
            job.category,
            job.max_minutes + ' min',
            job.question_mode === 'custom_questions' ? 'Custom questions' : 'AI interview',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {job.skills && <p className="mt-2 line-clamp-2 break-words text-sm">{job.skills}</p>}
        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="candidate-url" className="text-sm font-semibold">
              Candidate link
            </label>
            <select
              aria-label="Link source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setStatus('idle');
              }}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
            >
              <option value="">Direct link</option>
              {interviewChannels.map((ch) => (
                <option key={ch.source} value={ch.source}>
                  {ch.label}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex gap-2">
            <input
              ref={input}
              id="candidate-url"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
              className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            />
            <button type="button" onClick={() => void copy()} className="r1-btn-primary shrink-0">
              {status === 'copied' ? <Check size={15} /> : <Copy size={15} />}
              {status === 'copied' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]" role="status">
            {status === 'manual'
              ? 'Link selected. Copy it using your device’s copy command.'
              : status === 'copied'
                ? 'Candidate link copied.'
                : 'Choose a source to track where candidates came from.'}
          </p>
        </div>
        <button type="button" onClick={onClose} className="r1-btn-secondary mt-5 w-full">
          Go to interviews
        </button>
      </div>
    </ModalDialog>
  );
}
