import { db } from '../db/database.js';

export function loadCustomProblemMeta(problemRef) {
  const ref = String(problemRef || '').trim();
  if (!ref.startsWith('cprob_')) return null;
  const row = db.prepare('SELECT * FROM org_custom_problems WHERE id = ?').get(ref);
  if (!row) return null;
  let cases = [];
  try {
    cases = JSON.parse(row.test_cases_json || '[]');
  } catch {
    cases = [];
  }
  return {
    id: row.id,
    title: row.title,
    difficulty: row.difficulty || 'Medium',
    description: row.description,
    functionName: { js: row.function_name_js || 'solve', py: row.function_name_py || 'solve' },
    starter: {
      javascript:
        row.starter_js ||
        `function ${row.function_name_js || 'solve'}(input) {\n  // TODO: Implement\n  return null;\n}`,
      python:
        row.starter_py ||
        `def ${row.function_name_py || 'solve'}(input):\n    # TODO: Implement\n    return None`,
      sql: row.starter_sql || 'SELECT name, salary FROM employees ORDER BY salary DESC;',
    },
    cases,
  };
}

// --- Automated LeetCode & Coding Judge Runner Endpoint ---
export function permitsCompiler(interview, language) {
  if (
    !interview.terminal_required &&
    (!interview.leetcode_problem || interview.leetcode_problem === 'None')
  )
    return false;
  const allowed = (interview.compiler_languages || 'javascript,python,sql')
    .toLowerCase()
    .split(',')
    .map((s) => s.trim());
  return allowed.includes(language);
}
