import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ListChecks, MessageSquareText, Paperclip, X } from 'lucide-react';
import './StudioIntro.css';
import { apiFetch } from '@/lib/api';
import type { JobRecord } from '@/types/app';
import { ModalDialog } from '@/components/shared/ModalDialog';

type Props = {
  mode: 'candidate' | 'builder' | 'reports';
  token?: string;
  job?: JobRecord | null;
  preset?: { title: string; category: string } | null;
  onDone?: () => void;
  onSaved?: (job: JobRecord) => void;
};
export function StudioFrame(props: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const [tab] = useState(() => crypto.randomUUID());
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const listener = async (e: MessageEvent) => {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        e.data?.type !== 'flexhire-studio' ||
        !e.ports[0]
      )
        return;
      const { mode, token, job, preset, onSaved, onDone } = latest.current;
      const { route, body, event } = e.data;
      const port = e.ports[0];
      const post = <T,>(path: string, payload: unknown) =>
        apiFetch<T>(path, {
          method: 'POST',
          body: JSON.stringify(payload),
          skipAuth: mode === 'candidate',
        });
      try {
        let data: unknown;
        if (route === 'init') {
          setReady(true);
          const plan =
            mode === 'builder' && job?.question_mode === 'prompt_studio'
              ? await post('/api/studio/review/' + encodeURIComponent(job.id), {
                  route: 'load',
                  tab,
                })
              : null;
          data = { mode, job: mode === 'candidate' ? null : job, preset, plan };
        } else if (mode === 'candidate') {
          data = await post('/api/studio/candidate', { route, body, token });
          if ((data as { done?: boolean })?.done) onDone?.();
        } else if (mode === 'reports' && job) {
          data = await post('/api/studio/review/' + encodeURIComponent(job.id), {
            route,
            body,
            tab,
          });
        } else if (mode === 'builder' && route === 'approve') {
          const saved = await apiFetch<JobRecord>(
            job ? '/jobs/' + encodeURIComponent(job.id) : '/jobs',
            { method: job ? 'PUT' : 'POST', body: JSON.stringify({ studioPlan: body, tab }) },
          );
          if (!saved?.id) throw Error('Interview save could not be confirmed.');
          onSaved?.(saved);
          data = { saved: true };
        } else if (mode === 'builder') {
          data = await post('/api/studio/plan', { route, body, event, tab });
        } else throw Error('Unavailable studio view.');
        port.postMessage({ data });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not open the interview.';
        if (route === 'init' || route === 'status') setError(message);
        port.postMessage({ error: message });
      }
    };
    window.addEventListener('message', listener);
    setReady(true);
    return () => window.removeEventListener('message', listener);
  }, []);
  return (
    <>
      {error && (
        <p role="alert" className="p-3 text-red-700">
          {error}
        </p>
      )}
      {ready && (
        <iframe
          ref={frame}
          allow="microphone; fullscreen"
          title={props.mode === 'candidate' ? 'Interview workspace' : 'Prompt interview studio'}
          style={{
            width: '100%',
            height: props.mode === 'candidate' ? '78dvh' : '100%',
            border: 0,
            flex: 1,
            minHeight: 380,
          }}
          src={
            '/api/studio/assets/' +
            (props.mode === 'candidate' ? 'candidate.html' : 'index.html') +
            '?view=' +
            props.mode +
            '&tab=' +
            tab +
            '#website'
          }
        />
      )}
    </>
  );
}

export function StudioModal({ onClose, ...props }: Props & { onClose: () => void }) {
  const [step, setStep] = useState<1 | 2 | null>(props.mode === 'builder' && !props.job ? 1 : null);
  const workspace = useRef<HTMLDivElement>(null);
  function openBuilder() {
    setStep(null);
    requestAnimationFrame(() => workspace.current?.querySelector('iframe')?.focus());
  }
  return (
    <ModalDialog
      onCloseRequest={onClose}
      aria-label="Interview studio"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-5"
    >
      <div className="flex h-[95dvh] w-full max-w-[1560px] flex-col overflow-hidden rounded-2xl bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 text-slate-900">
          <strong>
            {props.mode === 'reports'
              ? 'Performance review'
              : props.job
                ? 'Edit interview via prompt'
                : 'Make interview via prompt'}
          </strong>
          <button
            type="button"
            className="rounded-lg p-2 hover:bg-slate-100"
            aria-label="Close studio"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="fh-studio-stage">
          <div className="fh-studio-workspace" ref={workspace} inert={step !== null}>
            <StudioFrame {...props} />
          </div>
          {step && (
            <section className="fh-studio-intro" aria-label="How to create an interview">
              <button type="button" onClick={openBuilder} className="fh-intro-skip">
                Skip <ArrowRight size={16} aria-hidden />
              </button>
              <div className="fh-intro-guide">
                <div role="status" aria-atomic="true">
                  <div key={step} className="fh-intro-copy">
                    <div className="fh-intro-count">Step {step} of 2</div>
                    {step === 1 ? (
                      <>
                        <MessageSquareText size={36} strokeWidth={1.7} aria-hidden />
                        <h2>Create an interview with a prompt</h2>
                        <p>Describe the role, the skills to test and how much time you have.</p>
                        <p className="fh-intro-example">
                          Create a <span>30-minute</span> interview for{' '}
                          <span>{props.preset?.title || '[job title]'}</span> with{' '}
                          <span>5 questions</span> about [skills].
                        </p>
                        <p className="fh-intro-hint">
                          <Paperclip size={16} aria-hidden /> You can also attach a job description
                          as a PDF.
                        </p>
                      </>
                    ) : (
                      <>
                        <ListChecks size={36} strokeWidth={1.7} aria-hidden />
                        <h2>Fine-tune your draft</h2>
                        <p>Ask for changes in the chat. Try a follow-up like this.</p>
                        <p className="fh-intro-example">
                          Make <span>question 2</span> a <span>real-world scenario</span> and allow{' '}
                          <span>5 minutes</span> for it.
                        </p>
                        <p className="fh-intro-hint">
                          Review the questions and timing before you finish.
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <div className="fh-intro-actions">
                  <button type="button" hidden={step === 1} onClick={() => setStep(1)}>
                    Back
                  </button>
                  <button type="button" onClick={step === 1 ? () => setStep(2) : openBuilder}>
                    {step === 1 ? 'Next' : 'Open builder'} <ArrowRight size={16} aria-hidden />
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
