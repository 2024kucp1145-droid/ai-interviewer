import crypto from 'node:crypto';

// Return a transaction step so an access change cannot commit without its audit event.
export function audit(action, actor, target, permission = null, previous = null) {
  return [
    `INSERT INTO platform_activities(id,action,actor_type,actor_email,entity_type,details)
    VALUES(?,?,'admin',?,'admin_security',?)`,
    [crypto.randomUUID(), action, actor, JSON.stringify({ target, permission, previous })],
  ];
}

import { db, isPostgresConfigured, pgQuery } from '../db/database.js';
import { writeBatch } from '../db/adminStore.js';

export const teamRole = (value) => ['developer', 'administrator'].includes(value);
export const isOwnerEmail = (email) =>
  Boolean(email && email === process.env.ADMIN_EMAIL?.trim().toLowerCase());

// A verified founder can use the admin workspace without changing the recruiter role.
export const adminSeatCondition = `(role = 'superadmin' OR
 (role = 'recruiter' AND email = ? AND is_verified=1 AND approval_status='approved'))`;
export const ownerAddress = () => process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;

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
  await (ready ??= pgQuery(schema + '; ALTER TABLE admin_team ENABLE ROW LEVEL SECURITY').catch(
    (error) => {
      ready = undefined;
      throw error;
    },
  ));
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
  return writeBatch(steps);
}

export async function teamRoster() {
  const [admins, invites] = await Promise.all([
    teamRows(`SELECT u.id,u.email,u.full_name,u.admin_uid,u.approval_status,u.is_verified,t.permission
      FROM users u LEFT JOIN admin_team t ON t.email=u.email
      WHERE u.role='superadmin' ORDER BY u.full_name,u.email`),
    teamRows(`SELECT i.id,i.label AS email,i.created_at,t.permission FROM admin_invites i
      LEFT JOIN admin_team t ON t.email=i.label
      WHERE i.is_used=0 AND i.created_at > ${isPostgresConfigured() ? "NOW() - INTERVAL '48 hours'" : "datetime('now','-48 hours')"}
      AND NOT EXISTS (SELECT 1 FROM users WHERE email=i.label) ORDER BY i.created_at DESC`),
  ]);
  const owner = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const members = admins.filter((a) => a.email !== owner);
  if (owner)
    members.unshift({
      email: owner,
      full_name: 'Platform owner',
      permission: 'owner',
      id: 'owner',
    });
  return {
    success: true,
    admins: members,
    invites: invites.filter((i) => i.email && i.email !== owner),
    occupiedSeats: members.length,
    unlimited: true,
    maxSeats: null,
  };
}

export async function changeMember(id, permission, actor = 'system') {
  const [member] = await teamRows(
    "SELECT email,(SELECT permission FROM admin_team WHERE email=users.email) AS previous FROM users WHERE id=? AND role='superadmin'",
    [id],
  );
  if (!member || isOwnerEmail(member.email)) return false;
  const { email } = member;
  await teamWrite([
    [
      `INSERT INTO admin_team(email,permission) VALUES(?,?)
      ON CONFLICT(email) DO UPDATE SET permission=excluded.permission`,
      [email, permission],
    ],
    audit(
      permission === 'revoked'
        ? 'ACCESS_REVOKED'
        : member.previous === 'revoked'
          ? 'ACCESS_RESTORED'
          : 'ROLE_CHANGED',
      actor,
      email,
      permission,
      member.previous,
    ),
    ['UPDATE admin_access SET attempts=5,session_id=NULL,code_hash=NULL WHERE email=?', [email]],
    ['UPDATE admin_invites SET is_used=1 WHERE label=? AND is_used=0', [email]],
  ]);
  return true;
}
