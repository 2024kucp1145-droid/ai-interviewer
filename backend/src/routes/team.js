import { adminStore, writeBatch } from '../db/adminStore.js';
import crypto from 'crypto';
import { db } from '../db/database.js';
import { signToken, requireAuth } from '../auth/auth.js';
import { logActivity } from '../services/platform/activityService.js';

export function registerTeamRoutes(app, { getUserOrgRole }) {
  function ensureOrgSettingsColumns() {
    try {
      db.exec('ALTER TABLE organizations ADD COLUMN extra_hr_seats INTEGER DEFAULT 0');
    } catch (_) {}
    try {
      db.exec("ALTER TABLE organizations ADD COLUMN preferred_language TEXT DEFAULT 'en'");
    } catch (_) {}
  }

  async function getOrgSeatPolicy(orgId) {
    ensureOrgSettingsColumns();
    const orgRow = db
      .prepare(
        'SELECT COALESCE(extra_hr_seats, 0) as extra_hr_seats FROM organizations WHERE id = ?',
      )
      .get(orgId);
    const paidExtraSeats = Math.max(0, Number(orgRow?.extra_hr_seats) || 0);
    const freeSeats = 1;
    const totalAllowedHrSeats = freeSeats + paidExtraSeats;
    const nonOwnerMembers = (
      await adminStore.get(
        "SELECT COUNT(*) as c FROM users WHERE org_id=? AND approval_status!='suspended' AND COALESCE(org_role,role,'recruiter')!='owner'",
        orgId,
      )
    ).c;
    const pendingInvites = (
      await adminStore.get(
        "SELECT COUNT(*) as c FROM org_team_invites WHERE org_id=? AND status='pending' AND datetime(expires_at)>datetime('now')",
        orgId,
      )
    ).c;
    return {
      freeSeats,
      paidExtraSeats,
      totalAllowedHrSeats,
      usedHrSeats: nonOwnerMembers + pendingInvites,
      pricePerExtraSeatUsd: 5,
    };
  }

  app.get('/org/team', requireAuth, async (req, res) => {
    try {
      const members = await adminStore.all(
        `
      SELECT id, email, full_name, job_title, COALESCE(org_role, role, 'owner') as org_role, is_verified, last_login_at, created_at
      FROM users WHERE org_id = ? AND approval_status!='suspended' ORDER BY created_at ASC
    `,
        req.user.org_id,
      );

      const invites = await adminStore.all(
        `
      SELECT id, email, org_role, status, expires_at, created_at
      FROM org_team_invites WHERE org_id = ? AND status = 'pending' ORDER BY created_at DESC
    `,
        req.user.org_id,
      );

      res.json({
        currentUserRole: getUserOrgRole(req.user.id),
        members,
        invites,
        seatPolicy: await getOrgSeatPolicy(req.user.org_id),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/org/team/invite', requireAuth, async (req, res) => {
    try {
      const callerRole = getUserOrgRole(req.user.id);
      if (callerRole !== 'owner' && callerRole !== 'admin') {
        return res.status(403).json({ error: 'Only organization owners can invite team members.' });
      }

      const seatPolicy = await getOrgSeatPolicy(req.user.org_id);
      if (seatPolicy.usedHrSeats >= seatPolicy.totalAllowedHrSeats) {
        return res.status(402).json({
          error: `Free 1-HR member limit reached (${seatPolicy.usedHrSeats}/${seatPolicy.totalAllowedHrSeats} seats used). Add an extra HR seat for $${seatPolicy.pricePerExtraSeatUsd}/person.`,
          seatPolicy,
        });
      }

      const email = String(req.body?.email || '')
        .toLowerCase()
        .trim();
      const orgRole = ['owner', 'recruiter', 'reviewer'].includes(req.body?.org_role)
        ? req.body.org_role
        : 'recruiter';
      if (orgRole === 'owner' && callerRole !== 'owner')
        return res.status(403).json({ error: 'Only an owner can grant ownership.' });
      if (email.length > 254 || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email)) {
        return res.status(400).json({ error: 'Valid work email is required.' });
      }

      const existingMember = await adminStore.get(
        'SELECT id FROM users WHERE email = ? AND org_id = ?',
        email,
        req.user.org_id,
      );
      if (existingMember) {
        return res
          .status(400)
          .json({ error: 'This user is already a member of your organization.' });
      }

      const rawToken = 'inv_' + crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const inviteId = 'tinv_' + crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      await adminStore.run(
        `
      INSERT INTO org_team_invites (id, org_id, email, org_role, token_hash, invited_by, status, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    `,
        inviteId,
        req.user.org_id,
        email,
        orgRole,
        tokenHash,
        req.user.id,
        expiresAt,
      );

      logActivity({
        action: 'ORG_TEAM_INVITED',
        actorType: 'user',
        actorId: req.user.id,
        actorEmail: req.user.email,
        orgId: req.user.org_id,
        entityType: 'org_team_invite',
        entityId: inviteId,
        details: { invitedEmail: email, orgRole },
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        inviteId,
        inviteToken: rawToken,
        email,
        orgRole,
        expiresAt,
        signupUrl: `/?inviteToken=${rawToken}&email=${encodeURIComponent(email)}`,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/org/team/accept', requireAuth, async (req, res) => {
    try {
      const rawToken = String(req.body?.inviteToken || '').trim();
      if (!rawToken) return res.status(400).json({ error: 'inviteToken is required' });

      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const invite = await adminStore.get(
        `
      SELECT * FROM org_team_invites
      WHERE token_hash = ? AND status = 'pending' AND datetime(expires_at) > datetime('now')
    `,
        tokenHash,
      );

      if (!invite) return res.status(400).json({ error: 'Invalid or expired team invite token.' });
      if (invite.email.toLowerCase() !== req.user.email.toLowerCase()) {
        return res
          .status(403)
          .json({ error: 'This invite was issued for a different email address.' });
      }

      await writeBatch([
        [
          "UPDATE org_team_invites SET status='accepted' WHERE id=? AND status='pending' AND datetime(expires_at)>datetime('now')",
          [invite.id],
          true,
        ],
        [
          "UPDATE users SET org_id=?,org_role=?,role=? WHERE id=? AND org_id=? AND approval_status='approved'",
          [invite.org_id, invite.org_role, invite.org_role, req.user.id, req.user.org_id],
          true,
        ],
      ]);

      const newToken = signToken({
        id: req.user.id,
        org_id: invite.org_id,
        email: req.user.email,
        role: invite.org_role,
      });
      res.json({ success: true, orgId: invite.org_id, orgRole: invite.org_role, token: newToken });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/org/team/:id', requireAuth, async (req, res) => {
    try {
      const callerRole = getUserOrgRole(req.user.id);
      if (callerRole !== 'owner' && callerRole !== 'admin') {
        return res
          .status(403)
          .json({ error: 'Only organization owners can remove team members or invites.' });
      }
      const targetId = req.params.id;
      if (targetId === req.user.id) {
        return res.status(400).json({ error: 'You cannot remove yourself from the organization.' });
      }

      const delInvite = await adminStore.run(
        'DELETE FROM org_team_invites WHERE id = ? AND org_id = ?',
        targetId,
        req.user.org_id,
      );
      if (delInvite.changes > 0) return res.json({ success: true, removedType: 'invite' });

      // Preserve the account and its audit history while immediately revoking access.
      const delUser = await adminStore.run(
        "UPDATE users SET approval_status='suspended' WHERE id=? AND org_id=? AND COALESCE(org_role,role,'recruiter')!='owner'",
        targetId,
        req.user.org_id,
      );
      if (delUser.changes === 0)
        return res.status(404).json({ error: 'Member or invite not found' });

      res.json({ success: true, removedType: 'member' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/org/team/add-seat', requireAuth, async (req, res) => {
    try {
      ensureOrgSettingsColumns();
      const callerRole = getUserOrgRole(req.user.id);
      if (callerRole !== 'owner' && callerRole !== 'admin') {
        return res.status(403).json({ error: 'Only organization owners can add extra HR seats.' });
      }
      const seats = Math.max(1, Math.min(25, parseInt(req.body?.seats, 10) || 1));
      const totalUsd = seats * 5;

      db.prepare(
        'UPDATE organizations SET extra_hr_seats = COALESCE(extra_hr_seats, 0) + ? WHERE id = ?',
      ).run(seats, req.user.org_id);

      logActivity({
        action: 'HR_SEAT_ADDED',
        actorType: 'user',
        actorId: req.user.id,
        actorEmail: req.user.email,
        orgId: req.user.org_id,
        entityType: 'organization',
        entityId: req.user.org_id,
        details: { seatsAdded: seats, chargeUsd: totalUsd, ratePerPersonUsd: 5 },
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        seatsAdded: seats,
        chargeUsd: totalUsd,
        message: `${seats} extra HR seat${seats > 1 ? 's' : ''} ($${totalUsd} total · $5/person) unlocked.`,
        seatPolicy: await getOrgSeatPolicy(req.user.org_id),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/org/preferences', requireAuth, async (req, res) => {
    try {
      ensureOrgSettingsColumns();
      const language =
        String(req.body?.language || 'en')
          .trim()
          .slice(0, 20) || 'en';
      db.prepare('UPDATE organizations SET preferred_language = ? WHERE id = ?').run(
        language,
        req.user.org_id,
      );

      logActivity({
        action: 'SETTINGS_LANGUAGE_UPDATED',
        actorType: 'user',
        actorId: req.user.id,
        actorEmail: req.user.email,
        orgId: req.user.org_id,
        entityType: 'organization',
        entityId: req.user.org_id,
        details: { language },
        ipAddress: req.ip,
      });

      res.json({ success: true, language });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/org/history', requireAuth, async (req, res) => {
    try {
      const limit = Math.min(100, Math.max(5, parseInt(req.query.limit, 10) || 40));
      const rows = db
        .prepare(
          `
      SELECT id, action, actor_type, actor_id, actor_email, actor_name, entity_type, entity_id, details, created_at
      FROM platform_activities
      WHERE org_id = ? OR actor_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `,
        )
        .all(req.user.org_id, req.user.id, limit);

      res.json({ success: true, count: rows.length, activities: rows });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
