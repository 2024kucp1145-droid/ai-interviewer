import { Check, Link2, Mic } from 'lucide-react';
import { RevealBlock } from '@/components/home/RevealBlock';

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="r1-section border-b border-[var(--border)]"
      aria-labelledby="how-heading"
    >
      <div className="r1-container">
        <RevealBlock className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-[60ch]">
            <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-[var(--accent)]">
              How it works
            </p>
            <h2
              id="how-heading"
              className="mt-2.5 font-display text-[38px] leading-[1.06] tracking-[-0.02em] text-[var(--text)] md:text-[46px]"
            >
              Three easy steps from job post to{' '}
              <em className="italic" style={{ color: 'var(--accent)' }}>
                clear
              </em>{' '}
              shortlist.
            </h2>
          </div>
          <p className="max-w-[42ch] text-[16px] leading-[1.6] text-[var(--muted)]">
            No complex software to learn. Set up once in two minutes and let RoundOne handle the
            first round for every applicant.
          </p>
        </RevealBlock>

        <RevealBlock className="mt-10" delayIndex={1}>
          <div className="grid grid-cols-1 divide-y divide-[var(--border)] overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {/* Step 1 */}
            <article className="flex flex-col justify-between p-6 sm:p-7">
              <div>
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                  <span className="font-mono text-[12px] font-semibold text-[var(--accent)]">
                    STEP 1
                  </span>
                  <span className="text-[12px] text-[var(--muted)]">Takes 2 minutes</span>
                </div>
                <h3 className="mt-5 text-[19px] leading-[1.3] font-semibold text-[var(--text)]">
                  Pick a job template or type questions
                </h3>
                <p className="mt-2 text-[15px] leading-[1.6] text-[var(--muted)]">
                  Choose from ready-made templates or write what you look for in everyday words.
                </p>
              </div>

              <div className="mt-6 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3.5 text-[13px]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text)]">Clear communication</span>
                    <span className="font-medium text-[var(--accent)]">Important</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text)]">Hands-on role skills</span>
                    <span className="font-medium text-[var(--accent)]">Important</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text)]">Problem solving</span>
                    <span className="text-[var(--muted)]">Helpful</span>
                  </div>
                </div>
              </div>
            </article>

            {/* Step 2 */}
            <article className="flex flex-col justify-between p-6 sm:p-7">
              <div>
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                  <span className="font-mono text-[12px] font-semibold text-[var(--accent)]">
                    STEP 2
                  </span>
                  <span className="text-[12px] text-[var(--muted)]">Zero scheduling</span>
                </div>
                <h3 className="mt-5 text-[19px] leading-[1.3] font-semibold text-[var(--text)]">
                  Send candidates one simple link
                </h3>
                <p className="mt-2 text-[15px] leading-[1.6] text-[var(--muted)]">
                  Applicants open the link from any browser whenever they are ready — no downloads
                  or accounts required.
                </p>
              </div>

              <div className="mt-6 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3.5 text-[13px]">
                <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 truncate text-[var(--muted)]">
                    <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    roundone.ai/join/your-role
                  </span>
                  <span className="shrink-0 text-[12px] font-semibold text-[var(--text)]">
                    Ready
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mic className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Friendly voice chat
                  </span>
                  <span style={{ color: 'var(--status-green-text)' }}>Easy to join</span>
                </div>
              </div>
            </article>

            {/* Step 3 */}
            <article className="flex flex-col justify-between p-6 sm:p-7">
              <div>
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                  <span className="font-mono text-[12px] font-semibold text-[var(--accent)]">
                    STEP 3
                  </span>
                  <span className="text-[12px] text-[var(--muted)]">Instant results</span>
                </div>
                <h3 className="mt-5 text-[19px] leading-[1.3] font-semibold text-[var(--text)]">
                  Review ranked candidates right away
                </h3>
                <p className="mt-2 text-[15px] leading-[1.6] text-[var(--muted)]">
                  See who fits best with plain-English summaries and exact quotes from what they
                  actually answered.
                </p>
              </div>

              <div className="mt-6 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3.5 text-[13px]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text)]">
                      <Check
                        className="h-3.5 w-3.5"
                        style={{ color: 'var(--status-green-text)' }}
                        aria-hidden="true"
                      />
                      Elena Vance
                    </span>
                    <span
                      className="font-semibold"
                      style={{ color: 'var(--status-green-text)' }}
                    >
                      92% · Advance
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--muted)]">
                    <span>Marcus Chen</span>
                    <span>84% · Advance</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--muted)]">
                    <span>Devon Patel</span>
                    <span>61% · Hold</span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </RevealBlock>
      </div>
    </section>
  );
}
