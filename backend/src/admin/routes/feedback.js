import { adminStore } from '../../db/adminStore.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerFeedbackRoutes(adminRouter, { requireAdmin }) {
  /**
   * List submitted platform/candidate feedbacks
   */
  adminRouter.get('/feedbacks', requireAdmin, async (req, res) => {
    try {
      const feedbacks = await adminStore.all(`
      SELECT id, user_name, user_email, rating, category, message, source_page, email_sent, created_at
      FROM feedbacks
      ORDER BY created_at DESC
      LIMIT 100
    `);
      res.json({ success: true, feedbacks });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  adminRouter.delete('/feedbacks/:id', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const info = await adminStore.run('DELETE FROM feedbacks WHERE id = ?', id);
      if (!info.changes) return res.status(404).json({ error: 'Feedback not found' });
      res.json({ success: true, message: 'Feedback removed.' });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
