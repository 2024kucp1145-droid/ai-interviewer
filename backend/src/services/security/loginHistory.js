import { createHash, randomUUID } from 'node:crypto';
import { adminStore } from '../../db/adminStore.js';
import { db, isPostgresConfigured, pgQuery } from '../../db/database.js';

const columns = `
  event_key TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  portal TEXT NOT NULL,
  device TEXT NOT NULL,
  os TEXT NOT NULL,
  browser TEXT NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`;

// Create and protect the table in a single transaction on a new installation.
export const postgresHistorySchema = `
  CREATE TABLE IF NOT EXISTS public.login_history (id BIGSERIAL PRIMARY KEY, ${columns});
  ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.login_history FROM anon, authenticated;
`;
let ready;
async function prepare() {
  if (!isPostgresConfigured()) {
    if (process.env.VERCEL) throw new Error('Login history needs durable storage');
    db.exec(`CREATE TABLE IF NOT EXISTS login_history (id INTEGER PRIMARY KEY, ${columns})`);
    return;
  }
  await (ready ??= pgQuery("SELECT to_regclass('public.login_history') AS existing")
    .then(([row]) => (row.existing ? undefined : pgQuery(postgresHistorySchema)))
    .catch((error) => {
      ready = undefined;
      throw error;
    }));
}

// User agents are a display hint only. Do not retain raw headers, IPs or credentials.
export function deviceInfo(header = '') {
  const ua = header.slice(0, 1024);
  const match = (rules) => rules.find(([pattern]) => pattern.test(ua))?.[1] ?? 'Unknown';
  const os = match([
    [/Windows Phone/i, 'Windows Phone'],
    [/iPad/i, 'iPadOS'],
    [/iPhone|iPod/i, 'iOS'],
    [/Android/i, 'Android'],
    [/CrOS/i, 'ChromeOS'],
    [/Windows/i, 'Windows'],
    [/Macintosh|Mac OS X/i, 'macOS'],
    [/Linux|X11/i, 'Linux'],
  ]);
  const device = match([
    [/iPad|Tablet|Kindle|Silk\//i, 'Tablet'],
    [/iPhone|iPod|Windows Phone|Android.*Mobile/i, 'Phone'],
    [/Android/i, 'Tablet'],
    [/Windows NT|Macintosh|CrOS|X11|Linux x86_64/i, 'Computer'],
  ]);
  const browser = match([
    [/Edg(?:e|A|iOS)?\//i, 'Edge'],
    [/OPR\/|Opera|OPiOS/i, 'Opera'],
    [/SamsungBrowser/i, 'Samsung Internet'],
    [/Firefox\/|FxiOS\//i, 'Firefox'],
    [/; wv\)/i, 'Android WebView'],
    [/Chromium\//i, 'Chromium'],
    [/Chrome\/|CriOS\//i, 'Chrome'],
    [/Version\/.*Safari\//i, 'Safari'],
  ]);
  return { device, os, browser };
}

export async function recordLogin(req, user, portal, session = randomUUID()) {
  try {
    const { device, os, browser } = deviceInfo(req.headers['user-agent']);
    const email = user.email.trim().toLowerCase();
    const name = String(user.full_name || user.name || '')
      .trim()
      .slice(0, 200);
    // A token refresh, concurrent callbacks and reopened profile links share one key.
    const key = createHash('sha256')
      .update(JSON.stringify([portal, email, session]))
      .digest('hex');
    await prepare();
    await adminStore.run(
      `INSERT INTO login_history
      (event_key, full_name, email, portal, device, os, browser)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT(event_key) DO NOTHING`,
      key,
      name,
      email,
      portal,
      device,
      os,
      browser,
    );
  } catch (error) {
    // Keep an unavailable audit store from locking out legitimate users.
    console.error('Login history write failed', error.code || error.name);
  }
}

export async function loginHistory(req, res) {
  res.set('Cache-Control', 'private, no-store');
  const { before } = req.query;
  if (
    before !== undefined &&
    (typeof before !== 'string' ||
      !/^[1-9]\d{0,15}$/.test(before) ||
      !Number.isSafeInteger(Number(before)))
  )
    return res.status(400).json({ error: 'Invalid page.' });
  try {
    await prepare();
    const rows = await adminStore.all(
      `SELECT id,full_name,email,portal,device,os,browser,logged_at
      FROM login_history ${before ? 'WHERE id < ?' : ''} ORDER BY id DESC LIMIT 26`,
      ...(before ? [Number(before)] : []),
    );
    const entries = rows.slice(0, 25).map((row) => ({
      ...row,
      logged_at:
        typeof row.logged_at === 'string' ? row.logged_at.replace(' ', 'T') + 'Z' : row.logged_at,
    }));
    res.json({ entries, next: rows.length > 25 ? entries.at(-1).id : null });
  } catch {
    res.status(503).json({ error: 'Login history is unavailable. Try again.' });
  }
}
