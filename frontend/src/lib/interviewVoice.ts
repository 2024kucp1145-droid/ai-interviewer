import { feedback } from './incidents/recovery.ts';
// Keep the request alive through cold starts and provider failover. Stopping
// the interview still cancels immediately via the caller's AbortSignal.
export async function requestVoice(
  text: string,
  interviewToken: string | undefined,
  signal: AbortSignal,
) {
  const timeout = new AbortController();
  const stop = () => timeout.abort();
  if (signal.aborted) stop();
  signal.addEventListener('abort', stop, { once: true });
  const timer = window.setTimeout(stop, 28000);
  try {
    const res = await fetch('/api/tts/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, interviewToken }),
      signal: timeout.signal,
      cache: 'no-store',
    });
    if (!res.ok || !res.headers.get('content-type')?.startsWith('audio/')) {
      throw new Error('Speech request failed (' + res.status + ')');
    }
    const blob = await res.blob();
    if (blob.size <= 44) throw new Error('Empty audio');
    if (res.headers.get('X-Voice-Recovered') === '1')
      feedback('Audio restored using a backup voice.');
    return blob;
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

export function deviceSpeech(text: string) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return null;
  const lang = /[\u0900-\u097f]/.test(text) ? 'hi' : 'en';
  const speech = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith(lang));
  const voice =
    voices.find((v) => v.localService && v.lang.toLowerCase() === lang + '-in') ??
    voices.find((v) => v.localService);
  // getVoices() can be empty until the first speak(). Let the OS choose the
  // default voice in that case instead of treating an empty list as a failure.
  if (voice) speech.voice = voice;
  speech.lang = voice?.lang ?? lang + '-IN';
  return speech;
}
