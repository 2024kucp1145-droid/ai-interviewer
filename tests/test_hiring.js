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
  "INSERT INTO candidates(id,org_id,name,email) VALUES('person',?,'Sample','person@example.invalid')",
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
  for (const jwt of [owner, auth('other')])
    await request('/api/privacy/workspace', 200, { action: 'declare', age: 18 }, jwt);
  const publicLink = '/public/jobs/role';
  const toggle = '/jobs/role/hiring';
  assert.equal((await request(publicLink, 200)).id, 'role');
  await request(toggle, 401, { closed: true });
  await request(toggle, 404, { closed: true }, auth('other'));
  await request(toggle, 400, { closed: 'false' }, owner);
  await request(toggle, 200, { closed: true }, owner);
  await request(toggle, 200, { closed: true }, owner);
  assert.equal(
    (await request('/jobs', 200, undefined, owner)).find((j) => j.id === 'role').hiring_closed,
    1,
  );
  await request(publicLink, 410);
  await request(publicLink + '/start', 410, { email: 'test@example.invalid' });
  await request('/i/role', 410);
  await request('/i/invite_created', 410);
  await request('/i/invite_created/consent', 410, {});
  await request('/i/invite_in_progress/answer', 410, { answerText: 'answer' });
  await request('/i/invite_completed', 200);
  await request('/jobs/role/interviews', 410, { email: 'test@example.invalid' }, owner);
  assert.equal(db.prepare("SELECT count(*) n FROM interviews WHERE job_id='role'").get().n, 3);
  await request(toggle, 200, { closed: false }, owner);
  assert.equal((await request(publicLink, 200)).id, 'role');
  assert.equal((await request('/i/invite_created', 200)).job_id, 'role');
  assert.equal((await request('/i/invite_in_progress', 200)).state, 'in_progress');
  console.log(
    'PASS hiring controls, ownership, closed links, active sessions, retained results and same-link restart',
  );
} finally {
  server.close();
  server.closeAllConnections();
}
