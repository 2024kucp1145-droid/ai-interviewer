import { createHmac } from 'node:crypto';
import { sendPlatformEmail } from '../services/notifications/emailService.js';
import { getSupabaseCredentials } from '../services/supabaseService.js';

// Broadcast only a change signal. All messages still require a receipt or an authorized admin session.
export function channel(id = 'inbox') {
  if (!process.env.JWT_SECRET) return null;
  return (
    'fh-support-' +
    createHmac('sha256', process.env.JWT_SECRET)
      .update('support:' + id)
      .digest('hex')
  );
}

async function broadcast(ticket) {
  const topics = [channel(), channel(ticket.id)].filter(Boolean);
  if (!topics.length || process.env.NODE_ENV === 'test') return;
  const { url, anonKey } = getSupabaseCredentials();
  if (!url || !anonKey) return;
  const result = await fetch(url.replace(/\/$/, '') + '/realtime/v1/api/broadcast', {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(2500),
    body: JSON.stringify({
      messages: topics.map((topic) => ({ topic, event: 'changed', payload: {} })),
    }),
  });
  if (!result.ok) throw new Error('Broadcast unavailable');
}

const host = 'https://www.flexhire.live';
async function mail(to, id, title, body) {
  if (!to) return false;
  const ref = '#' + id.slice(0, 8);
  try {
    const result = await sendPlatformEmail({
      to,
      recipientOnly: true,
      subject: 'FlexHire support ' + ref + ' · ' + title,
      html:
        '<div style="font:16px/1.5 Arial;color:#202337;max-width:520px;margin:auto;padding:24px"><strong>FlexHire · Support ' +
        ref +
        '</strong><h2>' +
        title +
        '</h2>' +
        body +
        '<p>Never share passwords, sign-in codes or your private ticket code.</p></div>',
    });
    return result.sent === true;
  } catch {
    return false;
  }
}

export function optInMail(email, id, code) {
  return mail(
    email,
    id,
    'Confirm email alerts',
    '<p>To get updates for this conversation, enter this code in FlexHire Assistant within 15 minutes.</p><strong>' +
      code +
      '</strong><p>If you didn’t request this, ignore this email.</p>',
  );
}

export async function notify(ticket, staff, subscriber, hasText = true) {
  const to = staff ? subscriber : process.env.SUPPORT_EMAIL || process.env.ADMIN_EMAIL;
  const title = staff
    ? hasText
      ? 'Your team replied'
      : 'Ticket ' + ticket.status.toLowerCase()
    : ticket.version === 1
      ? 'New ticket'
      : 'New customer message';
  const body = staff
    ? '<p>On <a href="' +
      host +
      '">FlexHire</a>, open Help → Check ticket and enter your private ticket code. You can turn off email alerts there.</p>'
    : '<p>Open <a href="' +
      host +
      '/admin">Customer support in the admin panel</a> to read and respond.</p>';
  const [, sent] = await Promise.all([
    broadcast(ticket).catch(() => console.warn('Support live update delayed')),
    mail(to, ticket.id, title, body),
  ]);
  return !to ? 'off' : sent ? 'sent' : 'failed';
}
