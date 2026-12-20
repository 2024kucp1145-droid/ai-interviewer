import crypto from 'crypto';
import { db } from '../db/database.js';
import { requireAuth } from '../auth/auth.js';

export function registerCustomProblemsRoutes(app, { getUserOrgRole }) {
  // --- Custom Organization Coding & SQL Problem Builder ---
  app.get('/org/problems', requireAuth, (req, res) => {
    try {
      const problems = db
        .prepare('SELECT * FROM org_custom_problems WHERE org_id = ? ORDER BY created_at DESC')
        .all(req.user.org_id);
      res.json({
        problems: problems.map((p) => ({
          ...p,
          test_cases: (() => {
            try {
              return JSON.parse(p.test_cases_json || '[]');
            } catch {
              return [];
            }
          })(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/org/problems', requireAuth, (req, res) => {
    try {
      const callerRole = getUserOrgRole(req.user.id);
      if (callerRole === 'reviewer') {
        return res.status(403).json({ error: 'Reviewers cannot author custom problems.' });
      }

      const title = String(req.body?.title || '')
        .trim()
        .slice(0, 140);
      const difficulty = ['Easy', 'Medium', 'Hard'].includes(req.body?.difficulty)
        ? req.body.difficulty
        : 'Medium';
      const description = String(req.body?.description || '').trim();
      const fnJs =
        String(req.body?.function_name_js || 'solve').replace(/[^a-zA-Z0-9_]/g, '') || 'solve';
      const fnPy =
        String(req.body?.function_name_py || 'solve').replace(/[^a-zA-Z0-9_]/g, '') || 'solve';
      const testCases = Array.isArray(req.body?.test_cases) ? req.body.test_cases : [];

      if (!title || !description) {
        return res.status(400).json({ error: 'Problem title and description are required.' });
      }
      if (testCases.length === 0) {
        return res
          .status(400)
          .json({ error: 'At least one test case with input and expected output is required.' });
      }

      const normalizedCases = testCases.slice(0, 15).map((tc, i) => ({
        id: i + 1,
        type: String(tc.type || '').toLowerCase() === 'hidden' ? 'Hidden' : 'Public',
        input: tc.input && typeof tc.input === 'object' ? tc.input : { arg: tc.input },
        expected: tc.expected,
      }));

      const starterJs =
        String(req.body?.starter_js || '').trim() ||
        `function ${fnJs}(input) {\n  // TODO: Implement\n  return null;\n}`;
      const starterPy =
        String(req.body?.starter_py || '').trim() ||
        `def ${fnPy}(input):\n    # TODO: Implement\n    return None`;
      const starterSql =
        String(req.body?.starter_sql || '').trim() ||
        'SELECT name, salary FROM employees ORDER BY salary DESC;';

      const problemId = 'cprob_' + crypto.randomUUID().slice(0, 8);
      db.prepare(
        `
      INSERT INTO org_custom_problems (id, org_id, title, difficulty, description, function_name_js, function_name_py, starter_js, starter_py, starter_sql, test_cases_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      ).run(
        problemId,
        req.user.org_id,
        title,
        difficulty,
        description,
        fnJs,
        fnPy,
        starterJs,
        starterPy,
        starterSql,
        JSON.stringify(normalizedCases),
      );

      res.json({
        success: true,
        problem: {
          id: problemId,
          title,
          difficulty,
          description,
          function_name_js: fnJs,
          function_name_py: fnPy,
          starter_js: starterJs,
          starter_py: starterPy,
          starter_sql: starterSql,
          test_cases: normalizedCases,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/org/problems/:id', requireAuth, (req, res) => {
    try {
      const del = db
        .prepare('DELETE FROM org_custom_problems WHERE id = ? AND org_id = ?')
        .run(req.params.id, req.user.org_id);
      if (del.changes === 0) return res.status(404).json({ error: 'Custom problem not found' });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
