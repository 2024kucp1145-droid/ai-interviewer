import { randomBytes as securityRandom } from 'node:crypto';
process.env.JWT_SECRET = securityRandom(32).toString('hex');
process.env.ENCRYPTION_MASTER_KEY = securityRandom(32).toString('hex');
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { JWT } from 'google-auth-library';
import { EdgeTTS } from 'node-edge-tts';

test('WaveNet and Aura-2 are scoped to the fixed preview and active AI turns, with Edge fallback', async (t) => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    TEST_SQLITE_IN_MEMORY: '1',
    SQLITE_TEST_PATH: ':memory:',
    VERCEL: '1',
    DATABASE_URL: '',
    PGPASSWORD: '',
    GEMINI_API_KEY: '',
    SARVAM_API_KEY: '',
    DEEPGRAM_API_KEY: '',
    TTS_PRIMARY: 'deepgram',
    GOOGLE_TTS_CREDENTIALS_JSON: JSON.stringify({
      type: 'service_account',
      client_email: 'test@example.invalid',
      private_key: 'fake',
    }),
  });
  const { db, isPostgresConfigured } = await import('../backend/src/db/database.js');
  assert.equal(db.name, ':memory:');
  assert.equal(isPostgresConfigured(), false);
  const { default: app } = await import('../backend/src/server.js');
  delete process.env.VERCEL;
  db.exec(`
    INSERT INTO jobs(id,org_id,title,jd_text,skills) VALUES('role','org','Developer','Build APIs','SQL');
    INSERT INTO candidates(id,org_id,name,email) VALUES('person','org','Sample','person@example.invalid');
  `);
  db.prepare(
    "INSERT INTO interviews(id,job_id,candidate_id,state,token_hash) VALUES('i','role','person','in_progress',?)",
  ).run(createHash('sha256').update('invite').digest('hex'));
  delete process.env.VERCEL;
  db.exec(
    "INSERT INTO turns(id,interview_id,idx,role,text,skill,level) VALUES ('a','i',1,'ai','Hello','Design',1), ('b','i',2,'ai','नमस्ते','Design',1)",
  );
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const consent = await fetch(
    'http://127.0.0.1:' + server.address().port + '/api/privacy/candidate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invitation: 'invite', action: 'declare', age: 18 }),
    },
  );
  assert.equal(consent.status, 200);
  const notice = await fetch('http://127.0.0.1:' + server.address().port + '/i/invite/consent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accepted: true, version: 'interview-v2' }),
  });
  assert.equal(notice.status, 200);
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });
  t.mock.method(JWT.prototype, 'getAccessToken', async () => ({ token: 'mock' }));
  t.mock.method(EdgeTTS.prototype, 'streamAudio', async function* () {
    yield Buffer.alloc(100);
  });
  const requests = [];
  let fail = false;
  let auraStatus = 200;
  let timeoutOnce = false;
  const aura = [];
  const post = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://api.deepgram.com/')) {
      aura.push([new URL(url), options.headers.Authorization, JSON.parse(options.body)]);
      if (timeoutOnce) {
        timeoutOnce = false;
        throw new DOMException('Timeout', 'TimeoutError');
      }
      return new Response(Buffer.alloc(100), {
        status: auraStatus,
        headers: { 'Content-Type': 'audio/mpeg' },
      });
    }
    requests.push([url, options.headers.Authorization, JSON.parse(options.body)]);
    if (fail) return new Response(null, { status: 429 });
    return Response.json({ audioContent: Buffer.alloc(100).toString('base64') });
  });
  async function check(text, token, status, provider) {
    const res = await post('http://127.0.0.1:' + server.address().port + '/api/tts/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, interviewToken: token }),
    });
    assert.equal(res.status, status);
    assert.equal(res.headers.get('X-Voice-Provider'), provider);
    await res.arrayBuffer();
  }
  await check('Hello', undefined, 200, 'microsoft');
  await check('Unmatched', 'invite', 403, null);
  assert.equal(requests.length, 0);
  await check('Hello. Can you hear me?', undefined, 200, 'google-wavenet');
  await check('Hello. Can you hear me?', undefined, 200, 'google-wavenet');
  await check('Hello', 'invite', 200, 'google-wavenet');
  await check('नमस्ते', 'invite', 200, 'google-wavenet');
  assert.deepEqual(
    requests.map((r) => r[2].voice.name),
    ['en-IN-Wavenet-D', 'en-IN-Wavenet-D', 'hi-IN-Wavenet-D'],
  );
  assert.equal(requests[1][0], 'https://texttospeech.googleapis.com/v1/text:synthesize');
  assert.equal(requests[1][1], 'Bearer mock');
  assert.equal(requests[1][2].audioConfig.audioEncoding, 'MP3');
  fail = true;
  await check('Hello', 'invite', 200, 'microsoft');
  assert.equal(requests.length, 4);
  fail = false;
  process.env.DEEPGRAM_API_KEY = 'test-only';
  await check('Unmatched', 'invite', 403, null);
  await check('Hello', undefined, 200, 'microsoft');
  await check('नमस्ते', 'invite', 200, 'google-wavenet');
  assert.equal(aura.length, 0);
  await check('Hello. Can you hear me?', undefined, 200, 'deepgram-aura-2');
  await check('Hello. Can you hear me?', undefined, 200, 'deepgram-aura-2');
  await check('Hello', 'invite', 200, 'deepgram-aura-2');
  assert.equal(aura.length, 2);
  assert.equal(aura[1][0].searchParams.get('model'), 'aura-2-thalia-en');
  assert.equal(aura[1][1], 'Token test-only');
  assert.deepEqual(aura[1][2], { text: 'Hello' });
  process.env.TTS_PRIMARY = 'wavenet';
  await check('Hello', 'invite', 200, 'google-wavenet');
  fail = true;
  await check('Hello', 'invite', 200, 'deepgram-aura-2');
  process.env.TTS_PRIMARY = 'deepgram';
  auraStatus = 429;
  fail = false;
  await check('Hello', 'invite', 200, 'google-wavenet');
  fail = true;
  await check('Hello', 'invite', 200, 'microsoft');
  const long = 'a'.repeat(2001);
  db.prepare("UPDATE turns SET text=? WHERE id='b'").run(long);
  fail = false;
  await check(long, 'invite', 200, 'google-wavenet');
  assert.equal(aura.length, 5);
  process.env.GOOGLE_TTS_CREDENTIALS_JSON = '';
  auraStatus = 200;
  await check('Hello', 'invite', 200, 'deepgram-aura-2');
  timeoutOnce = true;
  await check('Hello', 'invite', 200, 'deepgram-aura-2');
  assert.equal(aura.length, 8);
  assert.deepEqual(aura[6][2], aura[7][2]);
  auraStatus = 503;
  await check('Hello', 'invite', 200, 'microsoft');
  assert.equal(aura.length, 10);
  delete process.env.VERCEL;
  db.exec("UPDATE interviews SET state='completed'");
  await check('Hello', 'invite', 403, null);
  assert.equal(aura.length, 10);
});
