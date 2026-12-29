let problems;
async function library() {
  if (!problems) {
    const response = await fetch('/problems.json');
    if (!response.ok) throw Error('The local problem library could not load. Try again.');
    problems = await response.json();
  }
  return problems;
}
function chooseCoding() {
  const options = [
    ['manualCode', 'PenLine', 'Add question manually', 'Write your own task and starter code.'],
    ['leetcode', 'Code2', 'LeetCode question', 'Search by title, topic, number or problem URL.'],
    ['promptCode', 'Sparkles', 'Try prompt', 'Describe a coding question and its time limit.'],
  ];
  modal(
    'Coding task',
    '<p>How would you like to add this question?</p><div class="choices">' +
      options
        .map(
          ([a, s, t, d]) =>
            '<button type="button" data-action="' +
            a +
            '"><span class="choiceIcon">' +
            icon(s) +
            '</span><span class="grow">' +
            t +
            '<small>' +
            d +
            '</small></span>' +
            icon('ChevronRight') +
            '</button>',
        )
        .join('') +
      '</div>',
  );
}
function taskText(p) {
  return (
    p.title +
    '\n' +
    p.description.trim() +
    '\nInput: one JSON object with ' +
    Object.keys(p.samples[0][0]).join(', ') +
    '.'
  );
}
function matchesTask(q, p) {
  return [p.title, p.slug, taskText(p), '#' + p.id].some(
    (t) => t.toLowerCase() === q.text.trim().toLowerCase(),
  );
}
function chooseProblem(p, minutes, source) {
  openEditor('code', -1, taskText(p), null, minutes);
  const q = editor.item;
  q.source = source + ' · #' + p.id;
  q.problemId = p.id;
  q.starter =
    'function solve(input) {\n  const { ' +
    Object.keys(p.samples[0][0]).join(', ') +
    ' } = input;\n  // Return the result here\n}';
  drawEditor();
}
async function browseProblems() {
  const problems = await library();
  modal(
    'LeetCode question',
    '<p>' +
      problems.length +
      ' local adaptations with public examples. No account required.</p><label for="searchCode">Find a problem</label><input type="search" id="searchCode" placeholder="Two Sum, #704, stack or LeetCode URL"><div id="problemList"></div>',
    btn('coding', 'Back', 'ArrowLeft'),
  );
  function filter() {
    const term = $('#searchCode')
      .value.toLowerCase()
      .trim()
      .replace(/^.*leetcode\.com\/problems\//, '')
      .split(/[/?]/)[0]
      .replace(/^#/, '');
    const rows = problems.filter((p) =>
      /^\d+$/.test(term)
        ? p.id === term
        : [p.title, p.slug, p.difficulty, ...p.topics].join(' ').toLowerCase().includes(term),
    );
    $('#problemList').innerHTML =
      rows
        .map(
          (p) =>
            '<button class="example" data-action="pickCode" data-index="' +
            p.id +
            '"><span class="grow">#' +
            p.id +
            ' · ' +
            esc(p.title) +
            '<small>' +
            esc(p.topics.join(' · ')) +
            '</small></span><span class="level">' +
            esc(p.difficulty) +
            '</span>' +
            icon('ChevronRight') +
            '</button>',
        )
        .join('') || '<p>No local match. Try another title or add your own question.</p>';
  }
  $('#searchCode').oninput = filter;
  filter();
  $('#searchCode').focus();
}
function promptCode() {
  modal(
    'Try prompt',
    '<p>Describe a topic or name a problem. Review the task before saving.</p><label for="requestCode">Question prompt</label><textarea maxlength="1200" rows="4" id="requestCode" placeholder="Give me a medium dynamic programming question in 20 minutes"></textarea><div class="options">' +
      btn('sampleCode', 'Two Sum in 15 minutes') +
      btn('sampleCode', 'Stack ka ek sawaal 10 min mein') +
      '</div>',
    btn('coding', 'Back', 'ArrowLeft') +
      btn('makeCode', 'Open in editor', 'Pencil') +
      (model === 'Manual'
        ? ''
        : btn('createVerified', 'Generate and check', 'Sparkles', 'primary')),
  );
  $('#requestCode').focus();
}
async function fromPrompt() {
  const text = $('#requestCode').value.trim();
  if (!text) throw Error('Describe the task or enter a problem title.');
  const problems = await library(),
    s = text.toLowerCase().replaceAll('-', ' ');
  const timing = await api('parse', { stage: 'build', text });
  if (timing.minutes != null) validateNumbers(timing.minutes, 1, 180, 'Minutes');
  const number = s.match(/(?:#|leetcode\s*|lc\s*)(\d+)/)?.[1];
  const level = s.match(/\b(easy|medium|hard)\b/)?.[1];
  const candidates = problems.filter((p) => !level || p.difficulty.toLowerCase() === level);
  const byName = problems.find(
    (p) => s.includes(p.title.toLowerCase()) || s.includes(p.slug.replaceAll('-', ' ')),
  );
  const byTopic =
    candidates.find((p) => p.topics.some((t) => s.includes(t.toLowerCase()))) ||
    candidates.find((p) => p.topics.includes('Dynamic Programming') && /\bdp\b/.test(s));
  const selected = number ? problems.find((p) => p.id === number) : byName || byTopic;
  if (selected) return chooseProblem(selected, timing.minutes, 'Prompt');
  const fallback = number ? null : await api('catalog', { text });
  if (fallback) {
    openEditor('code', -1, fallback.text, null, timing.minutes);
    editor.item.source = 'Prompt · Coding task';
    editor.item.title = fallback.title;
    return;
  }
  openEditor('code', -1, text, null, timing.minutes);
  editor.item.source = 'Prompt · Custom';
  $('#error').textContent = 'No exact local match. Your prompt is kept as an editable custom task.';
}
function caseTools(q) {
  return (
    '<div class="caseTools">' +
    btn('addCase', 'Add manually', 'Plus') +
    btn('lcCases', 'LeetCode', 'Code2') +
    btn('promptCases', 'Try prompt', 'Sparkles') +
    (model === 'Manual' ? '' : btn('verifyEditor', 'Verify tests', 'Check')) +
    '</div><div id="casePrompt"></div>'
  );
}
function casePanel() {
  collect();
  $('#casePrompt').innerHTML =
    '<label for="caseRequest">Test case prompt</label><textarea id="caseRequest" rows="2" maxlength="500" placeholder="3 edge cases, include negative values"></textarea><div class="row">' +
    btn('examplesAI', 'Generate tests', 'Sparkles', 'primary') +
    btn('dismissCases', 'Cancel') +
    '</div>';
  $('#caseRequest').focus();
}
function asTests(list) {
  return list.map(([a, b]) => ({ input: JSON.stringify(a), expected: JSON.stringify(b) }));
}
function key(value) {
  if (Array.isArray(value)) return value.map(key);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, key(value[k])]),
    );
  return value;
}
function mergeTests(q, rows, source) {
  const keep = q.tests.filter((c) => c.input.trim() || c.expected.trim());
  const code = (s) => {
    try {
      return JSON.stringify(key(JSON.parse(s)));
    } catch {
      return s;
    }
  };
  const inputs = new Set(keep.map((c) => code(c.input)));
  const fresh = rows.filter((c) => {
    const id = code(c.input);
    if (inputs.has(id)) return false;
    inputs.add(id);
    return true;
  });
  if (!fresh.length) throw Error('No new matching cases. Existing inputs have been preserved.');
  if (keep.length + fresh.length > 12)
    throw Error('Up to 12 cases fit. Remove a case or request fewer.');
  q.verified = false;
  q.tests = [...keep, ...fresh];
  q.testSource = source;
  drawEditor();
  $('#cases').scrollIntoView({ block: 'nearest' });
}
async function testSource(mode) {
  collect();
  const q = editor.item;
  if (!q.text) throw Error('Enter a coding question first.');
  const request = $('#caseRequest')?.value.trim() || '';
  const p = (await library()).find((row) => matchesTask(q, row));
  if (mode === 'lcCases') {
    if (!p)
      throw Error(
        'Use an exact library title such as Two Sum, or choose a LeetCode question first. Cases must match the task.',
      );
    q.text = taskText(p);
    mergeTests(q, asTests(p.samples), 'Public examples · #' + p.id);
    return;
  }
  const n = request.match(/\b(\d+|one|two|three|four|ek|do|teen|chaar)\b/i)?.[1]?.toLowerCase();
  const count =
    { one: 1, two: 2, three: 3, four: 4, ek: 1, do: 2, teen: 3, chaar: 4 }[n] ?? Number(n || 3);
  validateNumbers(count, 1, 12, 'Case count');
  let data = p
    ? { tests: asTests([...p.practice, ...p.samples]), source: 'Local practice · #' + p.id }
    : await api('examples', { text: q.text });
  if (data.prompt) q.text = data.prompt;
  const filters = [
    [/negative|minus/i, /-\d/],
    [/empty|khali/i, /\[\]|""/],
    [/zero/i, /\b0\b/],
    [/duplicate|repeat/i, /(-?\d+),\s*\1(?=[,\]])/],
  ];
  const wanted = filters.filter(([phrase]) => phrase.test(request));
  const score = (c) => wanted.filter(([, pattern]) => pattern.test(c.input)).length;
  const fresh = data.tests
    .filter((t) => !q.tests.some((c) => c.input === t.input))
    .filter((t) => !wanted.length || score(t) > 0)
    .sort((a, b) => score(b) - score(a));
  if (wanted.length && !score(fresh[0] || { input: '' }))
    throw Error('No matching practice case. Add that input and output manually.');
  const rows = fresh.slice(0, count);
  mergeTests(q, rows, data.source);
  if (rows.length < count)
    $('#error').textContent = 'Only ' + rows.length + ' new examples available. Add more manually.';
}
