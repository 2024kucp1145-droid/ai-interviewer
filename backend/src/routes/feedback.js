import { adminStore } from '../db/adminStore.js';
import crypto from 'crypto';
import { db } from '../db/database.js';
import { logActivity } from '../services/platform/activityService.js';
import {
  sendFeedbackThankYouEmail,
  sendWaitlistConfirmationEmail,
} from '../services/notifications/emailService.js';

export function registerFeedbackRoutes(app) {
  // --- Lead Magnet Endpoint (Chapter 11.3 #4: Free Interview Questions & Rubric) ---
  app.post('/api/lead-magnet', async (req, res) => {
    try {
      const { name, email, jd_text } = req.body;
      if (!email || !jd_text) {
        return res.status(400).json({ error: 'Email and Job Description (JD) text are required' });
      }

      // Save lead
      const leadId = 'lead_' + crypto.randomUUID();
      db.prepare(
        `
      INSERT INTO leads (id, name, email, vacancies, source)
      VALUES (?, ?, ?, 'lead_magnet_user', 'lead_magnet')
    `,
      ).run(leadId, name || 'Lead Magnet User', email.trim());

      // Extract skills & generate 10 questions + rubric
      const detected = [];
      const keywords = [
        'Python',
        'Java',
        'C++',
        'SQL',
        'JavaScript',
        'TypeScript',
        'Git',
        'React',
        'Node.js',
        'REST APIs',
        'Data Structures',
      ];
      for (const kw of keywords) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`(?:\\b|(?<=\\W))${escaped}(?:\\b|(?=\\W))`, 'i').test(jd_text))
          detected.push(kw);
      }
      const skills =
        detected.length > 0 ? detected : ['Core Programming', 'SQL', 'Problem Solving'];

      const questionsAndRubric = skills
        .flatMap((sk, idx) => [
          {
            id: idx * 2 + 1,
            skill: sk,
            level: 'Basic / Core',
            question: `Can you explain how ${sk} handles fundamental operations, and what data structures or primitives you use most frequently?`,
            rubric: {
              score_1: `Incorrect syntax or unable to define basic ${sk} concepts.`,
              score_3: `Correctly defines primitives and common standard library methods.`,
              score_5: `Explains internal memory representation, performance tradeoffs, and best practices.`,
            },
          },
          {
            id: idx * 2 + 2,
            skill: sk,
            level: 'Practical / Scenario',
            question: `Walk me through a bug or unexpected error you resolved while working with ${sk}. How did you trace and fix it?`,
            rubric: {
              score_1: `Cannot describe concrete debugging steps or error handling.`,
              score_3: `Explains standard stack trace reading, print/logging statements, or try/catch blocks.`,
              score_5: `Demonstrates systematic debugging, root-cause isolation, and preventative testing.`,
            },
          },
        ])
        .slice(0, 10);

      res.json({
        success: true,
        skills,
        questions: questionsAndRubric,
        message: 'Here are 10 tailored technical screening questions with rubrics for your role.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Pilot Waitlist Endpoint (Chapter 11.5) ---
  app.post('/api/waitlist', async (req, res) => {
    try {
      const { name, company, email, phone, vacancies } = req.body;
      if (!email || !String(email).includes('@')) {
        return res.status(400).json({ error: 'Valid email is required' });
      }

      const cleanEmail = email.trim().toLowerCase();
      const leadId = 'lead_' + crypto.randomUUID();
      db.prepare(
        `
      INSERT INTO leads (id, name, company, email, phone, vacancies, source)
      VALUES (?, ?, ?, ?, ?, ?, 'pilot_waitlist')
    `,
      ).run(
        leadId,
        (name || '').trim(),
        (company || '').trim(),
        cleanEmail,
        (phone || '').trim(),
        (vacancies || '').trim(),
      );

      let emailSent = false;
      try {
        const mailRes = await sendWaitlistConfirmationEmail({
          email: cleanEmail,
          name: (name || '').trim(),
          company: (company || '').trim(),
          vacancies: (vacancies || '').trim(),
        });
        emailSent = !!mailRes?.sent;
      } catch (mailErr) {
        console.warn('[Waitlist] Confirmation email error:', mailErr.message);
      }

      res.json({
        success: true,
        emailSent,
        message: emailSent ? `Done! Mail sent to ${cleanEmail}.` : 'Done! Request received.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Platform Feedback Endpoint + Thank You Email Response ---
  app.post('/api/feedback', async (req, res) => {
    try {
      const { name, email, rating, category, message, sourcePage } = req.body || {};
      if (!email || !String(email).includes('@')) {
        return res
          .status(400)
          .json({ error: 'Please provide a valid email address so we can send a response.' });
      }
      const cleanMessage = String(message || '').trim();
      if (cleanMessage.length < 3) {
        return res.status(400).json({ error: 'Please share a brief feedback message.' });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const cleanName = String(name || 'User').trim() || 'User';
      const cleanCategory = String(category || 'general').trim() || 'general';
      const cleanSource = String(sourcePage || 'dashboard').trim() || 'dashboard';
      const parsedRating = parseInt(rating, 10);
      const numericRating = Number.isFinite(parsedRating)
        ? Math.min(5, Math.max(1, parsedRating))
        : 5;
      const feedbackId = 'fb_' + crypto.randomUUID();

      await adminStore.run(
        `
      INSERT INTO feedbacks (id, user_name, user_email, rating, category, message, source_page, email_sent)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    `,
        feedbackId,
        cleanName,
        cleanEmail,
        numericRating,
        cleanCategory,
        cleanMessage,
        cleanSource,
      );

      let emailSent = false;
      try {
        const mailRes = await sendFeedbackThankYouEmail({
          email: cleanEmail,
          name: cleanName,
          rating: numericRating,
          category: cleanCategory,
          message: cleanMessage,
        });
        emailSent = !!mailRes?.sent;
        if (emailSent) {
          await adminStore.run('UPDATE feedbacks SET email_sent = 1 WHERE id = ?', feedbackId);
        }
      } catch (mailErr) {
        console.warn('[Feedback] Thank-you email error:', mailErr.message);
      }

      logActivity({
        action: 'FEEDBACK_SUBMITTED',
        actorType: cleanSource === 'candidate_interview' ? 'candidate' : 'user',
        actorEmail: cleanEmail,
        actorName: cleanName,
        entityType: 'feedback',
        entityId: feedbackId,
        details: {
          rating: numericRating,
          category: cleanCategory,
          sourcePage: cleanSource,
          emailSent,
        },
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        id: feedbackId,
        emailSent,
        message: emailSent ? `Done! Mail sent to ${cleanEmail}.` : 'Done! Submitted successfully.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
