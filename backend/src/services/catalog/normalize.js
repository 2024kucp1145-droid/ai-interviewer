function stripHtmlToText(html = '') {
  return String(html || '')
    .replace(/<pre[^>]*>/gi, '\n')
    .replace(/<\/pre>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractConstraintsAndExamples(plainText = '') {
  let description = plainText;
  let constraints = '';
  const examples = [];

  const constraintIdx = plainText.search(/\bConstraints:\s*/i);
  if (constraintIdx >= 0) {
    constraints = plainText
      .slice(constraintIdx)
      .replace(/^Constraints:\s*/i, '')
      .trim();
    description = plainText.slice(0, constraintIdx).trim();
  }

  const exampleRegex = /Example\s*\d*:\s*([\s\S]*?)(?=Example\s*\d*:|Constraints:|$)/gi;
  let match;
  while ((match = exampleRegex.exec(plainText)) !== null && examples.length < 3) {
    const block = match[1].trim();
    const inMatch = /Input:\s*([^\n]+)/i.exec(block);
    const outMatch = /Output:\s*([^\n]+)/i.exec(block);
    if (inMatch || outMatch) {
      examples.push({
        input: inMatch ? inMatch[1].trim() : block.slice(0, 140),
        output: outMatch ? outMatch[1].trim() : '',
      });
    }
  }

  return { description: description || plainText, constraints, examples };
}

function detectFunctionNames(starter = {}) {
  const fn = {};
  if (starter.javascript) {
    const m =
      /(?:var|let|const)\s+([A-Za-z_]\w*)\s*=\s*function|function\s+([A-Za-z_]\w*)\s*\(/.exec(
        starter.javascript,
      );
    if (m) fn.js = m[1] || m[2];
  }
  if (starter.python) {
    const m =
      /def\s+([A-Za-z_]\w*)\s*\((?!self\b)/.exec(starter.python) ||
      /def\s+([A-Za-z_]\w*)\s*\(self/.exec(starter.python);
    if (m) fn.py = m[1];
  }
  return fn;
}

function buildBuggyFromStarter(starter = {}) {
  const buggy = {};
  if (starter.javascript) {
    buggy.javascript = `${starter.javascript}\n// BUG-FIX CHALLENGE: Identify edge-case bugs or implement the broken logic above.`;
  }
  if (starter.python) {
    buggy.python = `${starter.python}\n# BUG-FIX CHALLENGE: Fix any boundary / return errors in this routine.`;
  }
  if (starter.cpp) {
    buggy.cpp = `${starter.cpp}\n// BUG-FIX CHALLENGE: Fix memory / boundary / return errors above.`;
  }
  if (starter.sql) {
    buggy.sql = `${starter.sql}\n-- BUG-FIX CHALLENGE: Fix filter / join / ordering logic.`;
  }
  return buggy;
}

function parseExampleCases(examples = []) {
  const cases = [];
  for (let i = 0; i < examples.length; i++) {
    const ex = examples[i];
    try {
      const inputObj = {};
      const parts = String(ex.input || '').split(/,\s*(?=[A-Za-z_]\w*\s*=)/);
      for (const p of parts) {
        const eq = p.indexOf('=');
        if (eq > 0) {
          const k = p.slice(0, eq).trim();
          const rawV = p.slice(eq + 1).trim();
          try {
            inputObj[k] = JSON.parse(rawV.replace(/'/g, '"'));
          } catch {
            inputObj[k] = rawV;
          }
        }
      }
      let expectedVal = ex.output;
      try {
        expectedVal = JSON.parse(String(ex.output || '').replace(/'/g, '"'));
      } catch {
        if (String(ex.output).trim() === 'true') expectedVal = true;
        else if (String(ex.output).trim() === 'false') expectedVal = false;
      }
      if (Object.keys(inputObj).length > 0 && ex.output !== '') {
        cases.push({
          id: i + 1,
          type: i === 0 ? 'Public' : 'Hidden',
          input: inputObj,
          expected: expectedVal,
        });
      }
    } catch {
      // Ignore unparseable custom formats
    }
  }
  return cases;
}

/**
 * Normalize raw problem records from LeetCode GraphQL, GitHub datasets, or pied API.
 * Explicitly strips `hints` and `companyTags`.
 */
export function normalizeRawLeetCodeItem(raw) {
  const q = raw?.data?.question || raw;
  if (!q || !q.title) return null;

  const frontendId = parseInt(q.questionFrontendId || q.frontend_id || q.id, 10);
  if (!Number.isFinite(frontendId)) return null;

  const slug = String(
    q.titleSlug ||
      q.title_slug ||
      q.slug ||
      q.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
  );
  const id = String(q.id && String(q.id).startsWith('sql_') ? q.id : frontendId);
  const difficultyRaw = String(q.difficulty || 'Medium');
  const difficulty = ['Easy', 'Medium', 'Hard'].includes(difficultyRaw) ? difficultyRaw : 'Medium';

  let topics = [];
  if (Array.isArray(q.topicTags)) {
    topics = q.topicTags.map((t) => (typeof t === 'string' ? t : t?.name)).filter(Boolean);
  } else if (Array.isArray(q.topic_tags)) {
    topics = q.topic_tags.map(String).filter(Boolean);
  } else if (Array.isArray(q.topics)) {
    topics = q.topics.map(String).filter(Boolean);
  }

  const plain = q.content ? stripHtmlToText(q.content) : String(q.description || '');
  const parsed = extractConstraintsAndExamples(plain);
  const finalExamples =
    Array.isArray(q.examples) && q.examples.length > 0 ? q.examples : parsed.examples;
  const finalConstraints = q.constraints || parsed.constraints || '';
  const finalDescription =
    parsed.description || `Solve LeetCode #${frontendId}: ${q.title} (${difficulty}).`;

  const starter = {};
  if (Array.isArray(q.codeSnippets)) {
    for (const snip of q.codeSnippets) {
      const langSlug = String(snip.langSlug || snip.lang || '').toLowerCase();
      if (langSlug === 'javascript') starter.javascript = snip.code;
      else if (langSlug === 'python3' || langSlug === 'python')
        starter.python = starter.python || snip.code;
      else if (langSlug === 'cpp' || langSlug === 'c++') starter.cpp = snip.code;
      else if (langSlug === 'mysql' || langSlug === 'postgresql')
        starter.sql = starter.sql || snip.code;
    }
  } else if (q.starter && typeof q.starter === 'object') {
    Object.assign(starter, q.starter);
  }

  const fnNames = q.function_name || detectFunctionNames(starter);
  const cases =
    Array.isArray(q.cases) && q.cases.length > 0 ? q.cases : parseExampleCases(finalExamples);
  const buggy =
    q.buggy_starter && typeof q.buggy_starter === 'object'
      ? q.buggy_starter
      : buildBuggyFromStarter(starter);

  return {
    id,
    frontend_id: frontendId,
    slug,
    title: String(q.title).trim(),
    difficulty,
    topics,
    category: String(q.categoryTitle || q.category || 'Algorithms'),
    description: finalDescription,
    constraints: finalConstraints,
    examples: finalExamples,
    starter,
    buggy_starter: buggy,
    test_cases: cases,
    function_name: fnNames,
    time_limit_ms: Number(q.time_limit_ms) || 2000,
    memory_limit_mb: Number(q.memory_limit_mb) || 256,
  };
}
