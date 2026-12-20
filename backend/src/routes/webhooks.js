import crypto from 'crypto';
import { db } from '../db/database.js';
import { requireAuth } from '../auth/auth.js';
import { deliverWebhook } from '../services/notifications/webhookService.js';

export function registerWebhooksRoutes(app, { getUserOrgRole }) {
  // --- Outbound Webhooks Management (HRIS / ATS Integrations) ---
  app.get('/org/webhooks', requireAuth, (req, res) => {
    try {
      const webhooks = db
        .prepare(
          `
      SELECT id, name, url, events, is_active, last_triggered_at, last_status, created_at
      FROM org_webhooks WHERE org_id = ? ORDER BY created_at DESC
    `,
        )
        .all(req.user.org_id);
      res.json({ webhooks });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  function isSafeWebhookUrl(parsedUrl) {
    const host = (parsedUrl.hostname || '').toLowerCase();
    if (!host) return false;
    // Always block cloud instance metadata endpoints & link-local 169.254.0.0/16
    if (host === 'metadata.google.internal' || host === 'metadata' || /^169\.254\./.test(host)) {
      return false;
    }
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRIVATE_WEBHOOKS !== '1') {
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host === '[::1]' ||
        /^10\./.test(host) ||
        /^192\.168\./.test(host) ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      ) {
        return false;
      }
    }
    return true;
  }

  app.post('/org/webhooks', requireAuth, (req, res) => {
    try {
      const callerRole = getUserOrgRole(req.user.id);
      if (callerRole === 'reviewer') {
        return res
          .status(403)
          .json({ error: 'Reviewers do not have permission to configure webhooks.' });
      }

      const name = String(req.body?.name || 'ATS Webhook')
        .trim()
        .slice(0, 120);
      const url = String(req.body?.url || '').trim();
      const eventsInput = Array.isArray(req.body?.events)
        ? req.body.events.join(',')
        : String(
            req.body?.events ||
              'interview.completed,interview.disqualified,candidate.decision_updated',
          );

      let parsedUrl;
      try {
        parsedUrl = new URL(url);
      } catch {
        return res
          .status(400)
          .json({ error: 'Valid webhook URL (http:// or https://) is required.' });
      }
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return res.status(400).json({ error: 'Webhook URL must use http or https protocol.' });
      }
      if (!isSafeWebhookUrl(parsedUrl)) {
        return res
          .status(400)
          .json({ error: 'Webhook target host is blocked by SSRF security policy.' });
      }

      const webhookId = 'wh_' + crypto.randomUUID();
      const secret = 'whsec_' + crypto.randomBytes(24).toString('hex');

      db.prepare(
        `
      INSERT INTO org_webhooks (id, org_id, name, url, secret, events, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `,
      ).run(webhookId, req.user.org_id, name, url, secret, eventsInput);

      res.json({
        success: true,
        webhook: { id: webhookId, name, url, secret, events: eventsInput, is_active: 1 },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/org/webhooks/:id/test', requireAuth, async (req, res) => {
    try {
      const webhook = db
        .prepare('SELECT * FROM org_webhooks WHERE id = ? AND org_id = ?')
        .get(req.params.id, req.user.org_id);
      if (!webhook) return res.status(404).json({ error: 'Webhook not found' });

      const delivery = await deliverWebhook(webhook, 'webhook.test', {
        message: 'FlexHire test webhook delivery',
        triggeredBy: req.user.email,
      });
      res.json({ success: delivery.success, delivery });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/org/webhooks/deliveries', requireAuth, (req, res) => {
    try {
      const deliveries = db
        .prepare(
          `
      SELECT id, webhook_id, event, status_code, success, duration_ms, created_at
      FROM webhook_deliveries WHERE org_id = ? ORDER BY created_at DESC LIMIT 30
    `,
        )
        .all(req.user.org_id);
      res.json({ deliveries });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/org/webhooks/:id', requireAuth, (req, res) => {
    try {
      const del = db
        .prepare('DELETE FROM org_webhooks WHERE id = ? AND org_id = ?')
        .run(req.params.id, req.user.org_id);
      if (del.changes === 0) return res.status(404).json({ error: 'Webhook not found' });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
