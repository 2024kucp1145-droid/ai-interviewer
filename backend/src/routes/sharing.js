import crypto from 'crypto';
import { db } from '../db/database.js';
import { requireAuth } from '../auth/auth.js';

export function registerSharingRoutes(app) {
  // --- Expiring Shareable Candidate Report Links ---
  app.post('/interviews/:id/share', requireAuth, (req, res) => {
    try {
      const interview = db
        .prepare(
          `
      SELECT i.id, j.org_id as job_org_id
      FROM interviews i
      JOIN jobs j ON i.job_id = j.id
      WHERE i.id = ? AND (j.org_id = ? OR j.org_id = 'org_default' OR j.org_id IS NULL)
    `,
        )
        .get(req.params.id, req.user.org_id);
      if (!interview) return res.status(404).json({ error: 'Interview not found' });

      const expiresHours = Math.min(
        720,
        Math.max(1, parseInt(req.body?.expiresHours || '72', 10) || 72),
      );
      const hidePii = req.body?.hidePii === false ? 0 : 1;
      const rawToken = 'shr_' + crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const shareId = 'sh_' + crypto.randomUUID();
      const expiresAt = new Date(Date.now() + expiresHours * 3600 * 1000).toISOString();

      db.prepare(
        `
      INSERT INTO report_shares (id, interview_id, org_id, token_hash, hide_pii, expires_at, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      ).run(shareId, interview.id, req.user.org_id, tokenHash, hidePii, expiresAt, req.user.id);

      const shareUrl = `${req.protocol}://${req.get('host')}/share.html?token=${rawToken}`;
      res.json({
        success: true,
        shareId,
        shareUrl,
        token: rawToken,
        hidePii: Boolean(hidePii),
        expiresAt,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/public/share/:shareToken', (req, res) => {
    try {
      const tokenHash = crypto
        .createHash('sha256')
        .update(String(req.params.shareToken || ''))
        .digest('hex');
      const share = db
        .prepare(
          `
      SELECT * FROM report_shares
      WHERE token_hash = ? AND datetime(expires_at) > datetime('now')
    `,
        )
        .get(tokenHash);
      if (!share) return res.status(404).json({ error: 'Share link is invalid or has expired.' });

      const interview = db
        .prepare(
          `
      SELECT i.*, j.title as job_title, j.skills as job_skills, o.name as company_name,
             c.name as candidate_name, c.email as candidate_email, c.phone as candidate_phone
      FROM interviews i
      JOIN jobs j ON i.job_id = j.id
      JOIN organizations o ON j.org_id = o.id
      JOIN candidates c ON i.candidate_id = c.id
      WHERE i.id = ?
    `,
        )
        .get(share.interview_id);
      if (!interview) return res.status(404).json({ error: 'Shared interview not found.' });

      db.prepare('UPDATE report_shares SET view_count = view_count + 1 WHERE id = ?').run(share.id);

      const reportRow = db
        .prepare('SELECT * FROM reports WHERE interview_id = ?')
        .get(interview.id);
      const turns = db
        .prepare(
          'SELECT idx, role, text, skill, level, created_at FROM turns WHERE interview_id = ? ORDER BY idx ASC',
        )
        .all(interview.id);

      const sanitizedInterview = {
        ...interview,
        candidate_email: share.hide_pii ? '[Hidden by recruiter]' : interview.candidate_email,
        candidate_phone: share.hide_pii ? '' : interview.candidate_phone,
        proctor_logs: interview.proctor_logs ? JSON.parse(interview.proctor_logs) : [],
        dsa_result: interview.dsa_result ? JSON.parse(interview.dsa_result) : null,
      };

      res.json({
        success: true,
        hidePii: Boolean(share.hide_pii),
        expiresAt: share.expires_at,
        viewCount: (share.view_count || 0) + 1,
        interview: sanitizedInterview,
        report: reportRow ? JSON.parse(reportRow.json) : null,
        turns,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
