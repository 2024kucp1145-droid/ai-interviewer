import test from 'node:test';
import assert from 'node:assert/strict';
import {deviceSpeech, requestVoice, withinBudget} from '../frontend/src/lib/interviewVoice.ts';

globalThis.window = globalThis;

test('slow audio survives a 5268 ms cold start', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  t.mock.method(globalThis, 'fetch', (_, {signal}) => new Promise((resolve,reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
    setTimeout(() => resolve(new Response(new Uint8Array(100), {headers:{'Content-Type':'audio/mpeg'}})),5268);
  }));
  const response = requestVoice('Hello', undefined, new AbortController().signal);
  t.mock.timers.tick(5268);
  assert.equal((await response).size,100);
});

test('stop cancels a pending request immediately', async t => {
  t.mock.method(globalThis, 'fetch', (_, {signal}) => new Promise((_,reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  const stop = new AbortController();
  const response = requestVoice('Hello', undefined, stop.signal);
  stop.abort();
  await assert.rejects(response, {name:'AbortError'});
});

test('slow local synthesis releases the fallback', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const result = withinBudget(new Promise(()=>{}),4500);
  t.mock.timers.tick(4500);
  assert.equal(await result,null);
});

test('initially empty voice list allows system defaults', () => {
  globalThis.SpeechSynthesisUtterance = class {};
  globalThis.speechSynthesis = {getVoices:()=>[]};
  assert.equal(deviceSpeech('Hello').lang,'en-IN');
  assert.equal(deviceSpeech('नमस्ते').lang,'hi-IN');
});
