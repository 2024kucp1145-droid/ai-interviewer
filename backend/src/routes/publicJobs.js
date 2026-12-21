import { claimRegistration } from '../privacy/age.js';
import { needsAge } from '../privacy/store.js';
import crypto from 'crypto';
import { hiringBlocked } from '../interview/hiring.js';
import { db } from '../db/database.js';
import { signToken } from '../auth/auth.js';
import {
  dispatchCandidateNotification,
  buildInterviewRulesText,
} from '../services/notifications/dispatchService.js';
import {
  persistInterviewToPostgres,
  hydrateJobByIdFromPostgres,
} from '../services/supabaseLiveSync.js';

export function registerPublicJobsRoutes(app) {
  // --- Public Job Info & Candidate Self-Registration Direct Link Endpoints ---
  app.get('/public/jobs/:id', async (req, res) => {
    try {
      const queryPublicJob = () =>
        db
          .prepare(
            `
      SELECT
        j.id, j.title, j.category, j.purpose, j.experience_required, j.skills,
        j.qualifications, j.jd_text, j.max_minutes, j.max_questions,
        j.show_timer, j.auto_submit_timer,
        j.terminal_required, j.word_editor_required, j.resume_required,
        j.question_mode, j.assessment_rules, j.leetcode_problem, j.compiler_languages,
        o.name as company_name, o.industry as company_industry
      FROM jobs j
      LEFT JOIN organizations o ON j.org_id = o.id
      WHERE j.id = ?
    `,
          )
          .get(req.params.id);

      let job = queryPublicJob();
      if (!job) {
        await hydrateJobByIdFromPostgres(req.params.id);
        job = queryPublicJob();
      }

      // If job was not found in SQLite (e.g. fresh ephemeral container restart on Vercel),
      // check if portable configuration payload was attached via ?d=
      if (!job && req.query.d) {
        try {
          let jsonStr = '';
          try {
            jsonStr = Buffer.from(req.query.d, 'base64url').toString('utf8');
          } catch (e) {
            jsonStr = Buffer.from(req.query.d, 'base64').toString('utf8');
          }
          const decoded = JSON.parse(jsonStr);
          if (decoded && decoded.title) {
            const orgId = decoded.org_id || 'org_default';
            db.prepare(
              `INSERT OR IGNORE INTO organizations (id, name, plan, included_interviews) VALUES (?, ?, 'free_trial', 10)`,
            ).run(orgId, decoded.company_name || 'Technical Hiring Team');

            db.prepare(
              `
            INSERT OR REPLACE INTO jobs (
              id, org_id, title, jd_text, skills, qualifications, level, max_minutes, max_questions,
              interview_type, question_mode, custom_questions, terminal_required, word_editor_required, resume_required,
              purpose, experience_required, assessment_rules, leetcode_problem, compiler_languages, category,
              show_timer, auto_submit_timer
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
            ).run(
              req.params.id,
              orgId,
              decoded.title,
              decoded.jd_text || 'Technical assessment evaluation',
              decoded.skills || 'Core Technical Skills',
              decoded.qualifications || 'Degree in Computer Science or equivalent',
              decoded.level || 'junior',
              decoded.max_minutes || 15,
              decoded.max_questions || 6,
              decoded.interview_type || 'technical',
              decoded.question_mode || 'ai_adaptive',
              decoded.custom_questions || '',
              decoded.terminal_required ? 1 : 0,
              decoded.word_editor_required ? 1 : 0,
              1,
              decoded.purpose || 'job',
              decoded.experience_required || '0-2 Yrs',
              decoded.assessment_rules || '',
              decoded.leetcode_problem || '',
              decoded.compiler_languages || 'javascript,python,sql',
              decoded.category || 'Software & Tech',
              decoded.show_timer ?? 1,
              decoded.auto_submit_timer ?? 1,
            );

            job = db
              .prepare(
                'SELECT j.*, o.name as company_name FROM jobs j LEFT JOIN organizations o ON j.org_id = o.id WHERE j.id = ?',
              )
              .get(req.params.id);
          }
        } catch (e) {
          console.warn('Notice: could not hydrate job from ?d:', e.message);
        }
      }

      if (!job) {
        return res.status(404).json({ error: 'Interview round not found or has expired.' });
      }

      if (await hiringBlocked(res, job.id)) return;
      res.json(job);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/public/jobs/:id/start', async (req, res) => {
    try {
      const jobId = req.params.id;
      const { name, email, phone, resume_text, source = 'external_link', jobData } = req.body;

      if (!email && !phone) {
        return res
          .status(400)
          .json({ error: 'Please enter at least an Email address or WhatsApp number to proceed.' });
      }

      let job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
      if (!job) {
        await hydrateJobByIdFromPostgres(jobId);
        job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
      }

      // Rehydrate if jobData passed from client
      if (!job && jobData) {
        try {
          const orgId = jobData.org_id || 'org_default';
          db.prepare(
            `INSERT OR IGNORE INTO organizations (id, name, plan, included_interviews) VALUES (?, ?, 'free_trial', 10)`,
          ).run(orgId, jobData.company_name || 'Technical Hiring Team');
          db.prepare(
            `
          INSERT OR REPLACE INTO jobs (id, org_id, title, jd_text, skills, category, max_minutes, max_questions, show_timer, auto_submit_timer)
          VALUES (?, ?, ?, 'Technical Assessment', ?, ?, ?, ?, 1, 1)
        `,
          ).run(
            jobId,
            orgId,
            jobData.title || 'Technical Assessment',
            jobData.skills || 'Core Skills',
            jobData.category || 'Software & Tech',
            jobData.max_minutes || 15,
            jobData.max_questions || 6,
          );
          job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
        } catch (e) {}
      }

      if (!job) return res.status(404).json({ error: 'Interview round not found or has expired.' });

      if (await hiringBlocked(res, job.id)) return;
      // Safeguard: ensure organization exists in organizations table
      if (job.org_id) {
        db.prepare(
          `
        INSERT OR IGNORE INTO organizations (id, name, plan, included_interviews)
        VALUES (?, 'Technical Hiring Team', 'free_trial', 10)
      `,
        ).run(job.org_id);
      }

      const org = db.prepare('SELECT name FROM organizations WHERE id = ?').get(job.org_id);
      const companyName = org ? org.name : 'Technical Hiring Team';

      const cleanName = (name || '').trim() || (email ? email.split('@')[0] : 'Candidate');
      const cleanEmail =
        (email || '').trim().toLowerCase() ||
        (phone ? `wa_${phone.replace(/\D/g, '')}@applicant.local` : '');
      const cleanPhone = (phone || '').trim();

      const candidateId = 'cand_' + crypto.randomUUID();
      if (!(await claimRegistration(job.id, cleanEmail, req.body.ageNonce, candidateId)))
        return needsAge(res);
      const interviewId = 'int_' + crypto.randomUUID();

      // Link expiration: duration + 7 days buffer (10080 minutes)
      const timerMins = (job.max_minutes || 15) + 10080;
      const expiresAt = new Date(Date.now() + timerMins * 60 * 1000).toISOString();

      // Generate portable signed token
      const rawToken = signToken({
        type: 'interview_invite',
        interviewId,
        jobId: job.id,
        orgId: job.org_id,
        candidateId,
        candidateName: cleanName,
        candidateEmail: cleanEmail,
        phone: cleanPhone || null,
        timerMins,
        jobTitle: job.title,
        skills: job.skills,
        max_minutes: job.max_minutes,
        max_questions: job.max_questions,
        interview_type: job.interview_type,
        question_mode: job.question_mode,
        custom_questions: job.custom_questions || '',
        leetcode_problem: job.leetcode_problem || '',
        category: job.category,
      });
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      db.transaction(() => {
        db.prepare(
          `
        INSERT INTO candidates (id, org_id, name, email, phone, resume_text, source)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
        ).run(
          candidateId,
          job.org_id,
          cleanName,
          cleanEmail,
          cleanPhone || null,
          resume_text || '',
          source,
        );

        db.prepare(
          `
        INSERT INTO interviews (id, job_id, candidate_id, token_hash, state, link_timer_minutes, expires_at, source, dispatch_status)
        VALUES (?, ?, ?, ?, 'created', ?, ?, ?, 'dispatched')
      `,
        ).run(interviewId, job.id, candidateId, tokenHash, timerMins, expiresAt, source);
      })();

      const interviewUrl = `/interview.html?token=${rawToken}`;

      await persistInterviewToPostgres(interviewId);

      // Auto-dispatch confirmation to candidate's email or WhatsApp so they have the link saved!
      try {
        const rules = buildInterviewRulesText(job);
        await dispatchCandidateNotification({
          candidateName: cleanName,
          email: email ? cleanEmail : null,
          phone: cleanPhone || null,
          jobTitle: job.title,
          companyName,
          interviewUrl,
          timerMinutes: timerMins,
          rules,
        });
      } catch (e) {
        console.warn('Auto-dispatch error on external registration:', e.message);
      }

      res.json({
        success: true,
        token: rawToken,
        interviewUrl,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
