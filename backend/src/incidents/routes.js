import { telegramStatus, pairTelegram } from './telegram.js';
import { runbook } from './catalog.js';
import { z } from 'zod';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { verifyToken } from '../auth/auth.js';
import { browserFrame } from './location.js';
import { background, createIncident, persist } from './monitor.js';
import { list, change, get } from './store.js';
import { channels, notify } from './notifications.js';

const payload = z
  .object({
    kind: z.enum(['render', 'network', 'asset', 'browser', 'offline', 'microphone']),
    route: z.enum(['admin', 'interview', 'portal', 'signin', 'signup', 'pricing', 'app', 'public']),
    frame: z
      .object({
        asset: z.string().max(144),
        line: z.number().int().positive(),
        column: z.number().int().positive(),
      })
      .optional(),
    recovered: z.boolean().optional(),
  })
  .strict();
export function registerBrowserReports(app) {
  app.post(
    '/api/incident-events',
    createRateLimiter({ keyPrefix: 'incident_reports', windowMs: 60000, max: 8 }),
    async (req, res) => {
      const parsed = payload.safeParse(req.body);
      if (!parsed.success) return res.sendStatus(400);
      const { kind, route, frame, recovered } = parsed.data;
      const auth = req.get('Authorization');
      const claims = auth?.startsWith('Bearer ') ? verifyToken(auth.slice(7)) : null;
      const org_id = claims?.id && !claims.type && !claims.iss ? claims.org_id : null;
      const auto = recovered && ['network', 'offline'].includes(kind);
      const row = createIncident({
        kind,
        route,
        org_id,
        area: 'Browser',
        state: auto ? 'auto' : 'open',
        action: auto
          ? kind === 'offline'
            ? 'Browser reconnected'
            : 'Read succeeded on retry'
          : null,
      });
      background(
        (async () => {
          const location = await browserFrame(frame);
          if (location) row.location = JSON.stringify(location);
          await persist(row);
        })(),
      );
      res.status(202).json({ received: true });
    },
  );
}
export function registerIncidents(router, requireAdmin) {
  const guard = [
    requireAdmin,
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      if (req.admin?.permission !== 'owner') return res.sendStatus(403);
      next();
    },
  ];
  router.post('/incidents/telegram', ...guard, pairTelegram);
  router.get('/incidents', ...guard, async (req, res) => {
    const q = z
      .object({
        cursor: z
          .string()
          .regex(/^[0-9T:.\-Z]{24}\|[a-f0-9-]{36}$/)
          .optional(),
        filter: z.enum(['all', 'open', 'auto', 'resolved']).default('all'),
      })
      .safeParse(req.query);
    if (!q.success) return res.sendStatus(400);
    const [opened, id] = q.data.cursor?.split('|') || [];
    res.json({
      ...(await list(opened ? { opened, id } : null, q.data.filter)),
      channels: await channels(),
      telegram: await telegramStatus(),
      runbook,
    });
  });
  router.patch('/incidents/:id', ...guard, async (req, res) => {
    const input = z
      .object({ state: z.enum(['investigating', 'resolved']), note: z.string().trim().max(500) })
      .safeParse(req.body);
    if (!input.success || (input.data.state === 'resolved' && !input.data.note))
      return res.status(400).json({ error: 'Describe the verified fix before resolving.' });
    const r = await change(
      req.params.id,
      input.data.state,
      req.admin.id,
      input.data.note || 'Investigation started',
    );
    if (!r.changes)
      return res.status(409).json({ error: 'Already closed or unavailable. Refresh the list.' });
    res.json({ ok: true });
  });
  router.post('/incidents/:id/notify', ...guard, async (req, res) => {
    const row = await get(req.params.id);
    if (!row) return res.sendStatus(404);
    await notify(row);
    res.json({ ok: true });
  });
}
