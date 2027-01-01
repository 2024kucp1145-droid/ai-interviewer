import { randomUUID } from 'node:crypto';
import { db } from '../db/database.js';
import { runSql } from './studioStore.js';

function failed(status, message) {
  throw Object.assign(new Error(message), { status });
}
const closed = () => failed(409, 'This interview has changed. Refresh and try again.');
const empty = () =>
  failed(
    402,
    'No interview credits remain. Ask the recruiter to add a credit, then retry submission.',
  );

// Derive the payer from the locked interview. Never accept a client-supplied organization.
export async function completionOwner({ interview, client }) {
  if (!['completed', 'in_progress'].includes(interview.state)) closed();
  const [row] = await runSql(
    client,
    `SELECT o.id,o.included_interviews FROM interviews i
 JOIN jobs j ON j.id=i.job_id JOIN candidates c ON c.id=i.candidate_id AND c.org_id=j.org_id
 JOIN organizations o ON o.id=j.org_id WHERE i.id=?`,
    [interview.id],
  );
  if (!row) closed();
  if (!(row.included_interviews > 0)) empty();
  return row.id;
}

// PostgreSQL runs inside changeInterviewSession's transaction with the interview
// row locked. SQLite must not yield between these writes (including Studio's checkpoint).
export async function commitCompletion(session, { report, model, usage, studioWrite, code }) {
  const {
    interview: { id },
    client,
  } = session;
  const org = await completionOwner(session);
  const steps = [
    [
      `UPDATE interviews SET state='report_ready',ended_at=COALESCE(ended_at,CURRENT_TIMESTAMP),dsa_result=COALESCE(?,dsa_result)
   WHERE id=? AND state IN ('in_progress','completed') AND job_id IN (SELECT id FROM jobs WHERE org_id=?) RETURNING id`,
      [code ?? null, id, org],
    ],
    [
      'INSERT INTO reports(id,interview_id,json,model) VALUES(?,?,?,?) RETURNING id',
      ['rep_' + randomUUID(), id, JSON.stringify(report), model],
    ],
    [
      "INSERT INTO usage_events(id,org_id,interview_id,kind) VALUES(?,?,?,'interview_completed') RETURNING id",
      ['completion_' + id, org, id],
    ],
  ];
  if (studioWrite) steps.push(studioWrite);
  if (usage) {
    const input = usage.inputTokens || 0,
      output = usage.outputTokens || 0;
    steps.push([
      "INSERT INTO usage_events(id,org_id,interview_id,kind,input_tokens,output_tokens,est_cost) VALUES(?,?,?,'report_gen',?,?,?) RETURNING id",
      ['usage_' + randomUUID(), org, id, input, output, (25 * input + 200 * output) / 1000000],
    ]);
  }
  // Concurrent submissions for different interviews may race for the last credit.
  steps.push([
    'UPDATE organizations SET included_interviews=included_interviews-1 WHERE id=? AND included_interviews>0 RETURNING id',
    [org],
    empty,
  ]);
  if (client) {
    for (const [sql, args, fail = closed] of steps)
      if (!(await runSql(client, sql, args)).length) fail();
  } else {
    db.transaction(() => {
      for (const [sql, args, fail = closed] of steps) if (!db.prepare(sql).get(...args)) fail();
    }).immediate();
  }
}
