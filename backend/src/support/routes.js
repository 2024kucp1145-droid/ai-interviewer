import { Router } from 'express';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { db, isPostgresConfigured } from '../db/database.js';
import { teamRows } from '../admin/adminTeam.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { help } from './help.js';

export const support = Router();
const limit = (keyPrefix, max) => createRateLimiter({ keyPrefix, max, windowMs: 60000 });
const digest = (code) => createHash('sha256').update(code).digest('hex');
const fields = 'id,audience,status,thread,version,updated_at';
const view = (row) => ({ ...row, updated_at: Number(row.updated_at), thread: JSON.parse(row.thread) });
const audience = (req) =>
  ['Recruiter', 'Candidate', 'Interview'].includes(req.body?.audience) ? req.body.audience : 'Visitor';
const message = (req) => (typeof req.body?.message === 'string' ? req.body.message.trim() : '');
function wrap(action) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      if (
        /\b[A-Za-z0-9_-]{32}\b/.test(message(req)) ||
        message(req).length > 1000 ||
        /https?:\/\/\S+\/(interview|portal)\/|eyJ[\w-]+\.[\w-]+\.|\b\d{6}\b|AIza[\w-]{20,}|sk-[\w-]{15,}/i.test(
          message(req),
        )
      ) {
        return res
          .status(400)
          .json({ error: 'Use up to 1,000 characters. Remove private links, keys and verification codes.' });
      }
      await action(req, res);
    } catch {
      res.status(503).json({ error: 'Support is temporarily unavailable. Please retry.' });
    }
  };
}
let initialized = false;
async function rows(sql, args = []) {
  if (!initialized && !isPostgresConfigured() && !process.env.VERCEL) {
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    initialized = true;
  }
  return teamRows(sql, args);
}
support.post(
  '/ask',
  limit('support_ask', 12),
  wrap(async (req, res) => {
    if (!message(req)) return res.status(400).json({ error: 'Enter a question.' });
    const clean = message(req).replace(/https?:\/\/\S+|\S+@\S+|\d[\d ()+-]{7,}/gi, '[private]');
    res.json(await help(clean, audience(req), req.body.previous));
  }),
);
support.post(
  '/tickets',
  limit('support_create', 4),
  wrap(async (req, res) => {
    if (!message(req)) return res.status(400).json({ error: 'Describe your issue.' });
    const receipt = randomBytes(24).toString('base64url');
    const now = Date.now();
    const [ticket] = await rows(
      `INSERT INTO support_tickets(id,receipt_hash,audience,status,thread,updated_at)
    VALUES(?,?,?,'Open',?,?) RETURNING ${fields}`,
      [
        randomUUID(),
        digest(receipt),
        audience(req),
        JSON.stringify([{ from: 'You', text: message(req), at: now }]),
        now,
      ],
    );
    res.status(201).json({ receipt, ticket: view(ticket) });
  }),
);
async function update(req, res, row, staff) {
  const text = message(req);
  if (!Number.isSafeInteger(req.body?.version) || req.body.version < 1)
    return res.status(400).json({ error: 'Refresh the ticket before replying.' });
  const status = staff ? req.body?.status : 'Open';
  if (!['Open', 'In progress', 'Resolved'].includes(status) || (!text && !staff))
    return res.status(400).json({ error: 'Enter a reply or select a valid status.' });
  const thread = JSON.parse(row.thread);
  if (text && thread.length >= 100)
    return res.status(400).json({ error: 'This conversation is full. Open a new ticket.' });
  const now = Date.now();
  if (text) thread.push({ from: staff ? 'Support' : 'You', text, at: now });
  const [changed] = await rows(
    `UPDATE support_tickets SET thread=?,status=?,updated_at=?,version=version+1,
    assignee=COALESCE(?,assignee) WHERE id=? AND version=? RETURNING ${fields}${staff ? ',assignee' : ''}`,
    [JSON.stringify(thread), status, now, staff ? req.admin.email : null, row.id, req.body.version],
  );
  if (!changed) return res.status(409).json({ error: 'Ticket changed. Refresh before replying.' });
  res.json({ ticket: view(changed) });
}
support.post(
  '/ticket',
  limit('support_read', 30),
  wrap(async (req, res) => {
    const code = req.body?.receipt;
    if (typeof code !== 'string' || code.length !== 32)
      return res.status(400).json({ error: 'Enter your private ticket code.' });
    const [row] = await rows(`SELECT ${fields} FROM support_tickets WHERE receipt_hash=?`, [digest(code)]);
    if (!row) return res.status(404).json({ error: 'Ticket not found. Check the private code.' });
    if (req.body.message !== undefined) return update(req, res, row, false);
    res.json({ ticket: view(row) });
  }),
);
export function mountSupport(router, requireAdmin) {
  router.get(
    '/support',
    requireAdmin,
    wrap(async (req, res) => {
      const filter = ['Open', 'In progress', 'Resolved'].includes(req.query.status) ? req.query.status : null;
      const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
      const list = await rows(
        `SELECT ${fields},assignee FROM support_tickets ${filter ? 'WHERE status=?' : ''}
      ORDER BY updated_at DESC,id LIMIT 21 OFFSET ?`,
        filter ? [filter, offset] : [offset],
      );
      res.json({ tickets: list.slice(0, 20).map(view), more: list.length > 20 });
    }),
  );
  router.patch(
    '/support/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const [row] = await rows('SELECT id,thread FROM support_tickets WHERE id=?', [req.params.id]);
      if (!row) return res.status(404).json({ error: 'Ticket not found.' });
      return update(req, res, row, true);
    }),
  );
}
