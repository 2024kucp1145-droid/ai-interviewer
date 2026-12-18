import { db, isPostgresConfigured, pgQuery } from '../db/database.js';
import { withTransaction } from '../db/postgres.js';

export const teamRole = value => ['developer','administrator'].includes(value);
export const isOwnerEmail = email => Boolean(email && email === process.env.ADMIN_EMAIL?.trim().toLowerCase());

const schema = `CREATE TABLE IF NOT EXISTS admin_team (
  email TEXT PRIMARY KEY,
  permission TEXT NOT NULL CHECK (permission IN ('developer','administrator','revoked'))
)`;
let ready;
export async function prepareTeam() {
  if (!isPostgresConfigured()) {
    if (process.env.VERCEL) throw new Error('Durable team storage required');
    return;
  }
  await (ready ??= pgQuery(schema + '; ALTER TABLE admin_team ENABLE ROW LEVEL SECURITY')
    .catch(error => { ready = undefined; throw error; }));
}

function postgres(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => '$' + ++index);
}

export async function teamRows(sql, args = []) {
  await prepareTeam();
  return isPostgresConfigured() ? pgQuery(postgres(sql), args) : db.prepare(sql).all(...args);
}

// Keep invitation changes, membership updates and session invalidation atomic.
export async function teamWrite(steps) {
  await prepareTeam();
  const check = (required, count) => {
    if (required && !count) throw new Error('TEAM_CONFLICT');
  };
  if (isPostgresConfigured()) return withTransaction(async client => {
    for (const [sql,args,required] of steps) {
      const result = await client.query(postgres(sql),args);
      check(required,result.rowCount);
    }
  });
  db.transaction(() => {
    for (const [sql,args,required] of steps) check(required,db.prepare(sql).run(...args).changes);
  })();
}

export async function teamRoster() {
  const [admins, invites] = await Promise.all([
    teamRows(`SELECT u.id,u.email,u.full_name,u.admin_uid,u.approval_status,u.is_verified,t.permission
      FROM users u LEFT JOIN admin_team t ON t.email=u.email
      WHERE u.role='superadmin' ORDER BY u.full_name,u.email`),
    teamRows(`SELECT i.id,i.label AS email,i.created_at,t.permission FROM admin_invites i
      LEFT JOIN admin_team t ON t.email=i.label
      WHERE i.is_used=0 AND i.created_at > ${isPostgresConfigured() ? "NOW() - INTERVAL '48 hours'" : "datetime('now','-48 hours')"}
      AND NOT EXISTS (SELECT 1 FROM users WHERE email=i.label) ORDER BY i.created_at DESC`)
  ]);
  const owner = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const members = admins.filter(a => a.email !== owner);
  if (owner) members.unshift({email:owner,full_name:'Platform owner',permission:'owner',id:'owner'});
  return {success:true, admins:members, invites:invites.filter(i=>i.email && i.email!==owner), occupiedSeats:members.length, unlimited:true,maxSeats:null};
}

export async function changeMember(id, permission) {
  const [member] = await teamRows("SELECT email FROM users WHERE id=? AND role='superadmin'",[id]);
  if (!member || isOwnerEmail(member.email)) return false;
  const {email} = member;
  await teamWrite([
    [`INSERT INTO admin_team(email,permission) VALUES(?,?)
      ON CONFLICT(email) DO UPDATE SET permission=excluded.permission`,[email,permission]],
    ["UPDATE admin_access SET attempts=5,session_id=NULL,code_hash=NULL WHERE email=?",[email]],
    ["UPDATE admin_invites SET is_used=1 WHERE label=? AND is_used=0",[email]]
  ]);
  return true;
}
