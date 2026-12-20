import { hiringBlocked } from '../interview/hiring.js';
import { db, isPostgresConfigured, pgExecute } from '../db/database.js';
import { extractTextFromBuffer, parseResumeText } from '../services/documents/resumeParser.js';
import { hydrateInterviewFromPostgres } from '../services/supabaseLiveSync.js';

export function registerResumesRoutes(app, { upload, getOrHydrateInterview }) {
  // --- Resume Parsing & Drag-and-Drop Parser Endpoint (PDF, DOCX, TXT) ---
  app.post('/api/resume/parse', upload.single('resume'), async (req, res) => {
    try {
      let rawText = '';
      if (req.file) {
        const mime = req.file.mimetype || 'application/pdf';
        rawText = await extractTextFromBuffer(req.file.buffer, mime);
      } else if (req.body && req.body.text) {
        rawText = req.body.text;
      } else {
        return res.status(400).json({ error: 'No resume file or text provided' });
      }

      if (!rawText || rawText.trim().length === 0) {
        return res
          .status(400)
          .json({ error: 'Could not extract readable text from the provided file.' });
      }

      const parsed = parseResumeText(rawText);
      res.json({
        success: true,
        message: 'Resume parsed successfully',
        data: parsed,
      });
    } catch (err) {
      console.error('Resume parse error:', err);
      res.status(500).json({ error: 'Failed to parse resume: ' + err.message });
    }
  });

  // Candidate resume upload/update in candidate room
  app.post('/i/:token/resume', upload.single('resume'), async (req, res) => {
    try {
      if (!getOrHydrateInterview(req.params.token))
        await hydrateInterviewFromPostgres(req.params.token);
      const interview = getOrHydrateInterview(req.params.token);
      if (!interview) return res.status(404).json({ error: 'Interview not found' });
      if (
        !['completed', 'report_ready', 'disqualified'].includes(interview.state) &&
        (await hiringBlocked(res, interview.job_id))
      )
        return;

      let rawText = '';
      if (req.file) {
        const mime = req.file.mimetype || 'application/pdf';
        rawText = await extractTextFromBuffer(req.file.buffer, mime);
      } else if (req.body && req.body.text) {
        rawText = req.body.text;
      } else {
        return res.status(400).json({ error: 'No resume file or text provided' });
      }

      if (typeof rawText !== 'string' || !rawText.trim()) {
        return res
          .status(400)
          .json({ error: 'No readable resume text found. Try a text-based PDF or TXT file.' });
      }
      const parsed = parseResumeText(rawText);
      const summary = parsed.summary?.trim() || rawText.trim().slice(0, 4000);
      if (isPostgresConfigured()) {
        const updated = await pgExecute('UPDATE candidates SET resume_text = $1 WHERE id = $2', [
          summary,
          interview.candidate_id,
        ]);
        if (!updated)
          return res.status(409).json({ error: 'Please reload the invitation and try again.' });
      }
      db.prepare('UPDATE candidates SET resume_text = ? WHERE id = ?').run(
        summary,
        interview.candidate_id,
      );

      res.json({
        success: true,
        message: 'Resume successfully parsed and attached to interview session',
        data: parsed,
      });
    } catch (err) {
      console.error('Candidate resume upload error:', err);
      res.status(500).json({ error: 'Failed to process resume: ' + err.message });
    }
  });
}
