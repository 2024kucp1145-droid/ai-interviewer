import { ArrowRight, AudioLines } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { CandidatePortalModel } from './useCandidatePortal';
export function Entry({ model }: { model: CandidatePortalModel }) {
  const { stage, handleEntrySubmit, entryInput, setEntryInput } = model;
  return (
    <>
      {stage === 'entry' && (
        <MagicBentoPanel
          className="fh-join mx-auto max-w-lg"
          bodyClassName="p-7 sm:p-9"
          radius={12}
        >
          <AudioLines size={32} className="mb-4 text-[var(--accent)]" aria-hidden="true" />
          <h1 className="mt-2 font-display text-[36px] leading-[1.08] tracking-[-0.02em]">
            Join your interview
          </h1>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--muted)]">
            Paste the link or code from your interview invitation.
          </p>
          <form onSubmit={handleEntrySubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="candidate-token-input"
                className="mb-1.5 block text-[13px] font-medium text-[var(--text)]"
              >
                Invitation link or code
              </label>
              <input
                id="candidate-token-input"
                type="text"
                required
                value={entryInput}
                onChange={(e) => setEntryInput(e.target.value)}
                placeholder="Paste your link or code"
                className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-[13px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button type="submit" className="r1-btn-primary w-full">
              Open interview
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <p className="mt-5 text-sm text-[var(--muted)]">
            Answer by voice or text in your browser. Your hiring team reviews the answers.
          </p>
        </MagicBentoPanel>
      )}
    </>
  );
}
