import { adminStore } from '../../db/adminStore.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerAuditRoutes(adminRouter, { requireAdmin }) {
  /**
   * Dedicated Admin Audit Log endpoint
   * Provides administrative audit trail with actor filtering & export readiness
   */
  adminRouter.get('/audit-logs', requireAdmin, async (req, res) => {
    try {
      const { limit = 100, offset = 0, adminId } = req.query;
      let sql = `
      SELECT
        a.*,
        u.email as admin_email,
        u.full_name as admin_full_name
      FROM platform_activities a
      LEFT JOIN users u ON a.actor_id = u.id
      WHERE a.actor_type = 'admin' OR a.action LIKE 'ADMIN_%' OR a.action LIKE 'USER_STATUS_%' OR a.action LIKE 'CREDITS_%' OR a.action = 'USER_DELETED'
    `;
      const params = [];
      if (adminId) {
        sql += ' AND a.actor_id = ?';
        params.push(adminId);
      }
      sql += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit, 10), parseInt(offset, 10));

      const logs = await adminStore.all(sql, ...params);
      const countRow = await adminStore.get(`
      SELECT COUNT(*) as total
      FROM platform_activities
      WHERE actor_type = 'admin' OR action LIKE 'ADMIN_%' OR action LIKE 'USER_STATUS_%' OR action LIKE 'CREDITS_%' OR action = 'USER_DELETED'
    `);

      res.json({
        success: true,
        logs,
        total: countRow.total,
        limit: parseInt(limit, 10),
        offset: parseInt(offset, 10),
      });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
