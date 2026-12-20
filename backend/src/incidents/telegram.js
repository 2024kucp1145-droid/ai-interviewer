import { adminStore } from '../db/adminStore.js';
import { init } from './store.js';
import { z } from 'zod';

function token() {
  const value = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  return /^\d{5,16}:[A-Za-z0-9_-]{25,100}$/.test(value) ? value : '';
}
const bot = () => token().split(':')[0];

async function call(method, body = {}) {
  if (!token()) throw new Error('Missing bot token');
  const res = await fetch('https://api.telegram.org/bot' + token() + '/' + method, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(6500),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Telegram request failed');
  const data = await res.json();
  if (!data.ok) throw new Error('Telegram rejected request');
  return data.result;
}
export async function telegramTarget() {
  if (!token()) return null;
  try {
    await init();
    return (
      (await adminStore.get(
        'SELECT chat AS id, title FROM flexhire_telegram WHERE bot=?',
        bot(),
      )) || null
    );
  } catch {
    return null;
  }
}
export async function sendTelegram(id, text) {
  if (!/^-\d{1,16}$/.test(id)) return false;
  try {
    const result = await call('sendMessage', {
      chat_id: id,
      text: text.slice(0, 4000),
      link_preview_options: { is_disabled: true },
      protect_content: true,
    });
    return Boolean(result?.message_id && String(result.chat?.id) === id);
  } catch {
    return false;
  }
}

export async function findGroup(command) {
  const updates = await call('getUpdates', { timeout: 0, limit: 100, offset: -100 });
  const groups = new Map();
  for (const { message: m } of updates) {
    const chat = m?.chat;
    if (
      !chat ||
      !['group', 'supergroup'].includes(chat.type) ||
      chat.username ||
      chat.active_usernames?.length ||
      !chat.title ||
      !Number.isSafeInteger(chat.id) ||
      chat.id >= 0
    )
      continue;
    if (
      m.text !== command ||
      m.from?.is_bot ||
      !m.date ||
      Math.abs(Date.now() / 1000 - m.date) > 600
    )
      continue;
    groups.set(chat.id, { id: String(chat.id), title: chat.title });
  }
  return groups.size === 1 ? [...groups.values()][0] : null;
}
export async function telegramStatus() {
  if (!token()) return { available: false };
  return { available: true, target: await telegramTarget() };
}
const command = z.string().regex(/^\/flexhire@[a-zA-Z0-9_]{5,32} [a-f0-9]{32}$/);
const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start') }).strict(),
  z.object({ action: z.literal('find'), command }).strict(),
  z
    .object({
      action: z.literal('connect'),
      command,
      id: z.string().regex(/^-\d{1,16}$/),
      title: z.string().min(1).max(256),
    })
    .strict(),
  z.object({ action: z.literal('disconnect'), id: z.string().regex(/^-\d{1,16}$/) }).strict(),
]);
export async function pairTelegram(req, res) {
  const parsed = input.safeParse(req.body);
  const fail = (msg) => res.status(400).json({ error: msg });
  if (!parsed.success) return fail('Invalid setup request.');
  if (
    !token() ||
    process.env.INCIDENT_ALERTS_ENABLED !== 'true' ||
    process.env.NODE_ENV === 'test' ||
    (process.env.VERCEL && process.env.VERCEL_ENV !== 'production')
  )
    return fail('Enable production alerts and configure TELEGRAM_BOT_TOKEN first.');
  const data = parsed.data;
  try {
    await init();
    if (data.action === 'disconnect') {
      await adminStore.run('DELETE FROM flexhire_telegram WHERE bot=? AND chat=?', bot(), data.id);
      return res.json({ ok: true });
    }
    if (await telegramTarget()) return fail('Disconnect the existing group first.');
    if (data.action === 'start') {
      const me = await call('getMe');
      if (!me.username || !me.can_join_groups || String(me.id) !== bot())
        return fail('Check the bot token and enable group invitations in BotFather.');
      return res.json({ username: me.username });
    }
    const group = await findGroup(data.command);
    if (!group)
      return fail('Send the exact command in one private group within 10 minutes, then try again.');
    if (data.action === 'find') return res.json(group);
    if (data.id !== group.id || data.title !== group.title)
      return fail('The group changed. Check it again.');
    if (
      !(await sendTelegram(
        group.id,
        'FlexHire · Incident Center test\nGroup delivery check. No action required.',
      ))
    )
      return fail('Test failed. Check the bot’s permission to send messages.');
    const saved = await adminStore.run(
      'INSERT INTO flexhire_telegram (bot,chat,title) VALUES (?,?,?) ON CONFLICT(bot) DO NOTHING',
      bot(),
      group.id,
      group.title,
    );
    if (!saved.changes) return fail('A group is already linked. Refresh to check it.');
    return res.json({ ok: true });
  } catch {
    return fail(
      'Could not pair Telegram. Check the dedicated bot token, database and webhook settings.',
    );
  }
}
