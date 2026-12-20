import { ArrowRight, Loader2 } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { CandidatePortalModel } from './useCandidatePortal';
export function Registration({ model }: { model: CandidatePortalModel }) {
  const {
    stage,
    session,
    errorMsg,
    handleJobRegister,
    regName,
    setRegName,
    regEmail,
    setRegEmail,
    regPhone,
    setRegPhone,
    regResumeText,
    setRegResumeText,
    regSubmitting,
  } = model;
  return (
    <>
      {stage === 'job_register' && (
        <MagicBentoPanel className="mx-auto max-w-xl" bodyClassName="p-7 sm:p-9" radius={12}>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
            Role Screening · {session?.companyName || session?.company_name || 'Hiring Team'}
          </p>
          <h1 className="mt-2 font-display text-[38px] leading-[1.05] tracking-[-0.02em]">
            {session?.jobTitle || session?.job_title || 'Technical Interview'}
          </h1>
          <p className="mt-3 text-[15px] text-[var(--muted)]">
            Confirm your details before starting the interview.
          </p>
          {errorMsg && (
            <div
              className="mt-4 rounded-[8px] border px-3.5 py-2.5 text-[13px]"
              style={{
                borderColor: 'var(--status-red-text)',
                backgroundColor: 'var(--status-red-bg)',
                color: 'var(--status-red-text)',
              }}
            >
              {errorMsg}
            </div>
          )}
          <form onSubmit={handleJobRegister} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">Full name</label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Priya Nair"
                className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">Email</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="priya@example.com"
                  className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">Phone (optional)</label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+1 415 555 0140"
                  className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">
                Resume summary (or upload your resume in the next step)
              </label>
              <textarea
                rows={4}
                value={regResumeText}
                onChange={(e) => setRegResumeText(e.target.value)}
                placeholder="Paste key projects, stack experience, or highlights..."
                className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button type="submit" disabled={regSubmitting} className="r1-btn-primary w-full">
              {regSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing session…
                </>
              ) : (
                <>
                  Review interview instructions
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </MagicBentoPanel>
      )}
    </>
  );
}
