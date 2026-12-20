import { channel, notify, optInMail } from './notifications.js';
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
const view = (row) => ({
  ...row,
  updated_at: Number(row.updated_at),
  thread: JSON.parse(row.thread),
});
const audience = (req) =>
  ['Recruiter', 'Candidate', 'Interview'].includes(req.body?.audience)
    ? req.body.audience
    : 'Visitor';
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
        return res.status(400).json({
          error: 'Use up to 1,000 characters. Remove private links, keys and verification codes.',
        });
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
    const notice = await notify(ticket, false);
    res
      .status(201)
      .json({ receipt, ticket: view(ticket), channel: channel(ticket.id), alerts: 'off', notice });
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
  const notice = await notify(changed, staff, row.subscriber, Boolean(text));
  res.json({ ticket: view(changed), notice, channel: staff ? channel() : channel(row.id) });
}
support.post(
  '/alerts',
  limit('support_alerts', 8),
  wrap(async (req, res) => {
    const { receipt, email, code, action } = req.body || {};
    if (typeof receipt !== 'string' || receipt.length !== 32)
      return res.status(400).json({ error: 'Check your private ticket code.' });
    const [ticket] = await rows('SELECT id FROM support_tickets WHERE receipt_hash=?', [
      digest(receipt),
    ]);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    const id = ticket.id;
    if (action === 'off') {
      await rows('DELETE FROM support_subscriptions WHERE ticket_id=? RETURNING ticket_id', [id]);
      return res.json({ alerts: 'off' });
    }
    if (action === 'verify') {
      if (typeof code !== 'string' || !/^[0-9a-f]{12}$/i.test(code))
        return res
          .status(400)
          .json({ error: 'Enter the 12 characters from your confirmation email.' });
      const [result] = await rows(
        `UPDATE support_subscriptions SET attempts=attempts+1,proof=CASE WHEN proof=? THEN NULL ELSE proof END
      WHERE ticket_id=? AND proof IS NOT NULL AND attempts<5 AND expires>? RETURNING proof`,
        [digest(code.toLowerCase()), id, Date.now()],
      );
      if (!result || result.proof !== null)
        return res
          .status(400)
          .json({ error: 'Incorrect or expired code. Check your email or request a new code.' });
      return res.json({ alerts: 'on' });
    }
    if (
      action !== 'request' ||
      typeof email !== 'string' ||
      email.length > 254 ||
      !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
    )
      return res.status(400).json({ error: 'Enter a valid email address.' });
    const proof = randomBytes(6).toString('hex');
    const now = Date.now();
    const [pending] = await rows(
      `INSERT INTO support_subscriptions(ticket_id,address,proof,expires) VALUES(?,?,?,?)
    ON CONFLICT(ticket_id) DO UPDATE SET address=excluded.address,proof=excluded.proof,expires=excluded.expires,attempts=0
    WHERE support_subscriptions.proof IS NOT NULL AND support_subscriptions.expires<=? RETURNING ticket_id`,
      [id, email.toLowerCase(), digest(proof), now + 900000, now + 840000],
    );
    if (!pending)
      return res.status(429).json({
        error: 'Already subscribed or recently requested. Wait one minute before resending.',
      });
    if (!(await optInMail(email, id, proof)))
      return res.status(503).json({ error: 'Email could not be sent. You can still chat here.' });
    res.json({ alerts: 'pending' });
  }),
);
support.post(
  '/ticket',
  limit('support_read', 30),
  wrap(async (req, res) => {
    const code = req.body?.receipt;
    if (typeof code !== 'string' || code.length !== 32)
      return res.status(400).json({ error: 'Enter your private ticket code.' });
    const [row] = await rows(
      `SELECT ${fields},(SELECT CASE WHEN proof IS NULL THEN 'on' ELSE 'pending' END FROM support_subscriptions WHERE ticket_id=support_tickets.id) AS alerts FROM support_tickets WHERE receipt_hash=?`,
      [digest(code)],
    );
    if (!row) return res.status(404).json({ error: 'Ticket not found. Check the private code.' });
    if (req.body.message !== undefined) return update(req, res, row, false);
    res.json({ ticket: view(row), alerts: row.alerts || 'off', channel: channel(row.id) });
  }),
);
export function mountSupport(router, requireAdmin) {
  router.get(
    '/support',
    requireAdmin,
    wrap(async (req, res) => {
      const filter = ['Open', 'In progress', 'Resolved'].includes(req.query.status)
        ? req.query.status
        : null;
      const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
      const list = await rows(
        `SELECT ${fields},assignee FROM support_tickets ${filter ? 'WHERE status=?' : ''}
      ORDER BY updated_at DESC,id LIMIT 21 OFFSET ?`,
        filter ? [filter, offset] : [offset],
      );
      res.json({
        channel: channel(),
        tickets: list.slice(0, 20).map(view),
        more: list.length > 20,
      });
    }),
  );
  router.patch(
    '/support/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const [row] = await rows(
        'SELECT id,thread,(SELECT address FROM support_subscriptions WHERE ticket_id=support_tickets.id AND proof IS NULL) AS subscriber FROM support_tickets WHERE id=?',
        [req.params.id],
      );
      if (!row) return res.status(404).json({ error: 'Ticket not found.' });
      return update(req, res, row, true);
    }),
  );
}
