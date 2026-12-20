import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startKokoro, voicePhrases } from '../frontend/src/lib/kokoro.ts';

test('long questions keep every word in playback order', () => {
  const text = 'How would you debug a slow API? '.repeat(20).trim();
  const parts = voicePhrases(text);
  assert.equal(parts.join(' '), text);
  assert.ok(parts.every((p) => p.length && p.length <= 102));
  assert.equal(parts[0], 'How would you debug a slow API?');
});

test('Kokoro accepts slow answers, cancels stale playback and recovers from a stalled worker', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let worker;
  const messages = [];
  const states = [];
  const clip = new Blob(['x'.repeat(100)], { type: 'audio/wav' });
  globalThis.window = globalThis;
  globalThis.Worker = class {
    constructor() {
      worker = this;
    }
    postMessage(data) {
      messages.push(data);
    }
    terminate() {}
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.Worker;
  });
  const engine = startKokoro(
    (state) => states.push(state),
    () => {},
  );
  const reply = (data) => worker.onmessage({ data });
  assert.equal(engine.canSpeak('Hello'), false);
  reply({ ready: true, preview: clip });
  assert.equal(engine.preview, clip);
  assert.equal(engine.canSpeak('Hello'.repeat(100)), true);
  assert.equal(engine.canSpeak('नमस्ते'), false);
  const controller = new AbortController();
  const first = engine.speak('First', controller.signal);
  await Promise.resolve();
  t.mock.timers.tick(27000);
  reply({ id: messages[0].id, blob: clip });
  assert.equal(await first, clip);
  const stopped = engine.speak('Stopped', controller.signal);
  await Promise.resolve();
  controller.abort();
  const next = engine.speak('Next', new AbortController().signal);
  reply({ id: messages[1].id, blob: clip });
  assert.equal(await stopped, null);
  await Promise.resolve();
  assert.equal(messages[2].text, 'Next');
  t.mock.timers.tick(36000);
  assert.equal(await next, null);
  assert.deepEqual(states, ['loading', 'ready', 'fallback']);
  engine.dispose();
});
