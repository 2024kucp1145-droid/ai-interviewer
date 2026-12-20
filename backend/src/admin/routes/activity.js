import { adminStore } from '../../db/adminStore.js';
import { getActivities } from '../../services/platform/activityService.js';
import { recordServerEvent } from '../../services/platform/serverMonitorService.js';

export function registerActivityRoutes(adminRouter, { requireAdmin }) {
  // ─────────────────────────────────────────────────────────────────────────────
  // 3. REAL-TIME ACTIVITY STREAM & HIERARCHICAL INTERVIEWER FOLDER TREE
  // ─────────────────────────────────────────────────────────────────────────────

  function safeJsonParse(raw, fallback = null) {
    if (!raw) return fallback;
    if (typeof raw === 'object') return raw;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  async function buildInterviewerActivityTree() {
    const orgRows = await adminStore.all(`
    SELECT id, name, website, industry, company_size, country, plan, included_interviews, created_at
    FROM organizations
    WHERE id != 'org_platform_admins'
    ORDER BY created_at DESC
  `);

    const userRows = await adminStore.all(`
    SELECT id, org_id, full_name, email, phone, job_title, role, is_verified,
           COALESCE(approval_status, 'approved') as approval_status, admin_notes, last_login_at, created_at
    FROM users
    WHERE role != 'superadmin'
    ORDER BY created_at DESC
  `);

    const jobRows = await adminStore.all(`
    SELECT id, org_id, title, category, skills, experience_required, level, purpose,
           max_minutes, max_questions, custom_questions, assessment_rules,
           selected_threshold, borderline_threshold,
           terminal_required, word_editor_required, resume_required, show_timer, auto_submit_timer, created_at
    FROM jobs
    ORDER BY created_at DESC
  `);

    const interviewRows = await adminStore.all(`
    SELECT
      i.id, i.job_id, i.candidate_id, i.state, i.started_at, i.ended_at, i.expires_at,
      i.link_timer_minutes, i.proctor_warnings, i.disqualified_reason, i.proctor_logs,
      i.dispatch_channel, i.dispatch_status, i.source, i.dsa_result,
      j.org_id as job_org_id,
      c.name as candidate_name, c.email as candidate_email, c.phone as candidate_phone,
      c.resume_text, c.consent_at, c.source as candidate_source, c.created_at as candidate_created_at,
      r.json as report_json, r.model as report_model, r.manual_decision, r.created_at as report_created_at,
      r.reviewed_by, r.reviewer_note,
      (SELECT COUNT(*) FROM turns t WHERE t.interview_id = i.id) as turns_count,
      (SELECT COALESCE(SUM(u.input_tokens + u.output_tokens), 0) FROM usage_events u WHERE u.interview_id = i.id) as tokens_used,
      (SELECT COALESCE(SUM(u.est_cost), 0) FROM usage_events u WHERE u.interview_id = i.id) as est_cost
    FROM interviews i
    JOIN jobs j ON i.job_id = j.id
    JOIN candidates c ON i.candidate_id = c.id
    LEFT JOIN reports r ON r.interview_id = i.id
    ORDER BY COALESCE(i.started_at, i.expires_at, c.created_at) DESC
  `);

    const activityRows = (
      await adminStore.all(`
    SELECT id, action, actor_type, actor_id, actor_email, actor_name, org_id, entity_type, entity_id, details, ip_address, created_at
    FROM platform_activities
    ORDER BY created_at DESC
    LIMIT 500
  `)
    ).map((a) => ({ ...a, details: safeJsonParse(a.details, a.details) }));

    const orderRows = await adminStore.all(`
    SELECT id, org_id, type, plan_id, quantity, duration_minutes, amount_usd, status, paid_at, created_at
    FROM billing_orders
    ORDER BY created_at DESC
    LIMIT 250
  `);

    const feedbackRows = await adminStore.all(`
    SELECT id, user_name, user_email, rating, category, message, source_page, email_sent, created_at
    FROM feedbacks
    ORDER BY created_at DESC
    LIMIT 200
  `);

    const orgMap = new Map();
    const emailToOrgId = new Map();
    const userByIdMap = new Map();
    const userByEmailMap = new Map();

    for (const org of orgRows) {
      orgMap.set(org.id, {
        ...org,
        recruiters: [],
        jobs: [],
        activities: [],
        orders: [],
        feedbacks: [],
        summary: {
          recruiterCount: 0,
          jobCount: 0,
          interviewCount: 0,
          completedCount: 0,
          liveCount: 0,
          disqualifiedCount: 0,
          activityCount: 0,
          orderCount: 0,
          feedbackCount: 0,
          attemptedCount: 0,
          successfulCount: 0,
          borderlineCount: 0,
          rejectedCount: 0,
          pendingCount: 0,
          avgScore: null,
          totalTokens: 0,
          totalCostInr: 0,
          lastActiveAt: org.created_at || null,
        },
      });
    }

    function classifyInterviewOutcome(row, report, selectedCutoff = 70, borderlineCutoff = 50) {
      if (row.state === 'disqualified') return 'disqualified';
      if (
        row.manual_decision &&
        ['selected', 'borderline', 'rejected'].includes(row.manual_decision)
      ) {
        return row.manual_decision;
      }
      const score = report?.overall_score;
      if (typeof score === 'number' && Number.isFinite(score)) {
        if (score >= selectedCutoff) return 'selected';
        if (score >= borderlineCutoff) return 'borderline';
        return 'rejected';
      }
      if (row.state === 'completed' || row.state === 'report_ready') {
        const rec = String(report?.recommendation || report?.candidate_verdict || '').toLowerCase();
        if (rec.includes('not ') || rec.includes('no hire') || rec.includes('reject'))
          return 'rejected';
        if (rec.includes('borderline') || rec.includes('review') || rec.includes('hold'))
          return 'borderline';
        if (rec.includes('strong hire') || rec.includes('select') || /\bhire\b/.test(rec))
          return 'selected';
      }
      return 'pending';
    }

    function createSummaryBase(lastTs = null) {
      return {
        interviewCount: 0,
        totalCandidates: 0,
        attemptedCount: 0,
        completedCount: 0,
        successfulCount: 0,
        borderlineCount: 0,
        rejectedCount: 0,
        liveCount: 0,
        disqualifiedCount: 0,
        pendingCount: 0,
        avgScore: null,
        totalTokens: 0,
        totalCostInr: 0,
        lastActivityAt: lastTs || null,
      };
    }

    function ensureOrgNode(orgId, fallbackName = 'Organization Workspace') {
      if (!orgId || orgId === 'org_platform_admins') return null;
      if (!orgMap.has(orgId)) {
        orgMap.set(orgId, {
          id: orgId,
          name: fallbackName,
          website: '',
          industry: '',
          company_size: '',
          country: '',
          plan: 'free_trial',
          included_interviews: 0,
          created_at: null,
          recruiters: [],
          jobs: [],
          activities: [],
          orders: [],
          feedbacks: [],
          summary: {
            recruiterCount: 0,
            jobCount: 0,
            ...createSummaryBase(null),
            activityCount: 0,
            orderCount: 0,
            feedbackCount: 0,
            lastActiveAt: null,
          },
        });
      }
      return orgMap.get(orgId);
    }

    function bumpLatest(orgNode, ts) {
      if (!orgNode || !ts) return;
      if (!orgNode.summary.lastActiveAt || new Date(ts) > new Date(orgNode.summary.lastActiveAt)) {
        orgNode.summary.lastActiveAt = ts;
      }
    }

    function bumpJobLatest(jobNode, ts) {
      if (!jobNode || !ts) return;
      if (
        !jobNode.summary.lastActivityAt ||
        new Date(ts) > new Date(jobNode.summary.lastActivityAt)
      ) {
        jobNode.summary.lastActivityAt = ts;
      }
    }

    const orgScoreAccum = new Map();
    const jobScoreAccum = new Map();
    function recordScore(accumMap, key, score) {
      if (typeof score !== 'number' || !Number.isFinite(score) || !key) return;
      const prev = accumMap.get(key) || { sum: 0, count: 0 };
      prev.sum += score;
      prev.count += 1;
      accumMap.set(key, prev);
    }

    for (const u of userRows) {
      const cleanEmail = (u.email || '').toLowerCase().trim();
      const recNode = {
        ...u,
        activities: [],
        activityCount: 0,
      };
      userByIdMap.set(u.id, recNode);
      if (cleanEmail) userByEmailMap.set(cleanEmail, recNode);
      const orgNode = ensureOrgNode(u.org_id, `${u.full_name || 'Recruiter'} Workspace`);
      if (orgNode) {
        orgNode.recruiters.push(recNode);
        orgNode.summary.recruiterCount += 1;
        if (cleanEmail) emailToOrgId.set(cleanEmail, orgNode.id);
        bumpLatest(orgNode, u.last_login_at || u.created_at);
      }
    }

    const jobMap = new Map();
    for (const j of jobRows) {
      const customQs = safeJsonParse(j.custom_questions, []);
      const jobNode = {
        id: j.id,
        org_id: j.org_id,
        title: j.title,
        category: j.category,
        skills: j.skills,
        experience_required: j.experience_required,
        level: j.level,
        purpose: j.purpose,
        max_minutes: j.max_minutes,
        max_questions: j.max_questions,
        custom_questions_count: Array.isArray(customQs) ? customQs.length : 0,
        assessment_rules: j.assessment_rules,
        selected_threshold: j.selected_threshold ?? 70,
        borderline_threshold: j.borderline_threshold ?? 50,
        terminal_required: Boolean(j.terminal_required),
        word_editor_required: Boolean(j.word_editor_required),
        resume_required: Boolean(j.resume_required),
        show_timer: Boolean(j.show_timer),
        auto_submit_timer: Boolean(j.auto_submit_timer),
        created_at: j.created_at,
        created_by_name: null,
        created_by_email: null,
        interviews: [],
        summary: createSummaryBase(j.created_at),
      };
      jobMap.set(j.id, jobNode);
      const orgNode = ensureOrgNode(j.org_id);
      if (orgNode) {
        orgNode.jobs.push(jobNode);
        orgNode.summary.jobCount += 1;
        bumpLatest(orgNode, j.created_at);
      }
    }

    const interviewMap = new Map();
    for (const row of interviewRows) {
      const report = safeJsonParse(row.report_json, null);
      const proctorLogs = safeJsonParse(row.proctor_logs, []);
      const dsaResult = safeJsonParse(row.dsa_result, row.dsa_result);
      const jobNode = jobMap.get(row.job_id);
      const selectedCutoff = jobNode?.selected_threshold ?? 70;
      const borderlineCutoff = jobNode?.borderline_threshold ?? 50;
      const outcomeCategory = classifyInterviewOutcome(
        row,
        report,
        selectedCutoff,
        borderlineCutoff,
      );
      const attempted = Boolean(
        row.started_at ||
        row.ended_at ||
        ['in_progress', 'completed', 'report_ready', 'disqualified'].includes(row.state),
      );

      let durationSeconds = null;
      if (row.started_at && row.ended_at) {
        const diff = Math.round((new Date(row.ended_at) - new Date(row.started_at)) / 1000);
        if (Number.isFinite(diff) && diff >= 0) durationSeconds = diff;
      }

      const intvNode = {
        id: row.id,
        job_id: row.job_id,
        org_id: row.job_org_id,
        candidate_id: row.candidate_id,
        candidate_name: row.candidate_name,
        candidate_email: row.candidate_email,
        candidate_phone: row.candidate_phone,
        candidate_source: row.candidate_source || row.source || 'direct',
        resume_text: row.resume_text || '',
        invited_at: row.candidate_created_at || null,
        consent_at: row.consent_at,
        state: row.state,
        attempted,
        outcome_category: outcomeCategory,
        manual_decision: row.manual_decision || null,
        started_at: row.started_at,
        ended_at: row.ended_at,
        expires_at: row.expires_at,
        report_created_at: row.report_created_at || null,
        link_timer_minutes: row.link_timer_minutes || null,
        duration_seconds: durationSeconds,
        dispatch_channel: row.dispatch_channel || 'link',
        dispatch_status: row.dispatch_status || 'created',
        proctor_warnings: row.proctor_warnings || 0,
        disqualified_reason: row.disqualified_reason || '',
        proctor_logs: Array.isArray(proctorLogs) ? proctorLogs : [],
        dsa_result: dsaResult || null,
        turns_count: row.turns_count || 0,
        tokens_used: row.tokens_used || 0,
        est_cost: row.est_cost || 0,
        score: report?.overall_score ?? null,
        verdict: report?.candidate_verdict ?? null,
        recommendation: report?.recommendation ?? null,
        overall_summary: report?.overall_summary ?? null,
        hiring_clarification: report?.hiring_clarification ?? null,
        report_model: row.report_model || null,
        reviewed_by: row.reviewed_by || null,
        reviewer_note: row.reviewer_note || null,
        skills_evaluated: Array.isArray(report?.skill_breakdown)
          ? report.skill_breakdown
          : Array.isArray(report?.skills)
            ? report.skills
            : [],
        activities: [],
      };

      interviewMap.set(row.id, intvNode);
      const candEmail = (row.candidate_email || '').toLowerCase().trim();
      if (candEmail && !emailToOrgId.has(candEmail)) {
        emailToOrgId.set(candEmail, row.job_org_id);
      }

      function applyToSummary(summaryObj) {
        summaryObj.interviewCount += 1;
        summaryObj.totalCandidates += 1;
        summaryObj.totalTokens += intvNode.tokens_used;
        summaryObj.totalCostInr += intvNode.est_cost;
        if (attempted) summaryObj.attemptedCount += 1;
        if (row.state === 'completed' || row.state === 'report_ready')
          summaryObj.completedCount += 1;
        else if (row.state === 'in_progress') summaryObj.liveCount += 1;
        else if (row.state === 'disqualified') summaryObj.disqualifiedCount += 1;
        else summaryObj.pendingCount += 1;

        if (outcomeCategory === 'selected') summaryObj.successfulCount += 1;
        else if (outcomeCategory === 'borderline') summaryObj.borderlineCount += 1;
        else if (outcomeCategory === 'rejected') summaryObj.rejectedCount += 1;
      }

      if (jobNode) {
        jobNode.interviews.push(intvNode);
        applyToSummary(jobNode.summary);
        recordScore(jobScoreAccum, jobNode.id, intvNode.score);
        bumpJobLatest(jobNode, row.ended_at || row.started_at || row.candidate_created_at);
      }

      const orgNode = ensureOrgNode(row.job_org_id);
      if (orgNode) {
        applyToSummary(orgNode.summary);
        recordScore(orgScoreAccum, orgNode.id, intvNode.score);
        bumpLatest(orgNode, row.ended_at || row.started_at || row.candidate_created_at);
      }
    }

    for (const jobNode of jobMap.values()) {
      const acc = jobScoreAccum.get(jobNode.id);
      if (acc && acc.count > 0) jobNode.summary.avgScore = Math.round(acc.sum / acc.count);
    }
    for (const orgNode of orgMap.values()) {
      const acc = orgScoreAccum.get(orgNode.id);
      if (acc && acc.count > 0) orgNode.summary.avgScore = Math.round(acc.sum / acc.count);
    }

    const directActivities = [];
    for (const act of activityRows) {
      if (act.entity_type === 'interview' && act.entity_id && interviewMap.has(act.entity_id)) {
        interviewMap.get(act.entity_id).activities.push(act);
      }
      if (act.entity_type === 'job' && act.entity_id && jobMap.has(act.entity_id)) {
        const targetJob = jobMap.get(act.entity_id);
        if (!targetJob.created_by_name && (act.actor_name || act.actor_email)) {
          targetJob.created_by_name = act.actor_name || act.actor_email;
          targetJob.created_by_email = act.actor_email || null;
        }
      }
      const actorEmail = (act.actor_email || '').toLowerCase().trim();
      const recNode =
        (act.actor_id && userByIdMap.get(act.actor_id)) ||
        (actorEmail && userByEmailMap.get(actorEmail));
      if (recNode) {
        recNode.activities.push(act);
        recNode.activityCount += 1;
      }

      const resolvedOrgId =
        act.org_id && act.org_id !== 'org_platform_admins' && orgMap.has(act.org_id)
          ? act.org_id
          : (actorEmail && emailToOrgId.get(actorEmail)) || null;

      if (resolvedOrgId && orgMap.has(resolvedOrgId)) {
        const orgNode = orgMap.get(resolvedOrgId);
        orgNode.activities.push(act);
        orgNode.summary.activityCount += 1;
        bumpLatest(orgNode, act.created_at);
      } else {
        directActivities.push(act);
      }
    }

    const directOrders = [];
    for (const ord of orderRows) {
      if (ord.org_id && orgMap.has(ord.org_id)) {
        const orgNode = orgMap.get(ord.org_id);
        orgNode.orders.push(ord);
        orgNode.summary.orderCount += 1;
        bumpLatest(orgNode, ord.paid_at || ord.created_at);
      } else {
        directOrders.push(ord);
      }
    }

    const directFeedbacks = [];
    for (const fb of feedbackRows) {
      const fbEmail = (fb.user_email || '').toLowerCase().trim();
      const orgId = fbEmail ? emailToOrgId.get(fbEmail) : null;
      if (orgId && orgMap.has(orgId)) {
        const orgNode = orgMap.get(orgId);
        orgNode.feedbacks.push(fb);
        orgNode.summary.feedbackCount += 1;
        bumpLatest(orgNode, fb.created_at);
      } else {
        directFeedbacks.push(fb);
      }
    }

    const organizations = Array.from(orgMap.values()).sort((a, b) => {
      const ta = a.summary.lastActiveAt ? new Date(a.summary.lastActiveAt).getTime() : 0;
      const tb = b.summary.lastActiveAt ? new Date(b.summary.lastActiveAt).getTime() : 0;
      return tb - ta;
    });

    return {
      organizations,
      directActivities,
      directOrders,
      directFeedbacks,
      feedbacks: feedbackRows,
    };
  }

  adminRouter.get('/activity-tree', requireAdmin, async (req, res) => {
    try {
      const tree = await buildInterviewerActivityTree();
      res.json({ success: true, ...tree });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });

  adminRouter.get('/activities', requireAdmin, async (req, res) => {
    try {
      const { limit = 50, offset = 0, action, actorType, entityType } = req.query;
      const data = await getActivities({ limit, offset, action, actorType, entityType });
      res.json({ success: true, ...data });
    } catch (err) {
      recordServerEvent({ level: 'error', source: 'admin', message: err.message });
      res.status(500).json({
        error: process.env.NODE_ENV === 'production' ? 'Admin operation failed.' : err.message,
      });
    }
  });
}
