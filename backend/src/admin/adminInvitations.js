import { teamWrite, teamRole, audit, teamRows } from './adminTeam.js';
import crypto from 'node:crypto';
import { db, isPostgresConfigured } from '../db/database.js';
import { getPostgresPool } from '../db/postgres.js';

const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');
const pg = isPostgresConfigured;
const active =
  "code_hash = ? AND label = ? AND is_used = 0 AND created_at > datetime('now','-48 hours')";
const activePg =
  "code_hash = $1 AND label = $2 AND is_used = 0 AND created_at > NOW() - INTERVAL '48 hours'";
let ready;
async function prepareInvites() {
  if (pg())
    await (ready ??= getPostgresPool()
      .query('ALTER TABLE admin_invites ENABLE ROW LEVEL SECURITY')
      .catch((err) => {
        ready = undefined;
        throw err;
      }));
}

export async function createInvitation(
  email,
  issuer,
  { emailCode = false, permission = null, actor = issuer } = {},
) {
  await prepareInvites();
  const token = emailCode
    ? crypto.randomBytes(8).toString('hex').toUpperCase().match(/.{4}/g).join('-')
    : crypto.randomBytes(32).toString('hex');
  const values = [crypto.randomUUID(), digest(token), email, issuer];
  if (permission !== null && !teamRole(permission)) throw new Error('Invalid role');
  await teamWrite([
    ['UPDATE admin_invites SET is_used=1 WHERE label=? AND is_used=0', [email]],
    [
      `INSERT INTO admin_invites(id,code_hash,label,created_by)
       SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE email=?)`,
      [...values, email],
      true,
    ],
    audit('INVITE_CREATED', actor, email, permission),
    ...(permission
      ? [
          [
            `INSERT INTO admin_team(email,permission) VALUES(?,?)
       ON CONFLICT(email) DO UPDATE SET permission=excluded.permission`,
            [email, permission],
          ],
        ]
      : []),
  ]);
  return token;
}

export async function cancelUndelivered(token) {
  const [invite] = await teamRows('SELECT label FROM admin_invites WHERE code_hash=?', [
    digest(token),
  ]);
  if (invite)
    await teamWrite([
      ['UPDATE admin_invites SET is_used=1 WHERE code_hash=? AND is_used=0', [digest(token)], true],
      audit('INVITE_DELIVERY_FAILED', 'system', invite.label),
    ]);
}

function normalizeCode(token) {
  if (typeof token !== 'string' || token.length > 128) return '';
  const raw = token.trim();
  const short = raw.replace(/[\s\u2010-\u2015-]/g, '');
  if (/^[a-f0-9]{16}$/i.test(short)) return short.toUpperCase().match(/.{4}/g).join('-');
  return raw;
}
export async function validInvitation(token, email) {
  token = normalizeCode(token);
  if (typeof token !== 'string' || !/^(?:[a-f0-9]{64}|[A-F0-9]{4}(?:-[A-F0-9]{4}){3})$/.test(token))
    return false;
  await prepareInvites();
  const values = [digest(token), email];
  const sql = 'SELECT id FROM admin_invites WHERE ';
  return pg()
    ? Boolean((await getPostgresPool().query(sql + activePg, values)).rowCount)
    : Boolean(db.prepare(sql + active).get(...values));
}

export async function registerInvitedAdmin(token, values) {
  const [id, org, name, phone, email, password, uid] = values;
  const condition = pg() ? activePg.replace(/\$[12]/g, '?') : active;
  await teamWrite([
    [
      'UPDATE admin_invites SET is_used=1,used_by=? WHERE ' + condition,
      [id, digest(normalizeCode(token)), email],
      true,
    ],
    [
      "INSERT INTO organizations(id,name) VALUES (?,'Platform Operations') ON CONFLICT(id) DO NOTHING",
      [org],
    ],
    [
      `INSERT INTO users(id,org_id,full_name,phone,email,password_hash,admin_uid,role,is_verified,approval_status,last_login_at)
      VALUES (?,?,?,?,?,?,?,'superadmin',1,'approved',CURRENT_TIMESTAMP)`,
      values,
    ],
    audit('INVITE_ACCEPTED', email, email),
  ]);
}
