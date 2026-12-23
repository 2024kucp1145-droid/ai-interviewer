import { termsFeed } from './termsFeed.js';
import express from 'express';
import { authenticateWorkspace } from '../auth/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { adminStore as sql } from '../db/adminStore.js';
import { sendPlatformEmail } from '../services/notifications/emailService.js';
import { emailSchema, candidateAge, registrationAge, handleAge, protectInterview } from './age.js';
import { beginVerification, configured } from './didit.js';
import { digest, ready, subject, unsubscribe } from './store.js';

const codePattern = /^[a-f0-9]{64}$/;
function page(res, title, body) {
  return res.type('html')
    .send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FlexHire · ${title}</title>
  <style>body{background:#f4f9ff;color:#163157;font:16px/1.6 system-ui;margin:0;padding:8vh 16px}main{max-width:520px;margin:auto;background:white;padding:clamp(18px,5vw,40px);border:1px solid #b4d3fa;border-radius:18px}b,a{color:#1455c5}h1{line-height:1.2}button{font:inherit;background:#1455c5;color:white;border:none;border-radius:10px;padding:10px 18px;cursor:pointer;margin-top:14px}button[value=decline]{background:#e5efff;color:#142f54}</style>
${termsFeed}
</head><body><main><b>FlexHire</b><h1>${title}</h1>${body}</main></body></html>`);
}
export function registerPrivacy(app) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy':
        "default-src 'none'; script-src https://cdn.termsfeedtag.com/plugins/pc/v1/f9d83158a21a4700847bc7f5756f3c9c/ https://cdn.termsfeedtag.com/plugins-code/pc/v1/; connect-src https://cdn.termsfeedtag.com/plugins-api/pc/v1/ https://cdn.termsfeedtag.com/plugins-api-w/pc/v1/; img-src data: https://cdn.termsfeedtag.com; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://*.didit.me",
    });
    next();
  });
  router.use(express.urlencoded({ extended: false, limit: '4kb' }));
  // Hosted authentication templates do not have the per-address opt-out token.
  router.get('/preferences', (_req, res) =>
    page(
      res,
      'Email preferences',
      '<p>Enter your email to receive a private unsubscribe link.</p><form method="post"><label>Email <input name="email" type="email" required maxlength="254"></label><br><button>Send unsubscribe link</button></form>',
    ),
  );
  router.post(
    '/preferences',
    createRateLimiter({ windowMs: 900000, max: 4, keyPrefix: 'mail-preferences' }),
    async (req, res) => {
      const email = emailSchema.safeParse(req.body?.email);
      if (!email.success)
        return page(res.status(400), 'Check your address', '<p>Enter a valid email address.</p>');
      const delivery = await sendPlatformEmail({
        to: email.data,
        recipientOnly: true,
        subject: 'Your FlexHire email preferences',
        html: '<p>Use the Unsubscribe button below to switch off optional emails. If you did not request this, ignore this message.</p>',
      });
      if (!delivery.sent)
        return page(
          res.status(503),
          'Delivery failed',
          '<p>Please check your address and try again later.</p>',
        );
      return page(
        res,
        'Check your inbox',
        '<p>Use the Unsubscribe button in the message to confirm.</p>',
      );
    },
  );
  router.get('/unsubscribe/:code', (req, res) => {
    if (!codePattern.test(req.params.code)) return res.sendStatus(404);
    return page(
      res,
      'Unsubscribe from optional emails',
      '<p>Stop interview invitations, feedback, waitlist and completion emails. Sign-in, security, support and guardian messages will still arrive.</p><form method="post"><button name="List-Unsubscribe" value="One-Click">Confirm unsubscribe</button></form>',
    );
  });
  router.post('/unsubscribe/:code', async (req, res) => {
    if (!codePattern.test(req.params.code) || req.body?.['List-Unsubscribe'] !== 'One-Click')
      return res.sendStatus(400);
    await unsubscribe(req.params.code);
    return page(res, 'You’re unsubscribed', '<p>Optional FlexHire emails are now off.</p>');
  });
  const requests = createRateLimiter({ windowMs: 900000, max: 10, keyPrefix: 'parent-requests' });
  const reads = createRateLimiter({ windowMs: 60000, max: 80, keyPrefix: 'age-status' });
  router.use((req, res, next) =>
    req.body?.action === 'request' ? requests(req, res, next) : reads(req, res, next),
  );
  router.post('/workspace', authenticateWorkspace, (req, res) =>
    handleAge(req, res, 'workspace', subject('workspace', req.user.id), req.user.email),
  );
  router.post('/candidate', candidateAge);
  router.post('/registration', registrationAge);
  router.get('/return', (_req, res) =>
    page(
      res,
      'Return to FlexHire',
      '<p>The applicant can now select Check approval on their original screen. Verification may still be in review.</p>',
    ),
  );
  router.all('/parent/:code', async (req, res) => {
    if (!['GET', 'POST'].includes(req.method) || !codePattern.test(req.params.code))
      return res.sendStatus(404);
    await ready();
    const hash = digest(req.params.code);
    const row = await sql.get(
      "SELECT * FROM flexhire_age WHERE link_hash=? AND state='pending' AND expires>?",
      hash,
      Date.now(),
    );
    if (!row)
      return page(
        res.status(410),
        'This link is no longer active',
        '<p>Check the latest request or ask the applicant to check their approval status.</p>',
      );
    if (req.method === 'GET') {
      const purpose =
        row.scope === 'workspace'
          ? 'use the recruiter workspace, manage hiring and handle candidate information'
          : 'participate in an AI-assisted interview. The hiring team may review their resume, answers, audio transcripts, proctoring events and evaluation';
      return page(
        res,
        'Parent or guardian consent',
        `<p>Confirm reference <b>${row.request_id.slice(0, 8)}</b> directly with your child. This request is for permission to ${purpose}.</p>
     <p>Didit will check your government ID, age, selfie and liveness. FlexHire records the decision, consent time and verification reference. See our <a href="/privacy" target="_blank" rel="noopener noreferrer">privacy policy</a>.</p>
     <form method="post"><label><input name="confirm" type="checkbox" value="yes" required> I am 18 or older, I am this applicant’s parent or legal guardian, and I consent to this use and identity verification.</label><br><button name="choice" value="approve">Approve and verify with Didit</button> <button name="choice" value="decline" formnovalidate>Decline</button></form>`,
      );
    }
    const decline = req.body?.choice === 'decline';
    if (
      !decline &&
      (req.body?.choice !== 'approve' || req.body?.confirm !== 'yes' || !configured())
    )
      return res.sendStatus(400);
    const now = Date.now();
    const lock = await sql.run(
      "UPDATE flexhire_age SET state=?,updated=? WHERE link_hash=? AND state='pending' AND expires>?",
      decline ? 'declined' : 'starting',
      now,
      hash,
      now,
    );
    if (!lock.changes) return res.sendStatus(409);
    if (decline) return page(res, 'Request declined', '<p>Access has not been granted.</p>');
    try {
      const session = await beginVerification(row.request_id);
      const result = await sql.run(
        "UPDATE flexhire_age SET state='verifying',verification=?,consent_at=?,link_hash=NULL WHERE request_id=? AND state='starting' AND expires>?",
        session.id,
        now,
        row.request_id,
        Date.now(),
      );
      if (!result.changes) return res.sendStatus(410);
      return res.redirect(303, session.url);
    } catch {
      await sql.run(
        "UPDATE flexhire_age SET state='pending' WHERE request_id=? AND state='starting'",
        row.request_id,
      );
      return page(
        res.status(503),
        'Verification unavailable',
        '<p>Reopen the link in your email to retry.</p>',
      );
    }
  });
  app.use('/api/privacy', router);
  app.use('/i/:token', (req, res, next) =>
    req.method === 'POST' ? protectInterview(req, res, next) : next(),
  );
  app.post('/api/compiler/judge', protectInterview);
  app.post('/api/tts/speak', protectInterview);
}
