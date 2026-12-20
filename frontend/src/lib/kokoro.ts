export type VoiceState = 'loading' | 'ready' | 'fallback';

// Keep the first phrase short. Generate subsequent phrases during playback.
export function voicePhrases(text: string) {
  const phrases: string[] = [];
  let rest = text.trim();
  while (rest) {
    const limit = phrases.length ? 90 : 54;
    if (rest.length <= limit + 12) {
      phrases.push(rest);
      break;
    }
    const window = rest.slice(0, limit + 1);
    const boundary =
      Math.max(
        window.lastIndexOf('. '),
        window.lastIndexOf('? '),
        window.lastIndexOf(', '),
        window.lastIndexOf('! '),
      ) + 1;
    const end = boundary >= 16 ? boundary : window.lastIndexOf(' ');
    const cut = end > 0 ? end : limit;
    phrases.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  return phrases;
}

export function startKokoro(
  onState: (state: VoiceState) => void,
  onProgress: (value: number) => void,
) {
  let worker: Worker | undefined;
  let preview: Blob | undefined;
  let sequence = 0;
  let timer: number | undefined;
  let finish: ((blob: Blob | null) => void) | undefined;
  let idle: Promise<unknown> = Promise.resolve();

  const dispose = () => {
    window.clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    preview = undefined;
    finish?.(null);
  };
  const fail = () => {
    if (!worker) return;
    dispose();
    onState('fallback');
  };

  onState('loading');
  onProgress(0);
  try {
    worker = new Worker(new URL('./kokoro.worker.ts', import.meta.url), { type: 'module' });
    timer = window.setTimeout(fail, 300_000);
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }) => {
      if (!worker) return;
      if (data.error) return fail();
      if (typeof data.progress === 'number') return onProgress(data.progress);
      if (data.ready && data.preview instanceof Blob && data.preview.size > 44) {
        window.clearTimeout(timer);
        preview = data.preview;
        onState('ready');
      } else if (data.id === sequence) {
        if (!(data.blob instanceof Blob) || data.blob.size <= 44) return fail();
        finish?.(data.blob);
      }
    };
  } catch {
    dispose();
    onState('fallback');
  }

  return {
    dispose,
    get preview() {
      return preview;
    },
    canSpeak(text: string) {
      return !!preview && /[a-z]/i.test(text) && !/[^\u0000-\u024f\u2000-\u206f]/u.test(text);
    },
    speak(text: string, signal: AbortSignal): Promise<Blob | null> {
      // Serialize inference. A stopped turn must never play over a new one.
      const result = idle.then(
        () =>
          new Promise<Blob | null>((resolve) => {
            if (!worker || !preview || signal.aborted) return resolve(null);
            finish = (blob) => {
              window.clearTimeout(timer);
              finish = undefined;
              resolve(signal.aborted ? null : blob);
            };
            timer = window.setTimeout(fail, 35_000);
            try {
              worker.postMessage({ id: ++sequence, text });
            } catch {
              fail();
            }
          }),
      );
      idle = result;
      return result;
    },
  };
}
