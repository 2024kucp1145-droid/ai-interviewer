import test from 'node:test';
import assert from 'node:assert/strict';
import { GeminiProvider } from './gemini.js';

test('transcription sends audio to the configured Gemini model', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      candidates: [{ content: { parts: [{ text: ' hello ' }] } }],
    }),
  );
  const provider = new GeminiProvider('mock-key', 'test-model');
  assert.equal(
    await provider.transcribeAudio(Buffer.from('sample'), 'audio/webm;codecs=opus'),
    'hello',
  );
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(
    url,
    'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent',
  );
  assert.equal(options.headers['x-goog-api-key'], 'mock-key');
  assert.equal(JSON.parse(options.body).contents[0].parts[0].inlineData.mimeType, 'audio/webm');
});
