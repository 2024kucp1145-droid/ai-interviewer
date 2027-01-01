import { db, isPostgresConfigured, pgExecute, pgQuery, pgQueryOne } from '../db/database.js';

// Older Vercel instances can hold stale SQLite copies. Read this switch from
// the authoritative database, independently of template hydration/upserts.
let migration;
async function ensureColumn() {
  if (!isPostgresConfigured()) return;
  migration ??= (async () => {
    const column = await pgQueryOne(
      "SELECT 1 FROM pg_attribute WHERE attrelid = 'jobs'::regclass AND attname = 'hiring_closed' AND NOT attisdropped",
    );
    if (!column)
      await pgExecute(
        'ALTER TABLE jobs ADD COLUMN IF NOT EXISTS hiring_closed INTEGER NOT NULL DEFAULT 0',
      );
  })().catch((error) => {
    migration = undefined;
    throw error;
  });
  await migration;
}

export async function closedJobs(orgId) {
  await ensureColumn();
  const rows = isPostgresConfigured()
    ? await pgQuery('SELECT id FROM jobs WHERE org_id=$1 AND hiring_closed=1', [orgId])
    : db.prepare('SELECT id FROM jobs WHERE org_id=? AND hiring_closed=1').all(orgId);
  return new Set(rows.map((row) => row.id));
}

export async function changeHiring(req, res) {
  if (!req.user?.id || !req.user.org_id || req.user.type)
    return res.status(403).json({ error: 'Workspace sign-in required.' });
  const closed = req.body?.closed;
  if (typeof closed !== 'boolean')
    return res.status(400).json({ error: 'Choose a hiring status.' });
  if (process.env.VERCEL && !isPostgresConfigured() && process.env.NODE_ENV !== 'test') {
    return res.status(503).json({ error: 'Persistent storage is unavailable. Please retry.' });
  }
  try {
    await ensureColumn();
    const args = [Number(closed), req.params.id, req.user.org_id];
    const changed = isPostgresConfigured()
      ? await pgExecute('UPDATE jobs SET hiring_closed=$1 WHERE id=$2 AND org_id=$3', args)
      : db.prepare('UPDATE jobs SET hiring_closed=? WHERE id=? AND org_id=?').run(...args).changes;
    if (!changed) return res.status(404).json({ error: 'Interview not found.' });
    return res.json({ id: req.params.id, hiring_closed: Number(closed) });
  } catch {
    return res.status(503).json({ error: 'Could not save hiring status. Refresh and try again.' });
  }
}

async function readHiringRow(jobId) {
  if (!isPostgresConfigured()) {
    return db.prepare('SELECT hiring_closed FROM jobs WHERE id=?').get(jobId);
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await ensureColumn();
      return await pgQueryOne('SELECT hiring_closed FROM jobs WHERE id=$1', [jobId]);
    } catch (err) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      const localRow = db.prepare('SELECT hiring_closed FROM jobs WHERE id=?').get(jobId);
      if (localRow) return localRow;
      throw err;
    }
  }
  return null;
}

export async function hiringBlocked(res, jobId) {
  res.set('Cache-Control', 'no-store');
  try {
    const row = await readHiringRow(jobId);
    if (!row) {
      res.status(404).json({ error: 'Interview unavailable.' });
      return true;
    }
    if (!Number(row.hiring_closed)) return false;
    res.status(410).json({
      code: 'HIRING_CLOSED',
      error: 'Hiring for this role is closed. Thank you for your interest.',
    });
  } catch {
    res.status(503).json({ error: 'Could not verify hiring status. Please try again.' });
  }
  return true;
}
