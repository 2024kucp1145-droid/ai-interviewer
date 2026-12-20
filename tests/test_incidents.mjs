import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { safeRead, resilientFetch } from '../frontend/src/lib/incidents/recovery.ts';

Object.assign(process.env, {
  NODE_ENV: 'test',
  VERCEL: '',
  TEST_SQLITE_IN_MEMORY: '1',
  SQLITE_TEST_PATH: ':memory:',
  DATABASE_URL: '',
  PGPASSWORD: '',
  INCIDENT_ALERTS_ENABLED: 'false',
  DOTENV_CONFIG_PATH: 'missing-test-config',
});
const { db, initDatabase } = await import('../backend/src/db/database.js');
assert.equal(db.name, ':memory:');
initDatabase();
const { monitor } = await import('../backend/src/incidents/monitor.js');
const { registerIncidents, registerBrowserReports } =
  await import('../backend/src/incidents/routes.js');
const { get, list } = await import('../backend/src/incidents/store.js');
const { notify, sendChannel, alertText } =
  await import('../backend/src/incidents/notifications.js');
const { serverFrame, browserFrame } = await import('../backend/src/incidents/location.js');
const { allowed } = await import('../backend/src/admin/adminAccess.js');
const { classify } = await import('../backend/src/incidents/catalog.js');
const app = express();
app.use(monitor, express.json());
registerBrowserReports(app);
registerIncidents(app, (req, res, next) => {
  req.admin = { permission: req.headers.role, id: 'owner-1' };
  next();
});
db.prepare("INSERT INTO organizations(id,name) VALUES('synthetic','Sample workspace')").run();
app.get('/jobs/:id', (req, res) => {
  req.user = { org_id: 'synthetic' };
  if (req.get('X-Recovery-For')) return res.json({ ok: true });
  const e = new Error('confidential-name');
  e.stack = 'Error: confidential-name\n    at run (/repo/backend/src/routes/jobs.js:17:5)';
  res.locals.incidentCause = e;
  res.status(503).json({ error: 'temporary' });
});
app.post('/api/tts/speak', (req, res) => {
  res.locals.voiceFallback = { from: 'deepgram-aura-2', error: new Error('private') };
  res.set('X-Voice-Provider', 'microsoft').send('sample');
});
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port;
const request = (url, opts = {}) => fetch(base + url, opts);
test.after(() => {
  server.close();
  db.close();
});
async function waitRow(id, state) {
  for (let i = 0; i < 60; i++) {
    const row = await get(id);
    if (row?.state === state) return row;
    await sleep(20);
  }
  throw Error('Missing incident in ' + state);
}

test('an incident contains trusted org and server frame, never request secrets', async () => {
  const res = await request('/jobs/private-job?code=private-query-value');
  const id = res.headers.get('X-Incident-ID');
  const row = await waitRow(id, 'open');
  assert.equal(row.location.line, 17);
  assert.ok(row.location.context.some((c) => c.line === 17));
  assert.equal(row.org_name, 'Sample workspace');
  assert.equal(row.kind, 'unavailable');
  assert.doesNotMatch(
    JSON.stringify(row),
    /private-job|private-query-value|confidential-name|scope/,
  );
  await request('/jobs/different', { headers: { 'X-Recovery-For': id } });
  assert.equal((await get(id)).state, 'open');
  await request('/jobs/private-job?code=private-query-value', {
    headers: { 'X-Recovery-For': id },
  });
  assert.equal((await waitRow(id, 'auto')).action, 'Read succeeded on retry');
});
test('admin owner only, resolution requires a note and is final', async () => {
  const id = (await request('/jobs/abc')).headers.get('X-Incident-ID');
  await waitRow(id, 'open');
  assert.equal(allowed('administrator', '/incidents', 'GET'), false);
  assert.equal((await request('/incidents', { headers: { role: 'administrator' } })).status, 403);
  const owner = { role: 'owner', 'Content-Type': 'application/json' };
  const patch = (state, note) =>
    request('/incidents/' + id, {
      method: 'PATCH',
      headers: owner,
      body: JSON.stringify({ state, note }),
    });
  assert.equal((await patch('resolved', ' ')).status, 400);
  assert.equal((await patch('investigating', 'Reviewing')).status, 200);
  assert.equal((await patch('resolved', 'Verified a fresh request')).status, 200);
  assert.equal((await patch('investigating', 'Again')).status, 409);
  const closed = await (await request('/incidents?filter=resolved', { headers: owner })).json();
  assert.equal(closed.items.find((r) => r.id === id).actor, 'owner-1');
});
test('browser reports reject arbitrary messages and spoofed organizations', async () => {
  const post = (body) =>
    request('/api/incident-events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  assert.equal(
    (await post({ kind: 'browser', route: 'app', org_id: 'synthetic', message: 'secret' })).status,
    400,
  );
  assert.equal((await post({ kind: 'browser', route: 'app' })).status, 202);
  assert.equal(await browserFrame({ asset: '../../.env.js', line: 1, column: 2 }), null);
  assert.equal(
    await serverFrame({ stack: 'Error\n at (/app/backend/src/../../bad.js:1:3)' }),
    null,
  );
  assert.ok((await list(null, 'open')).items.some((r) => r.area === 'Browser' && !r.org_id));
});
test('voice fallback recorded and failed alerts can be retried without double sending', async () => {
  const res = await request('/api/tts/speak', { method: 'POST' });
  const row = await waitRow(res.headers.get('X-Incident-ID'), 'auto');
  assert.match(row.action, /microsoft/);
  assert.equal(row.kind, 'voice');
  const calls = [];
  const send = async (c) => {
    calls.push(c);
    return c === 'email';
  };
  const enabled = { email: true, telegram: true };
  await Promise.all([notify(row, enabled, send), notify(row, enabled, send)]);
  assert.equal(calls.length, 2);
  const latest = await get(row.id);
  assert.equal(latest.email, 'accepted');
  assert.equal(latest.telegram, 'failed');
  await notify(latest, enabled, async (c) => {
    assert.equal(c, 'telegram');
    return true;
  });
  assert.equal((await get(row.id)).telegram, 'accepted');
  assert.doesNotMatch(alertText(row), /private|backend\/src/);
});
test('Telegram accepts only recent commands in one private group and validates delivery', async (t) => {
  const { sendTelegram, findGroup, telegramTarget } =
    await import('../backend/src/incidents/telegram.js');
  const original = process.env.TELEGRAM_BOT_TOKEN;
  t.after(() => {
    if (original) process.env.TELEGRAM_BOT_TOKEN = original;
    else delete process.env.TELEGRAM_BOT_TOKEN;
  });
  process.env.TELEGRAM_BOT_TOKEN = '1234567:' + 'x'.repeat(35);
  const command = '/flexhire@testbot ' + 'a'.repeat(32);
  const chat = { id: -12345, type: 'supergroup', title: 'FlexHire' };
  const message = { chat, text: command, date: Math.floor(Date.now() / 1000) };
  let updates = [{ message }];
  let accepted = true;
  const stub = t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url.endsWith('/getUpdates')) return Response.json({ ok: true, result: updates });
    return Response.json({ ok: accepted, result: { message_id: 5, chat } });
  });
  assert.equal(await telegramTarget(), null);
  assert.deepEqual(await findGroup(command), { id: '-12345', title: 'FlexHire' });
  for (const change of [
    { date: 1 },
    { text: 'wrong' },
    { chat: { ...chat, type: 'private' } },
    { chat: { ...chat, username: 'public' } },
  ]) {
    updates = [{ message: { ...message, ...change } }];
    assert.equal(await findGroup(command), null);
  }
  updates = [{ message }, { message: { ...message, chat: { ...chat, id: -9999 } } }];
  assert.equal(await findGroup(command), null);
  assert.equal(await sendTelegram('12345', 'test'), false);
  assert.equal(await sendTelegram('-12346', 'test'), false);
  db.prepare('INSERT INTO flexhire_telegram(bot,chat,title) VALUES(?,?,?)').run(
    '1234567',
    '-12345',
    'FlexHire',
  );
  const row = (await list(null, 'auto')).items[0];
  assert.equal(await sendChannel('telegram', row), true);
  const body = JSON.parse(stub.mock.calls.at(-1).arguments[1].body);
  assert.equal(body.chat_id, '-12345');
  assert.doesNotMatch(body.text, /backend\/src|private/);
  accepted = false;
  assert.equal(await sendChannel('telegram', row), false);
});
test('owner pairing checks the group, tests before saving and supports disconnect', async (t) => {
  const { pairTelegram, telegramTarget } = await import('../backend/src/incidents/telegram.js');
  const before = { ...process.env };
  t.after(() => {
    process.env.NODE_ENV = before.NODE_ENV;
    process.env.INCIDENT_ALERTS_ENABLED = before.INCIDENT_ALERTS_ENABLED;
    if (before.TELEGRAM_BOT_TOKEN) process.env.TELEGRAM_BOT_TOKEN = before.TELEGRAM_BOT_TOKEN;
    else delete process.env.TELEGRAM_BOT_TOKEN;
  });
  Object.assign(process.env, {
    NODE_ENV: 'production',
    INCIDENT_ALERTS_ENABLED: 'true',
    TELEGRAM_BOT_TOKEN: '999999:' + 'x'.repeat(35),
  });
  const command = '/flexhire@samplebot ' + 'b'.repeat(32);
  const chat = { id: -901, type: 'group', title: 'FlexHire' };
  let allow = false;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/getMe'))
      return Response.json({
        ok: true,
        result: { id: 999999, username: 'samplebot', can_join_groups: true },
      });
    if (url.endsWith('/getUpdates'))
      return Response.json({
        ok: true,
        result: [{ message: { date: Math.floor(Date.now() / 1000), text: command, chat } }],
      });
    return Response.json({ ok: allow, result: { chat, message_id: 42 } });
  });
  const run = (body) =>
    pairTelegram(
      { body },
      {
        status() {
          return this;
        },
        json(x) {
          return x;
        },
      },
    );
  assert.equal((await run({ action: 'start' })).username, 'samplebot');
  const group = await run({ action: 'find', command });
  const connect = { action: 'connect', command, ...group };
  assert.ok((await run({ ...connect, id: '-11' })).error);
  assert.ok((await run(connect)).error);
  assert.equal(await telegramTarget(), null);
  allow = true;
  assert.ok((await run(connect)).ok);
  assert.deepEqual(await telegramTarget(), group);
  assert.ok((await run({ action: 'disconnect', id: group.id })).ok);
  assert.equal(await telegramTarget(), null);
});
test('Telegram setup is owner only', async () => {
  const res = await request('/incidents/telegram', { method: 'POST', headers: { role: 'viewer' } });
  assert.equal(res.status, 403);
});
test('only safe reads retry, exactly once, with recovery correlation', async (t) => {
  for (const method of ['POST', 'PATCH', 'PUT', 'DELETE'])
    assert.equal(safeRead('/jobs', { method }), false);
  for (const path of ['/i/abc/answer', '/billing/order', '/api/admin/incidents', '/api/tts/speak'])
    assert.equal(safeRead(path, {}), false);
  const stub = t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response('test', {
        status: 503,
        headers: { 'X-Incident-ID': 'id-test', 'Retry-After': '1' },
      }),
  );
  await resilientFetch('/jobs', {});
  assert.equal(stub.mock.calls.length, 2);
  assert.equal(stub.mock.calls[1].arguments[1].headers.get('X-Recovery-For'), 'id-test');
  await resilientFetch('/jobs', { method: 'POST' });
  assert.equal(stub.mock.calls.length, 3);
  assert.equal(classify(500, 'GET /jobs', { code: 'SQLITE_BUSY' }), 'database');
});
test('email sends only the minimal incident summary to the configured address', async (t) => {
  Object.assign(process.env, {
    EMAIL_PROVIDER: 'resend',
    RESEND_API_KEY: 'test-only-provider',
    INCIDENT_ALERT_EMAIL: 'alerts@example.invalid',
  });
  const row = (await list(null, 'auto')).items[0];
  const stub = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ id: 'mock-receipt' }),
  );
  assert.equal(await sendChannel('email', row), true);
  const [url, options] = stub.mock.calls[0].arguments;
  assert.equal(url, 'https://api.resend.com/emails');
  const body = JSON.parse(options.body);
  assert.deepEqual(body.to, ['alerts@example.invalid']);
  assert.doesNotMatch(body.html, /backend\/src|private-job|private-query-value|confidential-name/);
});
test('a missing key never substitutes a sample candidate answer', async (t) => {
  const { GeminiProvider } = await import('../backend/src/ai/gemini.js');
  const service = new GeminiProvider();
  service.apiKey = '';
  await assert.rejects(service.transcribeAudio(Buffer.from('test')), { code: 'ENOKEY' });
  service.apiKey = 'stub';
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  await assert.rejects(service.transcribeAudio(Buffer.from('test')), { code: 'EHTTP503' });
});
test('aborting the delay cancels recovery without replay', async (t) => {
  const stub = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  const ctrl = new AbortController();
  const p = resilientFetch('/jobs', { signal: ctrl.signal });
  await sleep(10);
  ctrl.abort();
  await assert.rejects(p, { name: 'AbortError' });
  assert.equal(stub.mock.calls.length, 1);
});
test('owner-only endpoints reject an unauthenticated request against the real router', async () => {
  const { adminRouter } = await import('../backend/src/admin/adminRoutes.js');
  const probe = express();
  probe.use('/api/admin', adminRouter);
  const listener = probe.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  try {
    const res = await fetch('http://127.0.0.1:' + listener.address().port + '/api/admin/incidents');
    assert.equal(res.status, 401);
  } finally {
    listener.close();
  }
});
