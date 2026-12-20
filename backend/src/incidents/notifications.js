import { sendPlatformEmail, getEmailConfig } from '../services/notifications/emailService.js';
import { delivery } from './store.js';
import { describe } from './catalog.js';

export function channels() {
  const env = process.env;
  const enabled =
    env.INCIDENT_ALERTS_ENABLED === 'true' &&
    env.NODE_ENV !== 'test' &&
    (!env.VERCEL || env.VERCEL_ENV === 'production');
  return {
    email:
      enabled &&
      Boolean(env.INCIDENT_ALERT_EMAIL) &&
      ['smtp', 'resend'].includes(getEmailConfig().provider),
    whatsapp:
      enabled &&
      Boolean(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && env.INCIDENT_WHATSAPP_GROUP_ID),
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
    'https://www.flexhire.live/admin#incidents',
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
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, INCIDENT_WHATSAPP_GROUP_ID } = process.env;
  if (!/^\d+$/.test(WHATSAPP_PHONE_NUMBER_ID)) return false;
  const res = await fetch(
    'https://graph.facebook.com/v23.0/' + WHATSAPP_PHONE_NUMBER_ID + '/messages',
    {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + WHATSAPP_TOKEN },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'group',
        to: INCIDENT_WHATSAPP_GROUP_ID,
        type: 'text',
        text: { body: text },
      }),
    },
  );
  return res.ok && Boolean((await res.json()).messages?.[0]?.id);
}
export async function notify(row, enabled = channels(), send = sendChannel) {
  await Promise.all(
    ['email', 'whatsapp'].map(async (channel) => {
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
