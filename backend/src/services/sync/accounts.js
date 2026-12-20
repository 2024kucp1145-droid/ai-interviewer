import { db, isPostgresConfigured } from '../../db/database.js';
import { getPostgresPool } from '../../db/postgres.js';
import { withTimeout } from './timeout.js';

/**
 * Persist an organization and user directly to Supabase PostgreSQL so signups and
 * OAuth sessions remain durable across Vercel serverless cold starts.
 */
export async function persistOrgAndUserToPostgres(org, user) {
  if (!isPostgresConfigured()) return false;
  return withTimeout(
    (async () => {
      try {
        const pool = getPostgresPool();
        if (org?.id) {
          await pool.query(
            `
        INSERT INTO organizations (id, name, website, industry, company_size, country, plan, included_interviews)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (id) DO NOTHING
      `,
            [
              org.id,
              org.name || 'My Organization',
              org.website || null,
              org.industry || null,
              org.company_size || null,
              org.country || null,
              org.plan || 'free_trial',
              org.included_interviews ?? 10,
            ],
          );
        }
        if (user?.id && user?.email) {
          await pool.query(
            `
        INSERT INTO users (id, org_id, full_name, phone, job_title, email, password_hash, role, org_role, is_verified, approval_status, last_login_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CURRENT_TIMESTAMP)
        ON CONFLICT (email) DO UPDATE SET
          full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), users.full_name),
          phone = COALESCE(NULLIF(EXCLUDED.phone, ''), users.phone),
          job_title = COALESCE(NULLIF(EXCLUDED.job_title, ''), users.job_title),
          password_hash = CASE
            WHEN EXCLUDED.password_hash IS NOT NULL AND EXCLUDED.password_hash <> '' AND EXCLUDED.password_hash <> 'supabase_managed_auth'
            THEN EXCLUDED.password_hash
            ELSE users.password_hash
          END,
          is_verified = GREATEST(users.is_verified, EXCLUDED.is_verified),
          approval_status = COALESCE(EXCLUDED.approval_status, users.approval_status),
          last_login_at = CURRENT_TIMESTAMP
      `,
            [
              user.id,
              user.org_id || org?.id || 'org_default',
              user.full_name || user.fullName || 'Hiring Manager',
              user.phone || null,
              user.job_title || user.jobTitle || 'Recruiter',
              user.email.toLowerCase().trim(),
              user.password_hash || 'supabase_managed_auth',
              user.role || 'owner',
              user.org_role || user.role || 'owner',
              user.is_verified ? 1 : 0,
              user.approval_status || 'approved',
            ],
          );
        }
        return true;
      } catch (err) {
        console.warn('⚠️ Postgres user/org persistence notice:', err.message);
        return false;
      }
    })(),
    4000,
    false,
  );
}

/**
 * Hydrate a user & their organization from Supabase PostgreSQL into local SQLite on demand
 * (critical for Vercel cold starts where /tmp SQLite begins empty).
 */
export async function hydrateUserFromPostgres({ email = null, id = null } = {}) {
  if (!isPostgresConfigured() || (!email && !id)) return null;
  return withTimeout(
    (async () => {
      try {
        const pool = getPostgresPool();
        const res = email
          ? await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [
              email.trim(),
            ])
          : await pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
        const pgUser = res.rows[0];
        if (!pgUser) return null;

        const orgRes = await pool.query('SELECT * FROM organizations WHERE id = $1 LIMIT 1', [
          pgUser.org_id,
        ]);
        const pgOrg = orgRes.rows[0] || {
          id: pgUser.org_id,
          name: 'My Organization',
          plan: 'free_trial',
          included_interviews: 10,
        };

        db.transaction(() => {
          db.prepare(
            `
        INSERT INTO organizations (id, name, website, industry, company_size, country, plan, included_interviews, discovery_source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          website = excluded.website,
          industry = excluded.industry,
          company_size = excluded.company_size,
          country = excluded.country,
          discovery_source = excluded.discovery_source,
          plan = excluded.plan,
          included_interviews = excluded.included_interviews
      `,
          ).run(
            pgOrg.id,
            pgOrg.name || 'My Organization',
            pgOrg.website || null,
            pgOrg.industry || null,
            pgOrg.company_size || null,
            pgOrg.country || null,
            pgOrg.plan || 'free_trial',
            pgOrg.included_interviews ?? 10,
            pgOrg.discovery_source || null,
          );

          const existingByEmail = db
            .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)')
            .get(pgUser.email);
          if (existingByEmail && existingByEmail.id !== pgUser.id) {
            db.prepare(
              `
          UPDATE users SET
            org_id = ?,
            full_name = ?,
            phone = ?,
            job_title = ?,
            password_hash = ?,
            role = ?,
            org_role = ?,
            is_verified = ?,
            approval_status = ?,
            last_login_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `,
            ).run(
              pgOrg.id,
              pgUser.full_name || 'Hiring Manager',
              pgUser.phone || '',
              pgUser.job_title || 'Recruiter',
              pgUser.password_hash || 'supabase_managed_auth',
              pgUser.role || 'owner',
              pgUser.org_role || pgUser.role || 'owner',
              pgUser.is_verified ? 1 : 0,
              pgUser.approval_status || 'approved',
              existingByEmail.id,
            );
          } else {
            db.prepare(
              `
          INSERT INTO users (id, org_id, full_name, phone, job_title, email, password_hash, role, org_role, is_verified, verification_code, approval_status, last_login_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(id) DO UPDATE SET
            org_id = excluded.org_id,
            org_role = excluded.org_role,
            role = excluded.role,
            password_hash = excluded.password_hash,
            is_verified = excluded.is_verified,
            approval_status = excluded.approval_status
        `,
            ).run(
              pgUser.id,
              pgOrg.id,
              pgUser.full_name || 'Hiring Manager',
              pgUser.phone || '',
              pgUser.job_title || 'Recruiter',
              pgUser.email.toLowerCase().trim(),
              pgUser.password_hash || 'supabase_managed_auth',
              pgUser.role || 'owner',
              pgUser.org_role || pgUser.role || 'owner',
              pgUser.is_verified ? 1 : 0,
              pgUser.verification_code || null,
              pgUser.approval_status || 'approved',
            );
          }
        })();

        return db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(pgUser.email);
      } catch (err) {
        console.warn('⚠️ Postgres user hydration notice:', err.message);
        return null;
      }
    })(),
    4000,
    null,
  );
}
