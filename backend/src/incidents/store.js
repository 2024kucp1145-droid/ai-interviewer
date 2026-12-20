import { adminStore as sql } from '../db/adminStore.js';
import { isPostgresConfigured, getPostgresPool, db } from '../db/database.js';
import { describe } from './catalog.js';
let ready;
const table = 'flexhire_incidents';
async function create() {
  const ddl = `CREATE TABLE IF NOT EXISTS ${table} (
 id TEXT PRIMARY KEY, opened TEXT NOT NULL, updated TEXT NOT NULL,
 kind TEXT NOT NULL, area TEXT NOT NULL, route TEXT NOT NULL, http INTEGER,
 org_id TEXT, location TEXT, state TEXT NOT NULL, action TEXT, scope TEXT,
 actor TEXT, release_id TEXT, email TEXT NOT NULL, whatsapp TEXT NOT NULL
 );
 CREATE INDEX IF NOT EXISTS incidents_opened_idx ON ${table}(opened DESC,id DESC);`;
  const binding = `CREATE TABLE IF NOT EXISTS flexhire_telegram (
    bot TEXT PRIMARY KEY, chat TEXT NOT NULL, title TEXT NOT NULL
  );`;
  if (isPostgresConfigured()) {
    await getPostgresPool().query(
      ddl +
        binding +
        `
 ALTER TABLE flexhire_telegram ENABLE ROW LEVEL SECURITY;
 ALTER TABLE flexhire_incidents ENABLE ROW LEVEL SECURITY;
 ALTER TABLE flexhire_incidents ADD COLUMN IF NOT EXISTS telegram TEXT NOT NULL DEFAULT 'unconfigured';`,
    );
  } else if (!process.env.VERCEL) {
    db.exec(ddl + binding);
    if (
      !db
        .prepare('PRAGMA table_info(flexhire_incidents)')
        .all()
        .some((c) => c.name === 'telegram')
    )
      db.exec(
        "ALTER TABLE flexhire_incidents ADD COLUMN telegram TEXT NOT NULL DEFAULT 'unconfigured'",
      );
  } else throw new Error('Durable incident storage required');
}
export async function init() {
  ready ??= create().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}
export async function save(row) {
  await init();
  const keys = [
    'id',
    'opened',
    'updated',
    'kind',
    'area',
    'route',
    'http',
    'org_id',
    'location',
    'state',
    'action',
    'scope',
    'release_id',
    'email',
    'whatsapp',
    'telegram',
  ];
  await sql.run(
    'INSERT INTO ' +
      table +
      ' (' +
      keys.join(',') +
      ') VALUES (' +
      keys.map(() => '?').join(',') +
      ') ON CONFLICT(id) DO NOTHING',
    ...keys.map((k) => (k === 'whatsapp' ? 'unconfigured' : (row[k] ?? null))),
  );
}
function display(row) {
  if (!row) return null;
  const { scope, location, whatsapp, ...info } = row;
  return { ...info, ...describe(row.kind), location: location ? JSON.parse(location) : null };
}
const select =
  'SELECT i.*,o.name AS org_name FROM ' + table + ' i LEFT JOIN organizations o ON o.id=i.org_id ';
export async function get(id) {
  await init();
  return display(await sql.get(select + 'WHERE i.id=?', id));
}
export async function list(before, filter) {
  await init();
  const where =
    {
      open: "i.state IN ('open','investigating')",
      resolved: "i.state IN ('auto','resolved')",
      auto: "i.state='auto'",
      all: '1=1',
    }[filter] || '1=1';
  const params = before ? [before.opened, before.opened, before.id] : [];
  const rows = await sql.all(
    select +
      'WHERE ' +
      where +
      (before ? ' AND (i.opened<? OR (i.opened=? AND i.id<?))' : '') +
      ' ORDER BY i.opened DESC,i.id DESC LIMIT 51',
    ...params,
  );
  const last = rows[49];
  const count = await sql.get(
    'SELECT COUNT(*) AS active FROM ' + table + " WHERE state IN ('open','investigating')",
  );
  return {
    items: rows.slice(0, 50).map(display),
    active: Number(count.active),
    cursor: rows.length > 50 ? last.opened + '|' + last.id : null,
  };
}
export async function recover(id, scope) {
  await init();
  const now = Date.now();
  return sql.run(
    'UPDATE ' +
      table +
      " SET state='auto',action=?,updated=? WHERE id=? AND scope=? AND state='open' AND opened>=?",
    'Read succeeded on retry',
    new Date(now).toISOString(),
    id,
    scope,
    new Date(now - 60000).toISOString(),
  );
}
export async function change(id, state, actor, action) {
  await init();
  return sql.run(
    'UPDATE ' +
      table +
      " SET state=?,actor=?,action=?,updated=? WHERE id=? AND state IN ('open','investigating')",
    state,
    actor,
    action,
    new Date().toISOString(),
    id,
  );
}
export async function delivery(id, channel, status, previous) {
  if (!['email', 'telegram'].includes(channel)) throw new Error('Invalid channel');
  return sql.run(
    'UPDATE ' + table + ' SET ' + channel + '=? WHERE id=? AND ' + channel + '=?',
    status,
    id,
    previous,
  );
}
