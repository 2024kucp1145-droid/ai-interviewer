import { readFileSync } from 'node:fs';
import { randomUUID, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { db, isPostgresConfigured } from '../db/database.js';
import { adminStore as sql } from '../db/adminStore.js';
import { verifyToken, authenticateWorkspace } from '../auth/auth.js';
import { readCandidateSession, issueCandidateSession } from '../candidate/candidateSession.js';
import { permissionFor } from '../admin/adminAccess.js';
import { digest, subject } from './store.js';
import { encryptApiKey, decryptApiKey } from '../keys/vault.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const day = 86400000;
const secure = !!process.env.VERCEL || process.env.NODE_ENV === 'production';
const name = (scope) => (secure ? '__Host-' : '') + 'fh_' + scope;
const options = { path: '/', secure, httpOnly: true, sameSite: 'lax' };
const cookie = (req, scope) =>
  req.headers.cookie
    ?.split(/;\s*/)
    .find((c) => c.startsWith(name(scope) + '='))
    ?.split('=')[1];
let initialized = false;
function ready() {
  if (!isPostgresConfigured() && !initialized && !process.env.VERCEL) {
    db.exec(
      readFileSync(new URL('../db/migrations/browser-sessions.sql', import.meta.url), 'utf8').split(
        'ALTER TABLE',
      )[0],
    );
    initialized = true;
  }
}
function device(agent = '') {
  const os = /Android|iPhone|iPad|Windows|Macintosh|Linux/i.exec(agent)?.[0] || 'Device';
  const browser = ['Edg', 'Firefox', 'Chrome', 'Safari'].find((b) => agent.includes(b + '/'));
  return [os, browser === 'Edg' ? 'Edge' : browser].filter(Boolean).join(' · ');
}
const guard = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch {
    res.status(503).json({ error: 'Device settings unavailable. Please retry.' });
  }
};
const missing = (res) => res.status(401).json({ error: 'Sign in again to access this device.' });

// The browser sends a non-secret device ID in the existing Authorization header.
// Cookies alone never authenticate a request, including cross-site form posts.
export const resolveDevice = guard(async (req, res, next) => {
  const match = req.headers.authorization?.match(
    /^Bearer fh-(workspace|candidate|admin)-([a-f0-9-]{36})$/,
  );
  if (!match) return next();
  const [, scope, id] = match;
  const secret = cookie(req, scope);
  if (!secret || req.get('sec-fetch-site') === 'cross-site') return missing(res);
  ready();
  const row = await sql.get(
    'SELECT * FROM fh_devices WHERE id=? AND proof=? AND expires>?',
    id,
    digest(secret),
    Date.now(),
  );
  if (!row) return missing(res);
  const token = decryptApiKey(row.credential);
  if (scope === 'candidate' ? !readCandidateSession(token) : !verifyToken(token))
    return missing(res);
  req.device = { scope, id, principal: row.principal };
  req.headers.authorization = 'Bearer ' + token;
  res.set('Cache-Control', 'private, no-store');
  next();
});
export const devices = Router();
devices.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  if (
    req.get('X-FlexHire-Device') !== '1' ||
    (req.get('sec-fetch-site') && req.get('sec-fetch-site') !== 'same-origin')
  )
    return res.sendStatus(403);
  next();
});
devices.post(
  '/',
  createRateLimiter({ windowMs: 60000, max: 25, keyPrefix: 'device-login' }),
  guard(async (req, res, next) => {
    if (req.device) return res.sendStatus(403);
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    const scope = req.body?.scope;
    if (!token || !['workspace', 'candidate', 'admin'].includes(scope)) return missing(res);
    const claims = verifyToken(token);
    const now = Date.now();
    const persistent = scope !== 'admin' && req.body.remember === true;
    let expires = Math.min(claims?.exp * 1000, now + (persistent ? 30 * day : day));
    let credential = token;
    let identity;
    if (scope === 'candidate') {
      const email = readCandidateSession(token);
      if (!email) return missing(res);
      identity = email;
      const seconds = persistent ? 7 * 86400 : 1800;
      credential = issueCandidateSession(email, seconds);
      expires = now + seconds * 1000;
    } else if (scope === 'admin') {
      if (
        !claims ||
        !['admin_session', 'admin_pending'].includes(claims.type) ||
        claims.role !== 'superadmin'
      )
        return missing(res);
      if (claims.type === 'admin_session' && !(await permissionFor(claims))) return missing(res);
      identity = claims.id || claims.email;
      expires = Math.min(expires, now + 3600000);
    } else {
      if (!claims?.id || claims.type || !claims.org_id || claims.iss) return missing(res);
      identity = claims.id;
    }
    if (!identity || !Number.isFinite(expires) || expires <= now) return missing(res);
    const create = guard(async () => {
      ready();
      const principal = subject(scope, identity);
      const id = randomUUID();
      const secret = randomBytes(32).toString('hex');
      const old = cookie(req, scope);
      await sql.run(
        'DELETE FROM fh_devices WHERE expires<=? OR (principal=? AND proof=?)',
        now,
        principal,
        digest(old || ''),
      );
      await sql.run(
        'INSERT INTO fh_devices(id,principal,proof,credential,device,created,expires,persistent) VALUES(?,?,?,?,?,?,?,?)',
        id,
        principal,
        digest(secret),
        encryptApiKey(credential),
        device(req.get('user-agent')),
        now,
        expires,
        Number(persistent),
      );
      res.cookie(name(scope), secret, persistent ? { ...options, maxAge: expires - now } : options);
      res.json({ handle: 'fh-' + scope + '-' + id, persistent });
    });
    if (scope === 'workspace') return authenticateWorkspace(req, res, () => create(req, res, next));
    return create(req, res, next);
  }),
);
devices.use((req, res, next) => (req.device ? next() : missing(res)));
devices.delete(
  '/',
  guard(async (req, res) => {
    const { principal, id, scope } = req.device;
    if (req.query.all === '1') await sql.run('DELETE FROM fh_devices WHERE principal=?', principal);
    else await sql.run('DELETE FROM fh_devices WHERE principal=? AND id=?', principal, id);
    res.clearCookie(name(scope), options);
    res.json({ ok: true });
  }),
);
devices.use((req, res, next) => (req.device.scope === 'admin' ? res.sendStatus(403) : next()));
devices.put(
  '/trust',
  guard(async (req, res) => {
    const { id, scope } = req.device;
    const row = await sql.get('SELECT created FROM fh_devices WHERE id=?', id);
    if (!row) return missing(res);
    const persistent = req.body?.remember === true;
    const now = Date.now();
    const token = req.headers.authorization.slice(7);
    const candidate = scope === 'candidate';
    const limit = row.created + (candidate ? 7 : 30) * day;
    const expires = Math.min(
      limit,
      persistent ? limit : now + (candidate ? 1800000 : day),
      candidate ? limit : verifyToken(token).exp * 1000,
    );
    if (expires <= now) return missing(res);
    const credential = candidate
      ? issueCandidateSession(readCandidateSession(token), Math.ceil((expires - now) / 1000))
      : token;
    const result = await sql.run(
      'UPDATE fh_devices SET persistent=?,expires=?,credential=? WHERE id=? AND expires>?',
      Number(persistent),
      expires,
      encryptApiKey(credential),
      id,
      now,
    );
    if (!result.changes) return missing(res);
    res.cookie(
      name(scope),
      cookie(req, scope),
      persistent ? { ...options, maxAge: expires - now } : options,
    );
    res.json({ persistent, expires });
  }),
);
devices.get(
  '/',
  guard(async (req, res) => {
    const { principal, id } = req.device;
    const sessions = await sql.all(
      'SELECT id,device,created,expires,persistent FROM fh_devices WHERE principal=? AND expires>? ORDER BY created DESC',
      principal,
      Date.now(),
    );
    const row = await sql.get(
      'SELECT preferences FROM fh_preferences WHERE principal=?',
      principal,
    );
    res.json({ current: id, sessions, preferences: JSON.parse(row?.preferences || '{}') });
  }),
);
devices.delete(
  '/:id',
  guard(async (req, res) => {
    await sql.run(
      'DELETE FROM fh_devices WHERE principal=? AND id=?',
      req.device.principal,
      req.params.id,
    );
    res.json({ ok: true });
  }),
);
devices.put(
  '/',
  guard(async (req, res) => {
    const { principal } = req.device;
    const prefs = req.body || {};
    const data = {
      suggestions: prefs.suggestions === true,
      theme: ['light', 'dark', 'system'].includes(prefs.theme) ? prefs.theme : null,
      language:
        typeof prefs.language === 'string' && /^[a-zA-Z-]{2,12}$/.test(prefs.language)
          ? prefs.language
          : null,
    };
    await sql.run(
      'INSERT INTO fh_preferences(principal,preferences) VALUES(?,?) ON CONFLICT(principal) DO UPDATE SET preferences=excluded.preferences',
      principal,
      JSON.stringify(data),
    );
    res.json(data);
  }),
);
