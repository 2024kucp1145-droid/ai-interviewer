import { isOwnerEmail, teamRole, teamRoster, teamRows, teamWrite, audit } from '../adminTeam.js';
import { cancelUndelivered, createInvitation } from '../adminInvitations.js';
import { sendPlatformEmail } from '../../services/notifications/emailService.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerTeamRoutes(adminRouter, { requireAdmin }) {
  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Owner-managed platform team
  adminRouter.get(['/team', '/invites'], requireAdmin, async (_req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(await teamRoster());
    } catch (error) {
      recordServerEvent({ level: 'error', source: 'admin.team', message: error.message });
      res.status(503).json({ error: 'Could not load team members.' });
    }
  });

  adminRouter.post('/invites', requireAdmin, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ error: 'Enter a valid teammate email.' });
    try {
      const emailCode = req.body.delivery === 'email';
      const permission = req.body.permission;
      if (!teamRole(permission))
        return res.status(400).json({ error: 'Choose Developer or Administrator.' });
      if (
        isOwnerEmail(email) ||
        (await teamRows('SELECT id FROM users WHERE email=?', [email])).length
      ) {
        return res
          .status(409)
          .json({ error: 'This email already has an account. Manage existing admins in Team.' });
      }
      if (emailCode && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) {
        return res.status(400).json({ error: 'Enter one teammate email address.' });
      }
      const inviteToken = await createInvitation(email, req.admin.id, {
        emailCode,
        permission,
        actor: req.admin.email,
      });
      if (emailCode) {
        const adminUrl = new URL(
          '/admin',
          process.env.PUBLIC_APP_URL || process.env.APP_URL || 'https://www.flexhire.live',
        );
        adminUrl.hash = new URLSearchParams({ invite: inviteToken }).toString();
        const delivery = await sendPlatformEmail({
          to: email,
          recipientOnly: true,
          subject: 'Your FlexHire platform admin invitation',
          html: `<p>You have been invited to register for FlexHire admin access. Your assigned role is <strong>${permission}</strong>. The owner approves each sign-in.</p>
          <p><a href="${adminUrl.href}" rel="noreferrer">Accept invitation</a> to register. If needed, open ${adminUrl.origin}/admin and choose <strong>Join with a code</strong>.</p>
          <p>Your invitation code is <strong>${inviteToken}</strong>.</p>
          <p>Register using this email address within 48 hours. You will receive a separate verification code to finish signup.</p>`,
        }).catch(() => ({ sent: false }));
        if (!delivery.sent) {
          await cancelUndelivered(inviteToken);
          if (/5\.1\.1|no such user|user unknown/i.test(delivery.error || ''))
            return res
              .status(422)
              .json({
                error:
                  'The receiving mail server rejected this address. Check the spelling with your teammate before inviting them again.',
              });
          return res.status(503).json({ error: 'Email delivery failed. Please try again.' });
        }
        await teamWrite([audit('INVITE_SENT', req.admin.email, email, permission)]);
        return res.set('Cache-Control', 'no-store').status(201).json({ sent: true });
      }
      res.set('Cache-Control', 'no-store').status(201).json({ inviteToken });
    } catch (error) {
      recordServerEvent({ level: 'error', source: 'admin.invites', message: error.message });
      res.status(503).json({ error: 'Invitation could not be created.' });
    }
  });
}
