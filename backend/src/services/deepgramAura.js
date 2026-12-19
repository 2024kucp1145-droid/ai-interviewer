import { previewText } from './waveNet.js';

const endpoint = 'https://api.deepgram.com/v1/speak?model=aura-2-thalia-en&encoding=mp3&mip_opt_out=true';
let preview;

async function synthesize(text) {
  const response = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(5000),
    headers: {
      Authorization: 'Token ' + process.env.DEEPGRAM_API_KEY.trim(),
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) throw new Error('Aura HTTP ' + response.status);
  if (!response.headers.get('content-type')?.startsWith('audio/')) {
    throw new Error('Unexpected Aura response');
  }
  const audio = Buffer.from(await response.arrayBuffer());
  if (audio.length <= 44) throw new Error('Empty Aura response');
  return audio;
}

export function auraAudio(text) {
  // Share only the fixed preview between requests on this instance.
  if (text !== previewText) return synthesize(text);
  preview ??= synthesize(text).catch(error => {
    preview = undefined;
    throw error;
  });
  return preview;
}
