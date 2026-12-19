export type VoiceState = 'loading' | 'ready' | 'fallback';

export function startKokoro(onState: (state: VoiceState) => void) {
  let worker: Worker | undefined;
  let ready = false;
  let sequence = 0;
  let busy = false;
  let watchdog: number | undefined;
  let pending: ((blob: Blob | null) => void) | undefined;
  let timer: number | undefined;

  const dispose = () => {
    window.clearTimeout(timer);
    window.clearTimeout(watchdog);
    worker?.terminate();
    worker = undefined;
    ready = false;
    pending?.(null);
  };
  const fail = () => {
    dispose();
    onState('fallback');
  };

  onState('loading');
  try {
    worker = new Worker(new URL('./kokoro.worker.ts', import.meta.url), { type: 'module' });
    // The first model download can take minutes on a mobile connection.
    timer = window.setTimeout(fail, 300_000);
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (!worker) return;
      if (data.error) return fail();
      if (data.ready) {
        window.clearTimeout(timer);
        ready = true;
        onState('ready');
      } else if (data.id === sequence) {
        window.clearTimeout(watchdog);
        busy = false;
        pending?.(data.blob instanceof Blob && data.blob.size > 44 ? data.blob : null);
      }
    };
  } catch {
    fail();
  }

  return {
    dispose,
    canSpeak(text: string) {
      // The JS phonemizer and selected voice are English. Route other scripts to the existing multilingual path.
      return ready && text.length <= 420 && /[a-z]/i.test(text) && !/[^\u0000-\u024f\u2000-\u206f]/u.test(text);
    },
    speak(text: string, signal: AbortSignal): Promise<Blob | null> {
      if (!worker || !ready || busy || signal.aborted) return Promise.resolve(null);
      return new Promise(resolve => {
        const cancel = () => pending?.(null);
        pending = blob => {
          window.clearTimeout(timer);
          signal.removeEventListener('abort', cancel);
          pending = undefined;
          resolve(blob);
        };
        signal.addEventListener('abort', cancel, { once: true });
        // Fall back for this turn only. Don't queue work behind a slow inference.
        busy = true;
        timer = window.setTimeout(cancel, 4500);
        watchdog = window.setTimeout(fail, 120_000);
        try {
          worker!.postMessage({ id: ++sequence, text });
        } catch {
          fail();
        }
      });
    },
  };
}
