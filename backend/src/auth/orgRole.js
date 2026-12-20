import { db } from '../db/database.js';

// --- Organization Team & RBAC Management ---
export function getUserOrgRole(userId) {
  const row = db.prepare('SELECT org_role, role FROM users WHERE id = ?').get(userId);
  return row?.org_role || row?.role || 'recruiter';
}
