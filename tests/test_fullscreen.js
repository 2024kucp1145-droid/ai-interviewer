import { randomBytes as securityRandom } from 'node:crypto';
process.env.JWT_SECRET = securityRandom(32).toString('hex');
process.env.ENCRYPTION_MASTER_KEY = securityRandom(32).toString('hex');
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

Object.assign(process.env, {
  NODE_ENV: 'test',
  SQLITE_TEST_PATH: ':memory:',
  VERCEL: '1',
  DATABASE_URL: '',
  PGPASSWORD: '',
  GEMINI_API_KEY: '',
});
const { db, isPostgresConfigured } = await import('../backend/src/db/database.js');
assert.equal(db.name, ':memory:');
assert.equal(isPostgresConfigured(), false);
const { default: app } = await import('../backend/src/server.js');
// Use the isolated SQLite store for the consent fixture after suppressing auto-listen.
delete process.env.VERCEL;

const { signToken } = await import('../backend/src/auth/auth.js');
const org = 'hiring_test';
const auth = (org_id) =>
  signToken({
    id: 'user_' + org_id,
    org_id,
    email: org_id + '@example.invalid',
    role: 'recruiter',
  });
for (const id of [org, 'other'])
  db.prepare(
    "INSERT INTO users(id,org_id,email,full_name,password_hash,role,is_verified,approval_status) VALUES(?,?,?,'Test','fixture','recruiter',1,'approved')",
  ).run('user_' + id, id, id + '@example.invalid');
const owner = auth(org);
db.prepare(
  "INSERT INTO jobs(id,org_id,title,jd_text,skills) VALUES('role',?,'Developer','Build APIs','SQL')",
).run(org);
db.prepare(
  "INSERT INTO candidates(id,org_id,name,email,resume_text) VALUES('person',?,'Sample','person@example.invalid','Test resume')",
).run(org);
for (const state of ['created', 'in_progress', 'completed']) {
  db.prepare(
    "INSERT INTO interviews(id,job_id,candidate_id,state,token_hash) VALUES(?,'role','person',?,?)",
  ).run(
    'id_' + state,
    state,
    createHash('sha256')
      .update('invite_' + state)
      .digest('hex'),
  );
}
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
async function request(path, status, body, token) {
  const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
    method: body ? (path.endsWith('/hiring') ? 'PATCH' : 'POST') : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(response.status, status, path + ' ' + (result.error || ''));
  if (status === 410) assert.equal(result.code, 'HIRING_CLOSED');
  return result;
}
try {
  await request('/api/privacy/candidate', 200, {
    invitation: 'invite_created',
    action: 'declare',
    age: 18,
  });
  for (const token of [owner, auth('other')])
    await request('/api/privacy/workspace', 200, { action: 'declare', age: 18 }, token);
  const path = '/i/invite_in_progress';
  const accepted = { accepted: true, version: 'interview-v2' };
  await request('/i/invite_created/answer', 403, { answerText: null });
  await request('/i/invite_created/consent', 400, {});
  await request('/i/invite_created/consent', 400, { ...accepted, accepted: false });
  await request('/i/invite_created/consent', 400, { ...accepted, version: 'stale' });
  const escape = { type: 'fullscreen_escape' };
  await request('/i/invite_created/disqualify', 409, escape);
  await request('/i/invite_completed/disqualify', 409, escape);
  const receipts = await Promise.all(
    [1, 2].map(() => request('/i/invite_created/consent', 200, accepted)),
  );
  assert.equal(receipts[0].consent.time, receipts[1].consent.time);
  assert.equal(receipts[0].consent.items.length, 5);
  assert.equal((await request('/i/invite_created', 200)).consentAccepted, true);
  assert.equal((await request(path, 200)).consentAccepted, false);
  await request(path + '/consent', 200, accepted);
  await request(path + '/snapshot', 403, {});
  await request(path + '/disqualify', 400, { type: 'focus_interruption' });
  await request(path + '/proctor-event', 400, escape);
  for (const [type, reportedReason] of [
    ['microphone_interruption', 'call'],
    ['fullscreen_interruption', 'browser'],
    ['tab_switch', undefined],
  ]) {
    const eventId = crypto.randomUUID();
    await request(path + '/proctor-event', 200, { type, eventId });
    await request(path + '/proctor-event', 200, { type, eventId, reportedReason });
    await request(path + '/proctor-event', 200, { type, eventId, reportedReason });
  }
  const events = () =>
    JSON.parse(
      db.prepare('SELECT proctor_logs FROM interviews WHERE id=?').get('id_in_progress')
        .proctor_logs,
    );
  assert.deepEqual(
    events().map((e) => e.type),
    ['consent', 'microphone_interruption', 'fullscreen_interruption', 'tab_switch'],
  );
  assert.deepEqual(
    events()
      .slice(1)
      .map((e) => e.reportedReason),
    ['call', 'browser', undefined],
  );
  assert.ok(
    events()
      .slice(1)
      .every((e) => e.action === 'warning' && e.reason && Date.parse(e.time)),
  );
  await request(path + '/proctor-event', 400, { type: 'tab_switch', reportedReason: 'unknown' });

  const before = await request(path, 200);
  assert.equal(before.state, 'in_progress');
  assert.equal(before.proctor_warnings, 3);
  await Promise.all([
    request(path + '/disqualify', 200, escape),
    request(path + '/disqualify', 200, escape),
  ]);
  const after = await request(path, 200);
  const reportPath = '/interviews/id_in_progress/report';
  await request(reportPath, 404, undefined, auth('other'));
  const dossier = await request(reportPath, 200, undefined, owner);
  assert.deepEqual(dossier.interview.proctor_logs, events());
  assert.equal(events().at(-1).action, 'disqualified');
  assert.equal(events().at(-1).type, 'fullscreen_escape');
  assert.equal(after.state, 'disqualified');
  assert.match(after.disqualified_reason, /Escape/);
  assert.equal(after.turns.filter((turn) => turn.role === 'system').length, 1);
  const report = db.prepare('SELECT json FROM reports WHERE interview_id=?').get('id_in_progress');
  assert.equal(JSON.parse(report.json).proctor_violations.length, 4);
  await request(path + '/answer', 409, { answerText: 'retry' });
  await request(path + '/consent', 409, {});
  await request(path + '/finish', 409, {});
  assert.equal((await request('/i/invite_completed', 200)).state, 'completed');
  console.log('PASS warnings, terminal state, duplicate Escape, saved report and blocked re-entry');
} finally {
  server.close();
  server.closeAllConnections();
}
