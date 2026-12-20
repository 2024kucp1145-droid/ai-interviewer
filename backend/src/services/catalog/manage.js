import { db } from '../../db/database.js';
import { normalizeRawLeetCodeItem } from './normalize.js';
import { BUILTIN_PROBLEMS } from './builtinProblems.js';

/**
 * Batch insert / upsert normalized problems inside one SQLite transaction.
 * Takes <0.5s for 3,500+ items.
 */
export function importLeetCodeDataset(rawItems = [], sourceLabel = 'imported') {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { imported: 0, skipped: 0, total: getTotalProblemCount() };
  }

  const upsert = db.prepare(`
    INSERT INTO leetcode_problems (
      id, frontend_id, slug, title, difficulty, topics_json, category,
      description, constraints, examples_json, starter_json, buggy_starter_json,
      test_cases_json, function_name_json, time_limit_ms, memory_limit_mb, source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      difficulty = excluded.difficulty,
      topics_json = excluded.topics_json,
      category = excluded.category,
      description = CASE WHEN length(excluded.description) > 40 THEN excluded.description ELSE leetcode_problems.description END,
      constraints = CASE WHEN length(excluded.constraints) > 0 THEN excluded.constraints ELSE leetcode_problems.constraints END,
      examples_json = CASE WHEN excluded.examples_json != '[]' THEN excluded.examples_json ELSE leetcode_problems.examples_json END,
      starter_json = CASE WHEN excluded.starter_json != '{}' THEN excluded.starter_json ELSE leetcode_problems.starter_json END,
      buggy_starter_json = CASE WHEN leetcode_problems.buggy_starter_json = '{}' THEN excluded.buggy_starter_json ELSE leetcode_problems.buggy_starter_json END,
      test_cases_json = CASE WHEN leetcode_problems.test_cases_json = '[]' THEN excluded.test_cases_json ELSE leetcode_problems.test_cases_json END,
      function_name_json = CASE WHEN leetcode_problems.function_name_json = '{}' THEN excluded.function_name_json ELSE leetcode_problems.function_name_json END,
      source = excluded.source
  `);

  let imported = 0;
  let skipped = 0;
  const runTx = db.transaction((items) => {
    for (const raw of items) {
      const p = normalizeRawLeetCodeItem(raw);
      if (!p) {
        skipped++;
        continue;
      }
      try {
        upsert.run(
          p.id,
          p.frontend_id,
          p.slug,
          p.title,
          p.difficulty,
          JSON.stringify(p.topics || []),
          p.category || 'Algorithms',
          p.description,
          p.constraints || '',
          JSON.stringify(p.examples || []),
          JSON.stringify(p.starter || {}),
          JSON.stringify(p.buggy_starter || {}),
          JSON.stringify(p.test_cases || []),
          JSON.stringify(p.function_name || {}),
          p.time_limit_ms || 2000,
          p.memory_limit_mb || 256,
          sourceLabel,
        );
        imported++;
      } catch {
        skipped++;
      }
    }
  });

  runTx(rawItems);
  return { imported, skipped, total: getTotalProblemCount() };
}

export function getTotalProblemCount() {
  try {
    return db.prepare('SELECT COUNT(*) as c FROM leetcode_problems').get()?.c || 0;
  } catch {
    return 0;
  }
}

export function ensureBuiltInLeetCodeSeeded() {
  try {
    const insertIgnore = db.prepare(`
      INSERT OR IGNORE INTO leetcode_problems (
        id, frontend_id, slug, title, difficulty, topics_json, category,
        description, constraints, examples_json, starter_json, buggy_starter_json,
        test_cases_json, function_name_json, time_limit_ms, memory_limit_mb, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 2000, 256, 'builtin')
    `);
    const tx = db.transaction(() => {
      for (const p of BUILTIN_PROBLEMS) {
        insertIgnore.run(
          p.id,
          p.frontend_id,
          p.slug,
          p.title,
          p.difficulty,
          JSON.stringify(p.topics),
          p.category,
          p.description,
          p.constraints,
          JSON.stringify(p.examples),
          JSON.stringify(p.starter),
          JSON.stringify(p.buggy_starter || {}),
          JSON.stringify(p.cases),
          JSON.stringify(p.function_name || {}),
        );
      }
    });
    tx();
  } catch (err) {
    console.warn('[LeetCodeCatalog] Seed notice:', err.message);
  }
}

/**
 * Fetch 3,500–4,100+ current LeetCode questions from open community mirrors (NO hints / NO company tags stored).
 */
export async function syncPublicLeetCodeBank({ source = 'full', limit = 4500 } = {}) {
  const urls =
    source === 'metadata'
      ? ['https://leetcode-api-pied.vercel.app/problems']
      : [
          'https://raw.githubusercontent.com/noworneverev/leetcode-api/master/data/leetcode_questions.json',
          'https://leetcode-api-pied.vercel.app/problems',
        ];

  let lastErr = null;
  for (const url of urls) {
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const rawList = Array.isArray(json)
        ? json
        : Array.isArray(json?.questions)
          ? json.questions
          : [];
      if (rawList.length === 0) continue;

      const sliced = rawList.slice(0, Math.max(1, Number(limit) || 4500));
      const res = importLeetCodeDataset(
        sliced,
        url.includes('github') ? 'leetcode_full_mirror' : 'leetcode_metadata_mirror',
      );
      // Re-apply curated builtin runnable test suites so signature test cases stay intact
      ensureBuiltInLeetCodeSeeded();
      return { ...res, sourceUrl: url };
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(
    lastErr
      ? `Failed to sync LeetCode bank: ${lastErr.message}`
      : 'No upstream LeetCode source reachable',
  );
}
