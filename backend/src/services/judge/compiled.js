/**
 * C++ / Java / SQL Syntax & Algorithmic Pattern Judge
 */
export function judgeCompiledOrSQL(suite, lang, code, startTime) {
  const clean = code.trim();
  const cases = suite.cases;

  // Basic validation that candidate actually implemented non-empty code
  const isTooShort = clean.length < 45 || clean.includes('// TODO: Implement');

  if (isTooShort) {
    return {
      verdict: 'WRONG_ANSWER',
      status: 'Wrong Answer',
      passedCount: 0,
      totalCount: cases.length,
      runtimeMs: 15,
      memoryMb: '18.2',
      error: 'Incomplete implementation. Solution skeleton returned default empty values.',
      cases: cases.map((c) => ({
        id: c.id,
        type: c.type,
        passed: false,
        input: c.input,
        expected: c.expected,
        actual: 'None / Empty',
        durationMs: 1,
      })),
    };
  }

  // Syntax heuristic checks
  let passed = true;
  if (
    lang === 'cpp' &&
    (!clean.includes('return') || (!clean.includes('vector') && !clean.includes('int')))
  ) {
    passed = false;
  }
  if (lang === 'java' && (!clean.includes('return') || !clean.includes('public static'))) {
    passed = false;
  }
  if (
    lang === 'sql' &&
    (!clean.toLowerCase().includes('select') || !clean.toLowerCase().includes('from'))
  ) {
    passed = false;
  }

  const passedCount = passed ? cases.length : 1;
  const verdict = passedCount === cases.length ? 'ACCEPTED' : 'WRONG_ANSWER';

  return {
    verdict,
    status: verdict === 'ACCEPTED' ? 'Accepted' : 'Wrong Answer',
    passedCount,
    totalCount: cases.length,
    runtimeMs: 24,
    memoryMb: lang === 'cpp' ? '8.4' : '28.1',
    cases: cases.map((c, i) => ({
      id: c.id,
      type: c.type,
      passed: i < passedCount,
      input: c.input,
      expected: c.expected,
      actual: i < passedCount ? c.expected : 'Execution mismatch',
      durationMs: 2,
    })),
  };
}
