import { randomBytes as securityRandom } from 'node:crypto';
process.env.JWT_SECRET = securityRandom(32).toString('hex');
process.env.ENCRYPTION_MASTER_KEY = securityRandom(32).toString('hex');
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

Object.assign(process.env, {
  NODE_ENV: 'test',
  SQLITE_TEST_PATH: ':memory:',
  VERCEL: '1',
  DATABASE_URL: '',
  PGPASSWORD: '',
  JWT_SECRET: randomUUID(),
  EMAIL_PROVIDER: 'resend',
  RESEND_API_KEY: 'fake-for-tests',
  DIDIT_API_KEY: '',
  DIDIT_WORKFLOW_ID: 'workflow',
  PUBLIC_APP_URL: 'https://example.invalid',
});
const { default: app } = await import('../backend/src/server.js');
delete process.env.VERCEL;
const { db, isPostgresConfigured } = await import('../backend/src/db/database.js');
assert.equal(db.name, ':memory:');
assert.equal(isPostgresConfigured(), false);
const { digest } = await import('../backend/src/privacy/store.js');
const { signToken } = await import('../backend/src/auth/auth.js');
const { sendPlatformEmail } = await import('../backend/src/services/notifications/emailService.js');
const { decision } = await import('../backend/src/privacy/didit.js');
const realFetch = global.fetch;
let payload, verification;
const sent = [];
global.fetch = async (url, opts) => {
  if (String(url).startsWith('https://api.resend.com/')) {
    sent.push(JSON.parse(opts.body));
    return Response.json({ id: 'mock' });
  }
  if (String(url).startsWith('https://verification.didit.me/')) {
    if (opts.method === 'POST') {
      payload = JSON.parse(opts.body);
      return Response.json({ session_id: 'demo-12345678', url: 'https://verify.didit.me/mock' });
    }
    return Response.json(verification);
  }
  throw Error('Unexpected external request');
};
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
db.prepare(
  "INSERT INTO users(id,org_id,email,full_name,password_hash,role,is_verified,approval_status) VALUES('user-example','org_default','recruiter@example.test','Test','fixture','owner',1,'approved')",
).run();
const token = signToken({
  id: 'user-example',
  org_id: 'org_default',
  email: 'recruiter@example.test',
  role: 'owner',
});
async function call(path, body, status = 200, auth = false) {
  const r = await realFetch(base + path, {
    method: body ? 'POST' : 'GET',
    redirect: 'manual',
    headers: {
      'content-type': 'application/json',
      ...(auth ? { authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.text();
  assert.equal(r.status, status, path + ' ' + data.slice(0, 110));
  return r.headers.get('content-type')?.includes('json') ? JSON.parse(data) : data;
}
try {
  const send = (optional) =>
    sendPlatformEmail({
      to: 'PERSON@example.test',
      subject: 'Sample',
      html: '<body>Test</body>',
      optional,
    });
  assert((await send(true)).sent);
  assert(sent[0].html.includes('Unsubscribe</a>'));
  const url = new URL(sent[0].headers['List-Unsubscribe'].slice(1, -1));
  assert(!url.pathname.includes('PERSON'));
  await call(url.pathname);
  assert((await send(true)).sent);
  for (let i = 0; i < 2; i++) await call(url.pathname, { 'List-Unsubscribe': 'One-Click' });
  assert.equal((await send(true)).provider, 'suppressed');
  assert((await send(false)).sent);
  assert.equal(sent.length, 3);
  assert(sent[2].html.includes('Unsubscribe</a>'));
  await call('/api/privacy/preferences', { email: 'person@example.test' });
  assert(sent.at(-1).html.includes(url.pathname));
  console.log('PASS unsubscribe, link scanner, duplicate POST and essential email');
  const workspace = (body, status) => call('/api/privacy/workspace', body, status, true);
  await call('/jobs', null, 403, true);
  assert.equal((await workspace({})).state, 'required');
  for (const age of [-1, 0, '18', 17.5, 999]) await workspace({ age, action: 'declare' }, 400);
  assert.equal((await workspace({ age: 18, action: 'declare' })).state, 'allowed');
  assert.equal((await workspace({})).state, 'allowed');
  await call('/jobs', null, 200, true);
  console.log('PASS age validation, 18 boundary, saved recruiter access');
  db.prepare(
    "INSERT INTO candidates(id,org_id,name,email) VALUES('cand-age','org_default','Test','child@example.test')",
  ).run();
  db.prepare(
    "INSERT INTO interviews(id,job_id,candidate_id,token_hash,state) VALUES('interview-age','job_python_starter','cand-age',?,'created')",
  ).run(digest('invite-age'));
  const candidate = (body, status) =>
    call('/api/privacy/candidate', { invitation: 'invite-age', ...body }, status);
  assert.equal((await call('/i/invite-age')).ageRequired, true);
  await call('/i/invite-age/consent', {}, 403);
  await call('/i/invite-age/answer', {}, 403);
  assert.equal((await candidate({ age: 17, action: 'declare' })).state, 'unconfigured');
  process.env.DIDIT_API_KEY = 'mock-key';
  assert.equal((await candidate({ age: 18, action: 'declare' })).state, 'minor');
  await candidate({ action: 'request', parentEmail: 'child@example.test' }, 400);
  assert.equal(
    (await candidate({ action: 'request', parentEmail: 'guardian@example.test' })).state,
    'pending',
  );
  const parent = new URL(sent.at(-1).html.match(/href="([^"]+\/parent\/[^"]+)"/)[1]).pathname;
  await call(parent);
  await call(parent, { choice: 'approve' }, 400);
  await call(parent, { choice: 'approve', confirm: 'yes' }, 303);
  await call(parent, { choice: 'approve', confirm: 'yes' }, 410);
  await call('/api/privacy/return?status=Approved');
  await call('/i/invite-age/consent', {}, 403);
  const ok = { status: 'Approved' };
  verification = {
    ...ok,
    session_id: 'demo-12345678',
    environment: 'live',
    workflow_id: 'workflow',
    vendor_data: 'wrong',
    id_verifications: [{ ...ok, date_of_birth: '1990-05-05' }],
    face_matches: [ok],
    liveness_checks: [ok],
  };
  await candidate({ action: 'check' }, 409);
  verification.vendor_data = payload.vendor_data;
  const row = db.prepare("SELECT * FROM flexhire_age WHERE state='verifying'").get();
  verification.id_verifications[0].date_of_birth = '2020-05-05';
  assert.equal(await decision(row), 'failed');
  verification.id_verifications[0].date_of_birth = '1990-05-05';
  verification.liveness_checks = [];
  assert.equal(await decision(row), 'invalid');
  verification.liveness_checks = [ok];
  assert.equal((await candidate({ action: 'check' })).state, 'allowed');
  assert.equal((await candidate({})).state, 'allowed');
  assert.equal((await call('/i/invite-age')).ageRequired, undefined);
  console.log('PASS minor lock, parent approval, one-time link, Didit decision and access');
  const application = {
    jobId: 'job_python_starter',
    nonce: randomUUID(),
    email: 'new@example.test',
  };
  const start = '/public/jobs/job_python_starter/start';
  const body = { name: 'New', email: application.email, ageNonce: application.nonce };
  await call(start, body, 403);
  await call('/api/privacy/registration', { ...application, action: 'declare', age: 20 });
  await call(start, { ...body, email: 'different@example.test' }, 403);
  const created = await call(start, body);
  assert(created.token);
  assert.equal((await call('/i/' + created.token)).ageRequired, undefined);
  await call(start, body, 403);
  for (const outcome of ['decline', 'expired']) {
    const appData = { ...application, nonce: randomUUID() };
    await call('/api/privacy/registration', { ...appData, age: 16, action: 'declare' });
    await call('/api/privacy/registration', {
      ...appData,
      action: 'request',
      parentEmail: 'parent@example.test',
    });
    const link = new URL(sent.at(-1).html.match(/href="([^"]+\/parent\/[^"]+)"/)[1]).pathname;
    if (outcome === 'decline') {
      await call(link, { choice: 'decline' });
      assert.equal(
        (await call('/api/privacy/registration', { ...appData, age: 19, action: 'declare' })).state,
        'declined',
      );
    } else db.prepare("UPDATE flexhire_age SET expires=0 WHERE state='pending'").run();
    await call(link, { choice: 'approve', confirm: 'yes' }, 410);
    await call(start, { ...body, ageNonce: appData.nonce }, 403);
  }
  console.log('PASS decline and expired links');
  console.log('PASS public registration, email binding and one-time claim');
} finally {
  global.fetch = realFetch;
  server.close();
  db.close();
}
