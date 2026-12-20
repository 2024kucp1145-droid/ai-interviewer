import { ArrowRight } from 'lucide-react';
import MagicBento, { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { CandidatePortalModel } from './useCandidatePortal';
export function Entry({ model }: { model: CandidatePortalModel }) {
  const { stage, handleEntrySubmit, entryInput, setEntryInput } = model;
  return (
    <>
      {stage === 'entry' && (
        <MagicBentoPanel className="mx-auto max-w-lg" bodyClassName="p-7 sm:p-9" radius={12}>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
            Your interview
          </p>
          <h1 className="mt-2 font-display text-[36px] leading-[1.08] tracking-[-0.02em]">
            Open your interview invitation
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
                placeholder="https://…/interview.html?token=… or token ID"
                className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-[13px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button type="submit" className="r1-btn-primary w-full">
              Open interview
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <MagicBento
            className="mt-6"
            columns={3}
            minCellWidth={130}
            rowHeight={96}
            autoHeight
            interactive
            enableTilt
            intro={false}
            textAutoHide={false}
            gap={10}
            radius={10}
            items={[
              {
                id: 'room-browser',
                label: 'Browser Ready',
                title: 'No Downloads',
                description: 'Runs directly in your browser tab.',
              },
              {
                id: 'room-voice',
                label: 'Microphone',
                title: 'Voice or text',
                description: 'Speak your answer or type it.',
              },
              {
                id: 'room-rubric',
                label: 'After the interview',
                title: 'Hiring team review',
                description: 'The team reviews your answers.',
              },
            ]}
          />
        </MagicBentoPanel>
      )}
    </>
  );
}
