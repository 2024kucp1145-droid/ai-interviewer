import { telegramTarget, sendTelegram } from './telegram.js';
import { sendPlatformEmail, getEmailConfig } from '../services/notifications/emailService.js';
import { delivery } from './store.js';
import { describe } from './catalog.js';

export async function channels() {
  const env = process.env;
  const enabled =
    env.INCIDENT_ALERTS_ENABLED === 'true' &&
    env.NODE_ENV !== 'test' &&
    (!env.VERCEL || env.VERCEL_ENV === 'production');
  return {
    // Incident email alerts disabled to preserve transactional email quota; Telegram & Admin Incident Center remain active.
    email: false,
    telegram: enabled && Boolean(await telegramTarget()),
  };
}
export function alertText(row) {
  const { title, severity, solution } = describe(row.kind);
  return [
    'FlexHire · ' + severity.toUpperCase() + ' · ' + title,
    row.opened + ' · ' + row.state,
    row.area + ' · ' + row.route + (row.http ? ' · HTTP ' + row.http : ''),
    'Org ' + (row.org_id || 'unidentified'),
    row.action && row.state === 'auto' ? row.action : '',
    solution,
    'Incident ' + row.id,
    'https://www.flexhire.live/admin?tab=incidents',
  ]
    .filter(Boolean)
    .join('\n');
}
export async function sendChannel(channel, row) {
  const text = alertText(row);
  if (channel === 'email') {
    const html =
      '<pre>' +
      text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
      '</pre>';
    return (
      await sendPlatformEmail({
        to: process.env.INCIDENT_ALERT_EMAIL,
        subject: '[FlexHire] ' + describe(row.kind).title,
        html,
        recipientOnly: true,
      })
    ).sent;
  }
  if (channel !== 'telegram') return false;
  const chat = await telegramTarget();
  return Boolean(chat && (await sendTelegram(chat.id, text)));
}
export async function notify(row, enabled, send = sendChannel) {
  enabled ??= await channels();
  await Promise.all(
    ['email', 'telegram'].map(async (channel) => {
      if (!enabled[channel] || !['pending', 'failed', 'unconfigured'].includes(row[channel]))
        return;
      const claim = await delivery(row.id, channel, 'sending', row[channel]);
      if (!claim.changes) return;
      let accepted = false;
      try {
        accepted = await send(channel, row);
      } catch {
        /* Delivery errors must not create another incident. */
      }
      await delivery(row.id, channel, accepted ? 'accepted' : 'failed', 'sending');
    }),
  );
}
