import notice from './notice.json' with { type: 'json' };
import { db } from '../db/database.js';
import { changeInterviewSession } from './sessionStore.js';

export function history(row) {
  const logs =
    typeof row.proctor_logs === 'string' ? JSON.parse(row.proctor_logs || '[]') : row.proctor_logs;
  return Array.isArray(logs) ? logs : [];
}
export const consentFor = (row) =>
  history(row).find(
    (e) => e?.type === 'consent' && e.version === notice.version && e.accepted === true,
  );

export function acceptNotice(token, body) {
  return changeInterviewSession(token, async ({ interview, client }) => {
    if (['disqualified', 'completed', 'report_ready'].includes(interview.state))
      throw Object.assign(new Error('Interview closed.'), { status: 409 });
    if (body?.accepted !== true || body.version !== notice.version)
      throw Object.assign(
        new Error(
          'Review the current interview notice and confirm your consent. Refresh if the notice changed.',
        ),
        { status: 400 },
      );
    const previous = consentFor(interview);
    if (previous && interview.state === 'in_progress')
      return { receipt: previous, duplicate: true };
    const receipt = {
      type: 'consent',
      accepted: true,
      version: notice.version,
      time: new Date().toISOString(),
      items: notice.items,
    };
    const logs = JSON.stringify([...history(interview), receipt]);
    const user = [receipt.time, receipt.version, interview.candidate_id];
    const params = [logs, receipt.time, interview.id];
    if (client) {
      await client.query(
        'UPDATE candidates SET consent_at=$1, consent_version=$2 WHERE id=$3',
        user,
      );
      await client.query(
        "UPDATE interviews SET proctor_logs=$1,state='in_progress',started_at=COALESCE(started_at,$2) WHERE id=$3",
        params,
      );
    } else {
      db.transaction(() => {
        db.prepare('UPDATE candidates SET consent_at=?, consent_version=? WHERE id=?').run(...user);
        db.prepare(
          "UPDATE interviews SET proctor_logs=?, state='in_progress',started_at=COALESCE(started_at,?) WHERE id=?",
        ).run(...params);
      })();
    }
    return { receipt, duplicate: false };
  });
}
