import { db, isPostgresConfigured } from '../../db/database.js';
import { getPostgresPool } from '../../db/postgres.js';
import { withTimeout } from './timeout.js';
import { ensurePgJobsAndQBankSchema } from './jobs.js';

export async function persistCustomQuestionToPostgres(q) {
  if (!isPostgresConfigured() || !q?.id) return false;
  return withTimeout(
    (async () => {
      try {
        const pool = getPostgresPool();
        await ensurePgJobsAndQBankSchema(pool);
        await pool.query(
          `
        INSERT INTO org_question_bank (id, org_id, question, skill, category, difficulty, expected_answer, company_tag)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (id) DO UPDATE SET
          question = EXCLUDED.question,
          skill = EXCLUDED.skill,
          category = EXCLUDED.category,
          difficulty = EXCLUDED.difficulty,
          expected_answer = EXCLUDED.expected_answer,
          company_tag = EXCLUDED.company_tag
      `,
          [
            q.id,
            q.org_id,
            q.question,
            q.skill || '',
            q.category || '',
            q.difficulty || 'Medium',
            q.expected_answer || '',
            q.company_tag || '',
          ],
        );
        return true;
      } catch (err) {
        console.warn('⚠️ Postgres custom question persist notice:', err.message);
        return false;
      }
    })(),
    3500,
    false,
  );
}

export async function deleteCustomQuestionFromPostgres(id, orgId) {
  if (!isPostgresConfigured() || !id) return false;
  return withTimeout(
    (async () => {
      try {
        const pool = getPostgresPool();
        await ensurePgJobsAndQBankSchema(pool);
        await pool.query('DELETE FROM org_question_bank WHERE id = $1 AND org_id = $2', [
          id,
          orgId,
        ]);
        return true;
      } catch (err) {
        console.warn('⚠️ Postgres custom question delete notice:', err.message);
        return false;
      }
    })(),
    3500,
    false,
  );
}

export async function hydrateOrgCustomQuestionsFromPostgres(orgId) {
  if (!isPostgresConfigured() || !orgId) return 0;
  return withTimeout(
    (async () => {
      try {
        const pool = getPostgresPool();
        await ensurePgJobsAndQBankSchema(pool);
        const res = await pool.query(
          'SELECT * FROM org_question_bank WHERE org_id = $1 ORDER BY created_at DESC',
          [orgId],
        );
        if (!res.rows || res.rows.length === 0) return 0;
        const upsert = db.prepare(`
        INSERT INTO org_question_bank (id, org_id, question, skill, category, difficulty, expected_answer, company_tag)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          question = excluded.question,
          skill = excluded.skill,
          category = excluded.category,
          difficulty = excluded.difficulty,
          expected_answer = excluded.expected_answer,
          company_tag = excluded.company_tag
      `);
        db.transaction(() => {
          for (const q of res.rows) {
            upsert.run(
              q.id,
              q.org_id,
              q.question,
              q.skill || '',
              q.category || '',
              q.difficulty || 'Medium',
              q.expected_answer || '',
              q.company_tag || '',
            );
          }
        })();
        return res.rows.length;
      } catch (err) {
        console.warn('⚠️ Postgres custom questions hydration notice:', err.message);
        return 0;
      }
    })(),
    3500,
    0,
  );
}
