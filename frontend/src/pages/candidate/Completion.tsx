import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import MagicBento, { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import { CandidateScorecard } from '@/components/candidate/CandidateScorecard';
import type { CandidatePortalModel } from './useCandidatePortal';
export function Completion({ model }: { model: CandidatePortalModel }) {
  const {
    stage,
    session,
    turns,
    finalReport,
    errorMsg,
    finishing,
    completeInterviewSession,
    handleFeedbackSubmit,
    fbEmail,
    setFbEmail,
    fbRating,
    setFbRating,
    fbMessage,
    setFbMessage,
    fbStatus,
    fbBusy,
  } = model;
  return (
    <>
      {(stage === 'completed' || stage === 'disqualified') && (
        <div className="mx-auto max-w-2xl space-y-6">
          <MagicBentoPanel bodyClassName="p-7 sm:p-9" radius={12}>
            <div className="flex items-start gap-3">
              {stage === 'disqualified' ? (
                <ShieldAlert className="mt-1 h-6 w-6 shrink-0 text-[var(--status-red-text)]" />
              ) : (
                <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-[var(--status-green-text)]" />
              )}
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                  {stage === 'disqualified' ? 'Session Terminated' : 'Session Recorded'}
                </p>
                <h1 className="mt-1.5 font-display text-[38px] leading-[1.06] tracking-[-0.02em]">
                  {stage === 'disqualified'
                    ? 'Interview ended due to integrity alert'
                    : 'Thank you for completing your screening'}
                </h1>
                <p className="mt-3 text-[15px] leading-[1.6] text-[var(--muted)]">
                  {stage === 'disqualified'
                    ? session?.disqualified_reason ||
                      'Your session was closed by room integrity rules and flagged for hiring review.'
                    : 'The hiring team can now review your answers and any code you submitted.'}
                </p>
                <Link className="r1-btn-secondary mt-4" to="/portal/profile">
                  View my interviews and hiring decisions
                </Link>
              </div>
            </div>
          </MagicBentoPanel>

          <MagicBento
            columns={3}
            minCellWidth={160}
            rowHeight={96}
            autoHeight
            interactive
            enableTilt
            intro={false}
            textAutoHide={false}
            gap={12}
            radius={12}
            items={[
              {
                id: 'done-role',
                label: 'Assessment Role',
                title: session?.job_title || session?.jobTitle || 'Role Screening',
                description: session?.company_name || session?.companyName || 'Hiring Team',
              },
              {
                id: 'done-turns',
                label: 'Transcript Logged',
                title: `${turns.length} Dialogue Turn${turns.length === 1 ? '' : 's'}`,
                description: 'Your questions and answers',
              },
              {
                id: 'done-status',
                label: 'Room Status',
                title: stage === 'disqualified' ? 'Flagged for Review' : 'Submitted Cleanly',
                description:
                  stage === 'disqualified'
                    ? 'Integrity rule triggered'
                    : 'Ready for the hiring team to review',
              },
            ]}
          />

          {stage === 'completed' && (
            <MagicBentoPanel
              as="section"
              bodyClassName="space-y-4 p-6"
              aria-label="Interview report"
            >
              <h2 className="font-display text-2xl">AI interview report</h2>
              {finalReport ? (
                <>
                  <CandidateScorecard report={finalReport} />
                </>
              ) : (
                <>
                  <p role="status">{errorMsg || 'Your assessment is ready to generate.'}</p>
                  <button
                    className="r1-btn-secondary"
                    disabled={finishing}
                    onClick={() => void completeInterviewSession()}
                  >
                    View final report
                  </button>
                </>
              )}
            </MagicBentoPanel>
          )}

          {/* Candidate Experience Feedback */}
          <MagicBentoPanel
            as="form"
            onSubmit={handleFeedbackSubmit}
            bodyClassName="p-6 sm:p-7"
            radius={12}
          >
            <h2 className="font-sans text-[17px] font-semibold">
              How was your screening experience?
            </h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              Optional product feedback goes to the FlexHire reliability team, not your evaluation
              score.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium">Email</label>
                <input
                  type="email"
                  value={fbEmail}
                  onChange={(e) => setFbEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium">Audio & UX rating</label>
                <select
                  value={fbRating}
                  onChange={(e) => setFbRating(e.target.value)}
                  className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                >
                  <option value="5">5 — Smooth session</option>
                  <option value="4">4 — Good overall</option>
                  <option value="3">3 — Minor friction</option>
                  <option value="2">2 — Audio or UI delay</option>
                  <option value="1">1 — Blocked by issue</option>
                </select>
              </div>
            </div>

            <textarea
              rows={3}
              value={fbMessage}
              onChange={(e) => setFbMessage(e.target.value)}
              placeholder="Any notes on audio latency, question clarity, or editor behavior…"
              className="mt-3 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
            />

            {fbStatus && (
              <p
                className="mt-3 text-[13px]"
                style={{
                  color:
                    fbStatus.kind === 'ok' ? 'var(--status-green-text)' : 'var(--status-red-text)',
                }}
              >
                {fbStatus.text}
              </p>
            )}

            <div className="mt-4 flex justify-end">
              <button type="submit" disabled={fbBusy} className="r1-btn-secondary h-10 text-[14px]">
                {fbBusy ? 'Sending…' : 'Send feedback'}
              </button>
            </div>
          </MagicBentoPanel>
        </div>
      )}
    </>
  );
}
