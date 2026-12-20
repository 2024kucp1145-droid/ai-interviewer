import { randomUUID } from 'node:crypto';
import { db } from '../db/database.js';
import { changeInterviewSession } from './sessionStore.js';

export const escapeReason = 'The browser reported Escape during the fullscreen interview.';

function history(row) {
  try {
    const logs =
      typeof row.proctor_logs === 'string' ? JSON.parse(row.proctor_logs) : row.proctor_logs;
    return Array.isArray(logs) ? logs : [];
  } catch {
    return [];
  }
}

export function recordProctorEvent(token, type) {
  return changeInterviewSession(token, async ({ interview, client, turns }) => {
    const exit = type === 'fullscreen_escape';
    if (exit && interview.state === 'disqualified')
      return { duplicate: true, reason: interview.disqualified_reason };
    if (interview.state !== 'in_progress') {
      throw Object.assign(new Error('Interview is not active.'), { status: 409 });
    }
    const warnings = Number(interview.proctor_warnings || 0) + (exit ? 0 : 1);
    const reason = exit
      ? escapeReason
      : type === 'fullscreen_interruption'
        ? 'Fullscreen interrupted. Cause unknown.'
        : 'Interview window lost focus. Cause unknown.';
    const logs = [
      ...history(interview),
      {
        type,
        reason,
        time: new Date().toISOString(),
        ...(exit ? {} : { warningNumber: warnings }),
      },
    ];
    const id = interview.id;
    const params = [warnings, JSON.stringify(logs), id];
    const turn = [
      'turn_' + randomUUID(),
      id,
      (turns.at(-1)?.idx || 0) + 1,
      'system',
      reason,
      'proctor',
      0,
    ];
    const report = [
      'rep_' + randomUUID(),
      id,
      JSON.stringify({
        candidate_verdict: 'DISQUALIFIED',
        recommendation: 'reject',
        overall_score: 0,
        disqualified: true,
        disqualified_reason: reason,
        overall_summary: reason,
        hiring_clarification: reason,
        red_flags: [reason],
        proctor_violations: logs,
        skills: [],
        question_evaluations: [],
        meta: { disqualified: true, warnings },
      }),
      'ai-proctor-v1',
    ];
    if (client) {
      await client.query(
        'UPDATE interviews SET proctor_warnings=$1, proctor_logs=$2 WHERE id=$3',
        params,
      );
      if (exit) {
        await client.query(
          "UPDATE interviews SET state='disqualified', disqualified_reason=$1, ended_at=NOW() WHERE id=$2",
          [reason, id],
        );
        await client.query(
          'INSERT INTO turns(id,interview_id,idx,role,text,skill,level) VALUES($1,$2,$3,$4,$5,$6,$7)',
          turn,
        );
        await client.query(
          'INSERT INTO reports(id,interview_id,json,model) VALUES($1,$2,$3,$4)',
          report,
        );
      }
    } else {
      db.transaction(() => {
        db.prepare('UPDATE interviews SET proctor_warnings=?, proctor_logs=? WHERE id=?').run(
          ...params,
        );
        if (exit) {
          db.prepare(
            "UPDATE interviews SET state='disqualified', disqualified_reason=?, ended_at=CURRENT_TIMESTAMP WHERE id=?",
          ).run(reason, id);
          db.prepare(
            'INSERT INTO turns(id,interview_id,idx,role,text,skill,level) VALUES(?,?,?,?,?,?,?)',
          ).run(...turn);
          db.prepare('INSERT INTO reports(id,interview_id,json,model) VALUES(?,?,?,?)').run(
            ...report,
          );
        }
      })();
    }
    return { reason, warnings, id };
  });
}
