import { adminStore } from '../../db/adminStore.js';
import { logActivity } from '../../services/platform/activityService.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerUsersRoutes(adminRouter, { requireAdmin }) {
  // ─────────────────────────────────────────────────────────────────────────────
  // 4. USER & RECRUITER MANAGEMENT & APPROVALS
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * List all registered Recruiters and Organizations
   */
  adminRouter.get('/users', requireAdmin, async (req, res) => {
    try {
      const users = await adminStore.all(`
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.phone,
        u.job_title,
        u.role,
        u.is_verified,
        COALESCE(u.approval_status, 'approved') as approval_status,
        u.admin_notes,
        u.last_login_at,
        u.created_at,
        o.id as org_id,
        o.name as org_name,
        o.website as org_website,
        o.industry as org_industry,
        o.company_size as org_size,
        o.country as org_country,
        o.plan as org_plan,
        o.subscription_plan_id as org_subscription_plan_id,
        o.subscription_expires_at as org_subscription_expires_at,
        o.stripe_subscription_status as org_stripe_status,
        o.included_interviews as org_credits,
        (SELECT COUNT(*) FROM jobs j WHERE j.org_id = o.id) as total_jobs,
        (SELECT COUNT(*) FROM interviews i JOIN jobs j ON i.job_id = j.id WHERE j.org_id = o.id) as total_interviews,
        (SELECT COUNT(*) FROM candidates c WHERE c.org_id = o.id) as total_candidates,
        (SELECT COUNT(*) FROM billing_orders bo WHERE bo.org_id = o.id) as total_orders,
        (SELECT COUNT(*) FROM billing_orders bo WHERE bo.org_id = o.id AND bo.status = 'paid') as paid_orders,
        (SELECT COALESCE(SUM(bo.amount_usd), 0) FROM billing_orders bo WHERE bo.org_id = o.id AND bo.status = 'paid') as total_spent_usd,
        (SELECT bo.status FROM billing_orders bo WHERE bo.org_id = o.id ORDER BY bo.created_at DESC LIMIT 1) as latest_order_status
      FROM users u
      LEFT JOIN organizations o ON u.org_id = o.id
      WHERE u.role != 'superadmin'
      ORDER BY u.created_at DESC
    `);

      res.json({
        success: true,
        users,
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  /**
   * Update User Approval Status (Approve / Suspend / Pending)
   */
  adminRouter.put('/users/:id/status', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status, notes } = req.body || {};

      const validStatuses = ['approved', 'pending_approval', 'suspended', 'rejected'];
      if (!validStatuses.includes(status)) {
        return res
          .status(400)
          .json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      }

      const targetUser = await adminStore.get(
        'SELECT id, email, full_name, org_id FROM users WHERE id = ?',
        id,
      );
      if (!targetUser) {
        return res.status(404).json({ error: 'User not found' });
      }

      await adminStore.run(
        `
      UPDATE users
      SET approval_status = ?, admin_notes = COALESCE(?, admin_notes)
      WHERE id = ?
    `,
        status,
        notes || null,
        id,
      );

      await logActivity({
        action: 'USER_STATUS_UPDATED',
        actorType: 'admin',
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorName: req.admin.full_name,
        orgId: targetUser.org_id,
        entityType: 'user',
        entityId: id,
        details: { newStatus: status, previousUser: targetUser.email, notes },
      });

      res.json({
        success: true,
        message: `User ${targetUser.email} status updated to ${status}.`,
        user: { id, email: targetUser.email, approval_status: status },
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  /**
   * Adjust Organization Credits & Subscription Plan
   */
  adminRouter.put('/users/:id/credits', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { creditsDelta, setCredits, plan } = req.body || {};

      const user = await adminStore.get('SELECT id, email, org_id FROM users WHERE id = ?', id);
      if (!user || !user.org_id) {
        return res.status(404).json({ error: 'User or Organization not found' });
      }

      const org = await adminStore.get(
        'SELECT id, included_interviews, plan FROM organizations WHERE id = ?',
        user.org_id,
      );
      if (!org) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      let newCredits = org.included_interviews;
      if (setCredits !== undefined) {
        newCredits = Math.max(0, parseInt(setCredits, 10) || 0);
      } else if (creditsDelta !== undefined) {
        newCredits = Math.max(0, newCredits + (parseInt(creditsDelta, 10) || 0));
      }

      const newPlan = plan || org.plan;

      await adminStore.run(
        `
      UPDATE organizations
      SET included_interviews = ?, plan = ?
      WHERE id = ?
    `,
        newCredits,
        newPlan,
        org.id,
      );

      await logActivity({
        action: 'CREDITS_ADJUSTED',
        actorType: 'admin',
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorName: req.admin.full_name,
        orgId: org.id,
        entityType: 'org',
        entityId: org.id,
        details: {
          previousCredits: org.included_interviews,
          newCredits,
          plan: newPlan,
          targetEmail: user.email,
        },
      });

      res.json({
        success: true,
        message: `Updated organization credits to ${newCredits} and plan to ${newPlan}.`,
        org: { id: org.id, included_interviews: newCredits, plan: newPlan },
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  /**
   * Delete a user and cascade org if requested
   */
  adminRouter.delete('/users/:id', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const user = await adminStore.get(
        'SELECT id, email, org_id, role FROM users WHERE id = ?',
        id,
      );
      if (!user) return res.status(404).json({ error: 'User not found' });

      if (user.role === 'superadmin') {
        return res.status(403).json({ error: 'Cannot delete Superadmin through this endpoint' });
      }

      await adminStore.run("DELETE FROM users WHERE id=? AND role<>'superadmin'", id);

      await logActivity({
        action: 'USER_DELETED',
        actorType: 'admin',
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorName: req.admin.full_name,
        entityType: 'user',
        entityId: id,
        details: { deletedEmail: user.email },
      });

      res.json({ success: true, message: `User ${user.email} deleted.` });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  /**
   * Bulk Action on Users: approve, suspend, or delete
   */
  adminRouter.post('/users/bulk', requireAdmin, async (req, res) => {
    try {
      const { action, userIds } = req.body || {};
      if (!Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({ error: 'userIds must be a non-empty array' });
      }
      if (!['approve', 'suspend', 'delete'].includes(action)) {
        return res.status(400).json({ error: 'Action must be approve, suspend, or delete' });
      }

      let affectedCount = 0;
      const targetStatus =
        action === 'approve' ? 'approved' : action === 'suspend' ? 'suspended' : null;

      const placeholders = userIds.map(() => '?').join(',');
      const where = " WHERE role<>'superadmin' AND id IN (" + placeholders + ')';
      const result =
        action === 'delete'
          ? await adminStore.run('DELETE FROM users' + where, ...userIds)
          : await adminStore.run(
              'UPDATE users SET approval_status=?' + where,
              targetStatus,
              ...userIds,
            );
      affectedCount = result.changes;

      await logActivity({
        action: `ADMIN_BULK_${action.toUpperCase()}`,
        actorType: 'admin',
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorName: req.admin.full_name,
        entityType: 'users',
        details: { action, count: affectedCount, userIds },
      });

      res.json({
        success: true,
        affectedCount,
        message: `Successfully processed bulk ${action} on ${affectedCount} recruiter(s).`,
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
