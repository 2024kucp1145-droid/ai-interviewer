import { ArrowRight, Headphones, Loader2, Mic } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import { PaperTurn } from '@/components/shared/PaperTurn';
import type { CandidatePortalModel } from './useCandidatePortal';
export function Preflight({ model }: { model: CandidatePortalModel }) {
  const {
    stage,
    ttsMuted,
    preflightBusy,
    speakingAi,
    stopAiAudio,
    previewVoice,
    voiceNotice,
    micState,
    startMicCheck,
    micLevel,
    errorMsg,
    room,
    beginLiveInterview,
  } = model;
  return (
    <>
      {stage === 'preflight' && (
        <MagicBentoPanel className="mx-auto max-w-xl" bodyClassName="p-7 sm:p-9" radius={12}>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
            Before you start
          </p>
          <h1 className="mt-2 font-display text-[36px] leading-[1.06] tracking-[-0.02em]">
            Check your audio
          </h1>
          <p className="mt-3 text-[15px] text-[var(--muted)]">
            Test your speaker and microphone here. You can also type your answers.
          </p>

          {!ttsMuted && (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <p role="status" className="text-[var(--muted)]">
                Test the interviewer’s voice and adjust your volume before starting.
              </p>
              <button
                type="button"
                className="r1-btn-secondary"
                disabled={preflightBusy}
                onClick={() => (speakingAi ? stopAiAudio() : void previewVoice())}
              >
                {speakingAi ? 'Stop preview' : 'Test voice'}
              </button>
              {voiceNotice && <p role="status">{voiceNotice}</p>}
            </div>
          )}

          <div className="mt-6 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Headphones className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span className="text-[14px] font-medium">
                  {micState === 'active'
                    ? 'Microphone live — speak a sentence'
                    : micState === 'denied'
                      ? 'Microphone unavailable — typed mode ready'
                      : 'Test your microphone'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void startMicCheck()}
                className="r1-btn-secondary h-9 px-3 text-[13px]"
              >
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                {micState === 'active' ? 'Retest' : 'Test mic'}
              </button>
            </div>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${micState === 'active' ? Math.max(8, micLevel) : 0}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
          </div>

          {errorMsg && <p className="mt-4 text-[13px] text-[var(--status-red-text)]">{errorMsg}</p>}

          <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm leading-6">
            <strong>Fullscreen interview rules</strong>
            <p>
              Pressing Escape to exit fullscreen ends the interview and disqualifies you. Your
              browser may ask for permission to detect Escape.
            </p>
            <p className="mt-1">
              Calls, focus changes and other interruptions trigger a warning. Resume in fullscreen
              to continue. The timer keeps running.
            </p>
          </div>
          {room.error && (
            <p role="alert" className="mt-3 text-sm text-[var(--status-red-text)]">
              {room.error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[12px] text-[var(--muted)]">
              Fullscreen is required.
            </span>
            <button
              type="button"
              disabled={preflightBusy}
              onClick={() => void beginLiveInterview()}
              className="r1-btn-primary"
            >
              {preflightBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting AI interviewer…
                </>
              ) : (
                <>
                  Begin in fullscreen
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
          <PaperTurn />
        </MagicBentoPanel>
      )}
    </>
  );
}
