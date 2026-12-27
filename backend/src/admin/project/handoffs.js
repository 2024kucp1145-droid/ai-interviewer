import { randomUUID } from 'node:crypto';
import { db, isPostgresConfigured, pgQuery } from '../../db/database.js';
import { teamRows, teamWrite, ownerAddress } from '../adminTeam.js';
import { projectTree, fingerprint } from './tree.js';

// One versioned board for four seats. Each write checks the previous revision
// and records an audit event in the same transaction, across server instances.
const schema = `CREATE TABLE IF NOT EXISTS admin_project_board (
  id INTEGER PRIMARY KEY CHECK (id=1), revision INTEGER NOT NULL, payload TEXT NOT NULL
)`;
let ready;
async function prepare() {
  if (!isPostgresConfigured()) {
    if (process.env.VERCEL) throw Error('Durable project storage required');
    db.exec(schema);
    return;
  }
  ready ??= pgQuery(
    schema +
      `; ALTER TABLE admin_project_board ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON admin_project_board FROM PUBLIC;
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
          REVOKE ALL ON admin_project_board FROM anon;
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
          REVOKE ALL ON admin_project_board FROM authenticated;
        END IF;
      END $$;`,
  ).catch((error) => {
    ready = undefined;
    throw error;
  });
  await ready;
}

const skills = {
  Aditya: 'Backend, database, coding & billing',
  Piyush: 'AI interviews, scoring & reports',
  Harshit: 'Voice, browser events & testing',
  Himanshu: 'Website, sign-in & recruiter experience',
};
const members = Object.keys(skills);
const founder = 'Aditya';
const invalid = (status, message) => {
  throw Object.assign(Error(message), { status });
};

async function load(admin) {
  await prepare();
  const [accounts, [row]] = await Promise.all([
    teamRows(
      `SELECT u.id,u.full_name,u.email FROM users u JOIN admin_team t ON t.email=u.email
    WHERE u.role='superadmin' AND u.is_verified=1 AND u.approval_status='approved'
    AND t.permission IN ('administrator','developer') AND u.email<>? ORDER BY u.full_name`,
      [ownerAddress() || ''],
    ),
    teamRows('SELECT revision,payload FROM admin_project_board WHERE id=1'),
  ]);
  const state = row
    ? JSON.parse(row.payload)
    : { links: {}, assignments: {}, offers: [], recent: [] };
  const owner = admin.permission === 'owner';
  const active = members.filter((name) =>
    name === founder ? Boolean(ownerAddress()) : accounts.some((a) => a.id === state.links[name]),
  );
  const me = owner ? founder : (active.find((name) => state.links[name] === admin.id) ?? null);
  const plan = projectTree(undefined, undefined, state.assignments);
  const tasks = new Map(
    plan.groups.flatMap((g) => g.tasks.map((t) => [t.id, { task: t, from: g.owner }])),
  );
  // Never carry a pending approval over to a different task or team account.
  state.offers = state.offers.filter((o) => {
    const current = tasks.get(o.task);
    return (
      current &&
      !current.task.verified &&
      !current.task.held &&
      current.from === o.from &&
      o.definition === fingerprint(current.task) &&
      active.includes(o.to) &&
      active.includes(o.sender)
    );
  });
  return { state, revision: row?.revision ?? 0, owner, me, accounts, active, plan, tasks };
}

function view(board) {
  const { owner, me, active, accounts, state, revision, plan } = board;
  const visible = (o) => owner || [o.sender, o.from, o.to].includes(me);
  return {
    ...plan,
    handoffs: {
      me,
      active,
      revision,
      skills,
      offers: state.offers.filter(visible).map(({ definition, ...o }) => o),
      recent: state.recent.filter(visible).slice(0, 15),
      ...(owner ? { accounts, links: state.links } : {}),
    },
  };
}

async function mutate(board, admin, body) {
  const { state, revision, owner, me, accounts, active, tasks } = board;
  const { action, task, to, note = '', offerId, accountId } = body;
  if (!me) invalid(403, 'Ask the owner to link your project account.');
  if (body.revision !== revision) invalid(409, 'The tree changed. Refresh and try again.');
  const at = new Date().toISOString();
  let details;
  if (action === 'link') {
    if (!owner) invalid(403, 'Only the owner can link team accounts.');
    if (!members.includes(to) || to === founder || typeof accountId !== 'string')
      invalid(400, 'Choose a project member.');
    if (accountId && !accounts.some((a) => a.id === accountId))
      invalid(400, 'Choose an active admin account.');
    if (accountId && Object.values(state.links).includes(accountId))
      invalid(409, 'That account is already linked.');
    const previous = state.links[to];
    if (accountId) state.links[to] = accountId;
    else delete state.links[to];
    state.offers = state.offers.filter((o) => ![o.sender, o.from, o.to].includes(to));
    details = { to, accountId, previous };
  } else if (action === 'send') {
    const current = tasks.get(task);
    if (!current || current.task.verified || current.task.held)
      invalid(409, 'Choose an open task.');
    const { from } = current;
    if (!owner && from !== me) invalid(403, 'You can only offer your own tasks.');
    if (!active.includes(to) || to === from || to === me)
      invalid(400, 'Choose another linked teammate.');
    if (typeof note !== 'string' || note.length > 300)
      invalid(400, 'Use a note of up to 300 characters.');
    if (state.offers.some((o) => o.task === task)) invalid(409, 'This task already has an offer.');
    const id = randomUUID();
    details = { id, task, from, to, sender: me };
    state.offers.push({ ...details, note: note.trim(), at, definition: fingerprint(current.task) });
  } else if (['accept', 'decline', 'cancel'].includes(action)) {
    const offer = state.offers.find((o) => o.id === offerId);
    if (!offer) invalid(409, 'This offer is no longer open.');
    if (action === 'cancel' ? !owner && offer.sender !== me : offer.to !== me)
      invalid(403, 'You cannot respond to this offer.');
    if (action === 'accept') state.assignments[offer.task] = offer.to;
    state.offers = state.offers.filter((o) => o !== offer);
    details = {
      id: offer.id,
      task: offer.task,
      from: offer.from,
      to: offer.to,
      sender: offer.sender,
    };
    state.recent = [{ ...details, action, at }, ...state.recent].slice(0, 50);
  } else invalid(400, 'Unknown project action.');
  const payload = JSON.stringify(state);
  await teamWrite([
    revision === 0
      ? [
          'INSERT INTO admin_project_board(id,revision,payload) VALUES(1,1,?) ON CONFLICT(id) DO NOTHING',
          [payload],
          true,
        ]
      : [
          'UPDATE admin_project_board SET revision=revision+1,payload=? WHERE id=1 AND revision=?',
          [payload, revision],
          true,
        ],
    [
      `INSERT INTO platform_activities(id,action,actor_type,actor_email,entity_type,details) VALUES(?,?,'admin',?,'project_handoff',?)`,
      [randomUUID(), 'PROJECT_' + action.toUpperCase(), admin.email, JSON.stringify(details)],
    ],
  ]);
}

export function registerHandoffs(router, requireAdmin) {
  const handle = (write) => async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      const board = await load(req.admin);
      if (write) {
        await mutate(board, req.admin, req.body ?? {});
        return res.json({ success: true });
      }
      res.json(view(board));
    } catch (error) {
      if (error.message === 'WRITE_CONFLICT')
        return res.status(409).json({ error: 'The tree changed. Refresh and try again.' });
      if ([400, 403, 409].includes(error.status))
        return res.status(error.status).json({ error: error.message });
      next(error);
    }
  };
  router.get('/project-tree', requireAdmin, handle(false));
  router.post('/project-tree/handoffs', requireAdmin, handle(true));
}
