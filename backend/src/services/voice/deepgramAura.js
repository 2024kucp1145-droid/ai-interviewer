import { previewText } from './waveNet.js';

const endpoint =
  'https://api.deepgram.com/v1/speak?model=aura-2-thalia-en&encoding=mp3&mip_opt_out=true';
let preview;

async function requestAudio(text, timeoutMs) {
  const response = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Authorization: 'Token ' + process.env.DEEPGRAM_API_KEY.trim(),
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw Object.assign(new Error('Aura HTTP ' + response.status), { status: response.status });
  }
  if (!response.headers.get('content-type')?.startsWith('audio/')) {
    throw new Error('Unexpected Aura response');
  }
  const audio = Buffer.from(await response.arrayBuffer());
  if (audio.length <= 44) throw new Error('Empty Aura response');
  return audio;
}

async function synthesize(text, onRetry) {
  // Leave room for database validation and backup speech within the browser's 28s deadline.
  try {
    return await requestAudio(text, 10000);
  } catch (error) {
    const transient =
      error.name === 'TimeoutError' ||
      error instanceof TypeError ||
      error.status === 408 ||
      error.status >= 500;
    if (!transient) throw error;
    onRetry?.(error);
    return requestAudio(text, 6000);
  }
}

export function auraAudio(text, onRetry) {
  // Share only the fixed preview between requests on this instance.
  if (text !== previewText) return synthesize(text, onRetry);
  preview ??= synthesize(text, onRetry).catch((error) => {
    preview = undefined;
    throw error;
  });
  return preview;
}
