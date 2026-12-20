import { JWT } from 'google-auth-library';

export const previewText = 'Hello. Can you hear me?';
const endpoint = 'https://texttospeech.googleapis.com/v1/text:synthesize';
let client;
let preview;

async function accessToken() {
  if (!client) {
    const key = JSON.parse(process.env.GOOGLE_TTS_CREDENTIALS_JSON);
    if (key.type !== 'service_account' || !key.client_email || !key.private_key) {
      throw new Error('Invalid WaveNet service account');
    }
    client = new JWT({
      email: key.client_email,
      key: key.private_key,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
  }
  const { token } = await client.getAccessToken();
  if (!token) throw new Error('WaveNet authentication failed');
  return token;
}

export async function synthesizeWaveNet(text, getToken = accessToken) {
  if (Buffer.byteLength(text) > 5000) throw new Error('WaveNet input too long');
  const languageCode = /[\u0900-\u097f]/.test(text) ? 'hi-IN' : 'en-IN';
  const signal = AbortSignal.timeout(6500);
  const token = await Promise.race([
    getToken(),
    new Promise((_, reject) =>
      signal.addEventListener('abort', () => reject(signal.reason), { once: true }),
    ),
  ]);
  const response = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode, name: languageCode + '-Wavenet-D' },
      audioConfig: { audioEncoding: 'MP3' },
    }),
  });
  if (!response.ok) throw new Error('WaveNet HTTP ' + response.status);
  const { audioContent } = await response.json();
  const audio = Buffer.from(audioContent || '', 'base64');
  if (audio.length <= 44) throw new Error('Invalid WaveNet audio');
  return audio;
}

// Reuse only the public microphone check, never another candidate's question.
export function waveNetAudio(text) {
  if (text !== previewText) return synthesizeWaveNet(text);
  preview ??= synthesizeWaveNet(text).catch((error) => {
    preview = undefined;
    throw error;
  });
  return preview;
}
