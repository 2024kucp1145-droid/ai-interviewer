import crypto from 'crypto';
import { db } from '../db/database.js';
import { requireAuth } from '../auth/auth.js';
import { encryptApiKey, maskKey } from '../keys/vault.js';
import { GeminiProvider } from '../ai/gemini.js';

import { adminStore } from '../db/adminStore.js';
async function manageKeys(req, res, next) {
  const member = await adminStore.get(
    'SELECT org_role, role, is_verified, approval_status FROM users WHERE id = ? AND org_id = ?',
    req.user.id,
    req.user.org_id,
  );
  if (
    !member ||
    ![true, 1, '1'].includes(member.is_verified) ||
    member.approval_status !== 'approved' ||
    !['owner', 'admin'].includes(member.org_role || member.role)
  )
    return res
      .status(403)
      .json({ error: 'Only approved organization owners and admins can change provider keys.' });
  return next();
}
export function registerProviderKeysRoutes(app) {
  // --- Provider Key Endpoints (Customer-Owned Key Model, Section 4.3) ---
  app.post('/org/provider-key', requireAuth, manageKeys, async (req, res) => {
    try {
      const { provider = 'gemini', apiKey } = req.body;
      if (
        provider !== 'gemini' ||
        typeof apiKey !== 'string' ||
        !/^[a-zA-Z0-9_-]{16,256}$/.test(apiKey.trim())
      ) {
        return res.status(400).json({ error: 'Valid apiKey string is required' });
      }

      // Step 2 from 4.3: Validate key immediately
      const tempProvider = new GeminiProvider(apiKey.trim());
      const validation = await tempProvider.validateKey();
      if (!validation.valid) {
        return res.status(400).json({ error: `Key validation failed: ${validation.error}` });
      }

      // Encrypt key with AES-256-GCM
      const encrypted = encryptApiKey(apiKey.trim());
      const last4 = apiKey.trim().slice(-4);
      const keyId = 'pk_' + crypto.randomUUID();

      db.prepare(
        `
      INSERT INTO provider_keys (id, org_id, provider, key_encrypted, key_last4, status)
      VALUES (?, ?, ?, ?, ?, 'active')
      ON CONFLICT(id) DO UPDATE SET
        key_encrypted = excluded.key_encrypted,
        key_last4 = excluded.key_last4,
        status = 'active'
    `,
      ).run(keyId, req.user.org_id, provider, encrypted, last4);

      res.json({ success: true, provider, key_last4: last4, masked: maskKey(apiKey) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/org/provider-key', requireAuth, (req, res) => {
    try {
      const row = db
        .prepare(
          'SELECT provider, key_last4, status, created_at FROM provider_keys WHERE org_id = ? AND status = ?',
        )
        .get(req.user.org_id, 'active');
      if (!row) {
        return res.json({
          configured: false,
          defaultFallbackAvailable: Boolean(process.env.GEMINI_API_KEY),
        });
      }
      res.json({
        configured: true,
        provider: row.provider,
        masked: `****...${row.key_last4}`,
        created_at: row.created_at,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/org/provider-key', requireAuth, manageKeys, (req, res) => {
    try {
      db.prepare('DELETE FROM provider_keys WHERE org_id = ?').run(req.user.org_id);
      res.json({ success: true, message: 'Provider key deleted safely.' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
