// Run against a disposable local Postgres socket. The test creates its own schema.
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
Object.assign(process.env, {
  NODE_ENV: 'test',
  TEST_SQLITE_IN_MEMORY: '1',
  SQLITE_TEST_PATH: ':memory:',
  DATABASE_URL: '',
  PGPASSWORD: '',
});
const { commitCompletion } = await import('../backend/src/interview/completion.js');
const { savedReport } = await import('../backend/src/interview/sessionStore.js');
const host = process.env.TEST_PG_SOCKET;
assert.ok(host?.startsWith('/tmp/'), 'Provide a disposable local TEST_PG_SOCKET under /tmp');
const schema = 'qa_' + randomUUID().replaceAll('-', '');
const cfg = {
  host,
  port: Number(process.env.TEST_PG_PORT || 5432),
  user: process.env.USER,
  database: 'postgres',
  ssl: false,
};
const root = new pg.Client(cfg);
await root.connect();
await root.query('CREATE SCHEMA ' + schema);
const connect = async () => {
  const c = new pg.Client(cfg);
  await c.connect();
  await c.query('SET search_path TO ' + schema);
  return c;
};
const check = await connect();
try {
  await check.query(`
 CREATE TABLE organizations (id text PRIMARY KEY,included_interviews int);
 CREATE TABLE jobs (id text PRIMARY KEY,org_id text);
 CREATE TABLE candidates (id text PRIMARY KEY,org_id text);
 CREATE TABLE interviews (id text PRIMARY KEY,job_id text,candidate_id text,state text,ended_at timestamptz,dsa_result jsonb);
 CREATE TABLE reports (id text PRIMARY KEY,interview_id text UNIQUE,json jsonb,model text);
 CREATE TABLE usage_events(id varchar(64) PRIMARY KEY,org_id text,interview_id text,kind text,input_tokens integer,output_tokens integer,est_cost numeric);
 INSERT INTO organizations VALUES ('org',1),('other',2);
 INSERT INTO jobs VALUES ('job','org');
 INSERT INTO candidates VALUES ('same','org'),('other','other');
 INSERT INTO interviews SELECT id,'job','same','completed',NULL,NULL FROM (VALUES('first'),('second'),('third')) t(id);
 INSERT INTO interviews VALUES('cross','job','other','completed');
 `);
  const migration = fs
    .readFileSync(
      new URL('../backend/src/db/migrations/completion-ledger.sql', import.meta.url),
      'utf8',
    )
    .replaceAll('public', schema);
  const start = migration.indexOf('CREATE UNIQUE INDEX');
  for (let i = 0; i < 2; i++) {
    await check.query(migration.slice(0, start));
    await check.query(migration.slice(start));
  }
  const submit = async (id, disconnect = false) => {
    const c = await connect();
    try {
      await c.query('BEGIN');
      const row = (await c.query('SELECT * FROM interviews WHERE id=$1 FOR UPDATE', [id])).rows[0];
      const session = { interview: row, client: c };
      const cached = await savedReport(session);
      if (!cached)
        await commitCompletion(session, {
          report: { overall_score: 87 },
          model: 'test',
          code: '{"test":true}',
          usage: { inputTokens: 20, outputTokens: 15 },
        });
      if (disconnect) return;
      await c.query('COMMIT');
      return cached ? 'cached' : 'committed';
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      await c.end();
    }
  };
  const stats = async () =>
    (
      await check.query(
        `SELECT included_interviews,(SELECT count(*)::int FROM reports) AS reports,(SELECT count(*)::int FROM usage_events WHERE kind='interview_completed') AS receipts,(SELECT count(*)::int FROM interviews WHERE state='report_ready') AS done FROM organizations WHERE id='org'`,
      )
    ).rows[0];
  await assert.rejects(submit('cross'), { status: 409 });
  await submit('first', true);
  assert.deepEqual(await stats(), { included_interviews: 1, reports: 0, receipts: 0, done: 0 });
  const retries = await Promise.all(Array.from({ length: 5 }, () => submit('first')));
  assert.equal(retries.filter((x) => x === 'committed').length, 1);
  assert.equal(retries.filter((x) => x === 'cached').length, 4);
  assert.deepEqual(await stats(), { included_interviews: 0, reports: 1, receipts: 1, done: 1 });
  await assert.rejects(submit('second'), { status: 402 });
  await check.query("UPDATE organizations SET included_interviews=1 WHERE id='org'");
  const race = await Promise.allSettled(['second', 'third'].map((id) => submit(id)));
  assert.equal(race.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(race.find((x) => x.status === 'rejected').reason.status, 402);
  assert.deepEqual(await stats(), { included_interviews: 0, reports: 2, receipts: 2, done: 2 });
  assert.equal(
    (await check.query("SELECT included_interviews FROM organizations WHERE id='other'")).rows[0]
      .included_interviews,
    2,
  );
  console.log(
    'PASS PostgreSQL ledger migration twice, disconnect rollback, 5 concurrent retries, last credit race, exhausted balance, tenant isolation',
  );
} finally {
  await check.end();
  await root.query('DROP SCHEMA ' + schema + ' CASCADE');
  await root.end();
}
