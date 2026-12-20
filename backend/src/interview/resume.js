import { db, isPostgresConfigured, pgQueryOne } from '../db/database.js';

// --- Candidate Interview Portal Endpoints ---
export async function resumeOnFile(interview) {
  if (interview.resume_text?.trim()) return true;
  if (!isPostgresConfigured()) return false;
  const row = await pgQueryOne('SELECT resume_text FROM candidates WHERE id = $1', [
    interview.candidate_id,
  ]);
  if (!row?.resume_text?.trim()) return false;
  db.prepare('UPDATE candidates SET resume_text = ? WHERE id = ?').run(
    row.resume_text,
    interview.candidate_id,
  );
  return true;
}
