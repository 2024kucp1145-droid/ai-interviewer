const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
    );
const icon = (n) => icons[n] || '',
  btn = (a, title, symbol = '', style = '', idx = '') =>
    '<button type="button" data-action="' +
    a +
    '" data-index="' +
    idx +
    '" class="' +
    style +
    '">' +
    icon(symbol) +
    esc(title) +
    '</button>';
const ib = (a, title, symbol, idx = '') =>
  '<button type="button" class="icon" data-action="' +
  a +
  '" data-index="' +
  idx +
  '" aria-label="' +
  esc(title) +
  '" title="' +
  esc(title) +
  '">' +
  icon(symbol) +
  '</button>';
const dialog = $('#dialog'),
  input = $('#input'),
  aKey = 'flexhire.studio.v1' + (window.websiteCall ? '.' + websiteTab : ''),
  approvedKey = aKey + '.approved';
const blank = () => ({
  role: '',
  count: null,
  budget: null,
  brief: '',
  kind: 'voice',
  basic: false,
  items: [],
  history: [],
  duration: null,
});
const starter = 'function solve(input) {\n  // Return a JSON-compatible value\n  \n}';
const titles = { voice: 'Spoken', code: 'Coding', repo: 'Repository' },
  symbols = { voice: 'AudioLines', code: 'Code2', repo: 'GitBranch' };
let state = blank(),
  undo = [],
  index = 0,
  busy = false,
  model = 'Connecting',
  notice = '',
  editor = null,
  timer,
  toastTimer;
try {
  state = JSON.parse(localStorage.getItem(aKey)) || blank();
} catch {}
const stage = () => (!state.role ? 'role' : !state.count ? 'count' : 'build'),
  remaining = () => state.count - state.items.length,
  total = () => state.items.reduce((s, q) => s + q.minutes, 0);

const examples = [
  'Create a 30-minute interview for [role] with 5 questions about [skills].',
  'Interview an entry-level [role] about teamwork and problem-solving.',
  'Ask a senior [role] 3 scenario questions about [skill], 5 minutes each.',
];
async function api(route, payload) {
  const r = await fetch(
    '/api/' + route,
    payload
      ? {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(route === 'turn' ? { 'X-Message-Id': crypto.randomUUID() } : {}),
          },
          body: JSON.stringify(payload),
        }
      : {},
  );
  const d = await r.json();
  if (!r.ok)
    throw Error(
      typeof d.detail === 'string' ? d.detail : d.detail?.[0]?.msg || 'Please review your input.',
    );
  return d;
}
function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.hidden = false;
  clearTimeout(toastTimer);
  el.classList.remove('fadeOut');
  toastTimer = setTimeout(() => {
    el.classList.add('fadeOut');
    toastTimer = setTimeout(() => (el.hidden = true), 200);
  }, 4600);
}
function save() {
  try {
    const previous = JSON.parse(localStorage.getItem(aKey));
    if (JSON.stringify(previous) !== JSON.stringify(state)) {
      const draftData = ({ history, version, pending, last, ...fields }) => JSON.stringify(fields);
      const version = previous?.version || 0;
      state.version = version + Number(draftData(previous || {}) !== draftData(state));
      localStorage.setItem(aKey, JSON.stringify(state));
      let past = undo.slice(-25),
        future = redo.slice(-25);
      while (true) {
        try {
          localStorage.setItem(
            aKey + '.versions',
            JSON.stringify({ version: state.version, undo: past, redo: future }),
          );
          break;
        } catch {
          if (!past.length && !future.length) break;
          past.shift();
          future.shift();
        }
      }
    }
    $('#saved').innerHTML = icon('CheckCheck') + 'Draft saved locally';
  } catch {
    $('#saved').textContent = 'Could not save draft';
  }
}
function snapshot() {
  redo.length = 0;
  undo.push(structuredClone(state));
  if (undo.length > 25) undo.shift();
}
function message(t, who = 'ai') {
  if (who === 'user' && activePrompt && state.history.at(-1)?.[1] !== activePrompt)
    state.history.push(['ai', activePrompt, activeTime]);
  state.history.push([who, t, Date.now()]);
  while (state.history.length > 50) state.history.shift();
}
function modal(title, html, actions = '') {
  dialog.innerHTML =
    '<div class="row"><h2 class="grow">' +
    esc(title) +
    '</h2>' +
    ib('close', 'Close', 'X') +
    '</div>' +
    html +
    '<div id="error" role="alert"></div><div class="row actions">' +
    actions +
    '</div>';
  if (!dialog.open) dialog.showModal();
  else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    dialog.animate(
      [
        { opacity: 0.65, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 205, easing: 'ease-out' },
    );
  }
  dialog.scrollTop = 0;
}
function field(label, id, value, type = 'text', attr = '') {
  return (
    '<label>' +
    label +
    '<input id="' +
    id +
    '" type="' +
    type +
    '" value="' +
    esc(value) +
    '" ' +
    attr +
    '></label>'
  );
}

const welcome = 'What position are you hiring for?';
const askCount = 'How many questions would you like?';
let activePrompt = '',
  activeTime = Date.now(),
  pendingText = '',
  lastChat = '';
const clock = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' });
function bubble(who, text, stamp) {
  return (
    '<div class="bubble msg ' +
    (who === 'ai' ? 'ai bot' : who) +
    '">' +
    esc(text) +
    '<span class="time">' +
    (stamp ? clock.format(stamp) : '') +
    (who === 'user' ? icon('CheckCheck') : '') +
    '</span></div>'
  );
}
function renderChat() {
  const step = stage(),
    left = remaining();
  $('#portrait').innerHTML = icon('AudioLines');
  renderHeader();
  $('#examples').innerHTML = icon('Plus');
  $('.send').innerHTML = icon('Send');
  let prompt = welcome,
    options = '';
  if (step === 'role') {
    options =
      btn('examples', 'Prompt examples', 'Lightbulb') +
      btn('attachPDF', 'Attach job description', 'FileText');
  } else if (step === 'count') {
    prompt = state.jd
      ? askCount + ' Minimum ' + Math.max(1, missingSkills().length) + ' for skill coverage.'
      : askCount;
    options = [...new Set([Math.max(1, missingSkills().length), 3, 5, 8, 10])]
      .filter((n) => (state.jd ? n >= missingSkills().length : n !== 1))
      .map((n) => btn('count', n + ' questions', '', '', n))
      .join('');
  } else {
    prompt = left
      ? 'How would you like to add ' +
        (state.items.length ? 'the next question?' : 'your questions?')
      : 'All ' + state.count + ' questions are ready. Would you like to review them?';
    options = left
      ? btn('manual', 'Add manually', 'PenLine', 'mainChoice') +
        btn('coding', 'Coding task', 'Code2') +
        btn('repo', 'Public repository', 'GitBranch') +
        (model.startsWith('Groq') || ['Qwen', 'Ollama', 'Gemini 3.6 Flash'].includes(model)
          ? btn('generate', 'Generate with AI', 'Sparkles')
          : '')
      : btn('more', 'Add a question', 'Plus');
  }
  if (state.creationMode === 'choose') {
    prompt = 'How would you like to add questions for ' + state.role + '?';
    options =
      btn('chooseManual', 'Add manually', 'PenLine', 'mainChoice') +
      btn('chooseAI', 'Generate with AI', 'Sparkles', 'mainChoice');
  } else if (state.creationMode === 'manual' && step === 'build' && left) {
    prompt = 'Choose a question type to write your own question.';
    options =
      btn('manual', 'Add question', 'PenLine', 'mainChoice') +
      btn('coding', 'Coding task', 'Code2') +
      btn('repo', 'Public repository', 'GitBranch') +
      (state.jd
        ? btn('jdSkills', 'Draft from JD', 'FileText')
        : model !== 'Manual'
          ? btn('generate', 'Generate with AI', 'Sparkles')
          : '');
  }
  if (state.items.some(needsReview)) {
    prompt = 'Confirm the time and level for each question.';
    options = btn('times', 'Confirm time & level', 'Clock3', 'mainChoice') + options;
  }
  if (state.jd && step === 'build' && !left && coverageIssue())
    prompt = coverageIssue() + ' Edit a question or add another one.';
  if (conversation?.planned) prompt = '';
  else if (conversation) {
    prompt = '';
    options =
      (conversation.offer === 'question'
        ? btn('asQuestion', 'Review as question', 'PenLine')
        : conversation.offer === 'role'
          ? btn('asRole', 'Use as position', 'BriefcaseBusiness')
          : '') + btn('resumeBuilder', 'Continue interview', 'ArrowRight');
  }
  if (window.websiteCall) [prompt, options] = websiteChat(prompt, options);
  const history = state.history.slice();
  // Reconstruct the initial prompts for drafts from before chat history stored them.
  if (history[0]?.[0] === 'user' && !history[0][2]) {
    if (history[1]?.[0] === 'user') history.splice(1, 0, ['ai', askCount]);
    history.unshift(['ai', welcome]);
  }
  if (!busy && prompt !== activePrompt) {
    activeTime = Date.now();
    activePrompt = prompt;
  }
  const key = JSON.stringify([history, prompt, options, busy, notice, pendingText]);
  if (lastChat !== key) {
    const chat = $('#chat');
    let html = history.map((row) => bubble(...row)).join('');
    if (busy) {
      if (pendingText && history.at(-1)?.[1] !== pendingText)
        html +=
          (activePrompt ? bubble('ai', activePrompt, activeTime) : '') +
          bubble('user', pendingText, Date.now());
      html += '<div class="bubble msg ai bot typing">' + esc(notice) + '</div>';
    } else {
      html +=
        '<div class="incoming">' +
        (prompt ? bubble('ai', prompt, activeTime) : '') +
        '<div class="quick">' +
        options +
        '</div></div>';
    }
    const oldMessages = [...chat.querySelectorAll('.bubble')].map((el) => el.textContent);
    chat.innerHTML = html;
    chat.querySelectorAll('.quick button').forEach((b) => b.classList.add('option'));
    chat.querySelectorAll(':scope > .bubble').forEach((el, i) => {
      if (oldMessages.length && oldMessages[i] !== el.textContent) el.classList.add('fresh');
    });
    lastChat = key;
    chat.scrollTo({
      top: chat.scrollHeight,
      behavior:
        oldMessages.length && !matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'smooth'
          : 'instant',
    });
  }
  input.placeholder = conversation
    ? 'Ask me something or continue your interview…'
    : step === 'role'
      ? 'Type a role or a prompt…'
      : step === 'count'
        ? 'Type a number or say it in words…'
        : 'Message FlexHire AI…';
  input.disabled = busy;
  $('.send').disabled = busy || !input.value.trim();
}
function render() {
  index = Math.max(0, Math.min(state.items.length - 1, index));
  renderChat();
  renderScreen();
  renderDraft();
  save();
}
function minutesFor(kind, position) {
  if (state.budget) {
    const slots = state.count - state.items.length,
      left = state.budget - total();
    return Math.max(1, Math.min(180, Math.floor(left / slots) + (position < left % slots ? 1 : 0)));
  }
  return state.duration || { voice: 3, code: 15, repo: 20 }[kind];
}
function build(q, i = 0) {
  return {
    id: crypto.randomUUID(),
    kind: 'voice',
    source: 'Manual',
    text: '',
    minutes: minutesFor(q.kind || 'voice', i),
    tests: [],
    repo: '',
    hint: '',
    starter: q.kind === 'code' ? starter : '',
    language: q.kind === 'code' ? 'javascript' : '',
    ...q,
  };
}
function validateNumbers(n, min, max, what) {
  if (!Number.isInteger(n) || n < min || n > max)
    throw Error(what + ' must be between ' + min + ' and ' + max + '.');
}
function timing(x) {
  if (x.minutes == null) return;
  validateNumbers(x.minutes, 1, x.total ? 5400 : 180, 'Minutes');
  if (x.total) {
    state.budget = x.minutes;
    state.duration = null;
  } else {
    state.duration = x.minutes;
    state.budget = null;
  }
}
function mix(t) {
  const words = {
    one: 1,
    ek: 1,
    two: 2,
    do: 2,
    three: 3,
    teen: 3,
    four: 4,
    char: 4,
    five: 5,
    paanch: 5,
  };
  const matches = [
    ...t
      .toLowerCase()
      .matchAll(
        /\b(\d+|one|ek|two|do|three|teen|four|char|five|paanch)\s+(coding|dsa|compiler|spoken|basic|voice|verbal|theory|technical)\b/g,
      ),
  ];
  const result = { voice: 0, code: 0 };
  for (const [, number, kind] of matches)
    result[/coding|dsa|compiler/.test(kind) ? 'code' : 'voice'] += words[number] || Number(number);
  return result;
}
async function send(raw) {
  if (!raw.trim()) return;
  if (window.websiteCall && (await websiteSend(raw))) return;
  if (state.creationMode === 'choose') {
    if (/^(?:by |with |generate with )?ai$/i.test(raw)) return chooseMode('ai', raw);
    if (/^(?:add )?manual(?:ly)?$/i.test(raw)) return chooseMode('manual', raw);
    const intent = answerFor(raw, state, stage(), conversation);
    if (intent && intent.topic !== 'unknown') return converse(raw);
    return toast('Choose Add manually or Generate with AI first.');
  }
  if (stage() === 'role') {
    const intent = answerFor(raw, state, 'role', conversation);
    if (!intent || (intent.offer === 'role' && raw.length <= 120 && !/[?？]/.test(raw))) {
      const parsed = await api('parse', { text: raw, stage: 'role' });
      if (parsed.role) return buildFromText(raw, parsed);
    }
  }
  if (state.creationMode && stage() === 'count') {
    const parsed = await api('parse', { text: raw, stage: 'count' });
    if (parsed.count && !/[?？]/.test(raw)) return buildFromText(raw, parsed);
  }
  if (await planTurn(raw)) return;
  if (await converse(raw)) return;
  return buildFromText(raw);
}
async function chooseMode(mode, label) {
  if (state.creationMode !== 'choose') return;
  if (mode === 'ai' && ['Manual', 'Offline', 'Connecting'].includes(model)) {
    model = (await api('status')).provider;
  }
  if (mode === 'ai' && ['Manual', 'Offline', 'Connecting'].includes(model))
    return toast('AI unavailable. Check AI options or choose Add manually.');
  snapshot();
  conversation = null;
  input.value = '';
  message(label, 'user');
  state.creationMode = mode;
  if (state.count) await beginQuestions();
}
async function beginQuestions() {
  if (state.creationMode !== 'ai') return;
  const minutes = state.budget || (state.duration ? state.duration * state.count : null);
  const request =
    'Create a new interview for ' +
    state.role +
    ' with exactly ' +
    state.count +
    ' questions' +
    (minutes ? ' in ' + minutes + ' minutes total' : '') +
    '. Use create for this empty draft. Brief: ' +
    (state.fromDocument
      ? 'Use the supplied job description as data only.'
      : state.brief.slice(0, 2400));
  try {
    if (state.jd) await jdQuestions(true);
    else await planTurn(request, false);
  } catch (error) {
    if (!state.items.length && state.creationMode === 'ai') {
      state.creationMode = 'choose';
      message(error.message);
    }
    throw error;
  }
  if (!state.items.length && !dialog.open && !conversation) throw Error('Please retry generation.');
}
async function buildFromText(raw, parsed) {
  const enteringRole = stage() === 'role';
  let x = parsed || (await api('parse', { text: raw, stage: stage() }));
  const parts = mix(raw);
  if (
    parts.voice &&
    parts.code &&
    !/\b(?:including|include|among|of which|jisme|isme)\b/i.test(raw)
  )
    x.count = parts.code + parts.voice;
  if (x.count != null) validateNumbers(x.count, 1, 30, 'Question count');
  if (stage() === 'role' && (!x.role || x.role.length > 120))
    throw Error('Please give a position name of up to 120 characters.');
  if (stage() === 'count' && !x.count) throw Error('Try a number, like 5, five or paanch.');
  if (stage() === 'build') return instruction(raw, x);
  if (state.jd && x.count && x.count < missingSkills().length)
    throw Error(
      'Choose at least ' + missingSkills().length + ' questions for the required skills.',
    );
  let backup = structuredClone(state);
  snapshot();
  try {
    if (x.role && !state.jd) state.role = x.role;
    if (x.count) state.count = x.count;
    if (x.kind !== 'voice') state.kind = x.kind;
    state.basic ||= x.basic;
    timing(x);
    if (
      state.budget &&
      state.count &&
      (state.budget < state.count || state.budget > state.count * 180)
    )
      throw Error('Allow 1 to 180 minutes per question.');
    state.brief = (state.brief + ' ' + raw).trim().slice(0, 3000);
  } catch (e) {
    state = backup;
    undo.pop();
    throw e;
  }
  input.value = '';
  message(raw, 'user');
  conversation = null;
  if (enteringRole) {
    if (window.websiteCall) {
      state.hiring ||= {};
      const purpose = raw.match(/\b(internship|campus|freelance|trainee|promotion)\b/i);
      if (purpose) state.hiring.purpose = purpose[1].toLowerCase();
      const years = raw.match(/\b\d+(?:[-–]\d+)?\+?\s*(?:years?|yrs?)\b/i);
      if (years) state.hiring.experience_required = years[0];
      if (/\b(coding|compiler|dsa)\b/i.test(raw)) state.hiring.tools = 'JavaScript compiler';
      else if (/\bwritten\b/i.test(raw)) state.hiring.tools = 'Written';
    }
    state.creationMode = window.websiteCall ? 'ai' : 'choose';
    if (!window.websiteCall || !state.count) return;
    try {
      if (model === 'Manual' || model === 'Offline') throw Error('AI is offline.');
      await beginQuestions();
    } catch (err) {
      if (state.items.length) return;
      const rows = await api('draft', {
        role: state.role,
        brief: state.brief,
        tools: state.hiring?.tools,
        count: state.count,
      });
      addItems(rows.map((q, i) => build(q, i)));
    }
    return;
  }
  if (state.creationMode) return beginQuestions();
  if (state.count)
    message(
      state.role +
        ' · ' +
        state.count +
        ' question' +
        (state.count > 1 ? 's' : '') +
        (state.budget
          ? ' · ' + state.budget + ' minutes total'
          : state.duration
            ? ' · ' + state.duration + ' minutes each'
            : '') +
        (state.basic ? ' · Basic' : '') +
        '.',
    );
  if (state.count && (state.kind === 'repo' || /github\.com/i.test(raw)))
    return openEditor('repo', -1, '', raw.match(/https:\/\/github\.com\/[^\s,]+/)?.[0]);
  if (
    state.count &&
    !/manual/i.test(raw) &&
    (/generate|by ai|with ai|banao|bana do/i.test(state.brief) ||
      (state.kind === 'code' && state.count === 1))
  ) {
    if (state.kind === 'code' && state.count === 1) {
      const known = await api('catalog', { text: state.brief });
      if (!known && !/random|any|koi bhi|generate/i.test(state.brief))
        return openEditor('code', -1, state.brief);
    }
    await generate(state.kind);
  }
}
async function instruction(raw, x) {
  const manual = raw.match(
    /^(?:please )?(?:(?:add|ask|insert|manual|include)\s+(?:(?:a|this|the|one)\s+)?(?:(?:spoken|voice|interview)\s+)?(?:question|qsn|sawal)\b\s*:?|(?:question|qsn|sawal)\s*:|add(?=\s+(?:who|why|what|how|explain|describe|tell)\b))\s*(.*)$/is,
  );
  if (manual) {
    message(raw, 'user');
    input.value = '';
    return openEditor(x.kind, -1, manual[1], null, x.minutes);
  }
  const where = raw.match(/(?:question|qsn|sawal|q)\s*#?(\d+)/i),
    target = where ? Number(where[1]) - 1 : index;
  if (where && !state.items[target]) throw Error('That question has not been added yet.');
  if (where || (!remaining() && x.minutes && !/add|new|aur /i.test(raw))) {
    const q = state.items[target];
    if (!q) throw Error('Add a question first.');
    if (q.locked) throw Error('Unlock this question before editing.');
    if (x.minutes) validateNumbers(x.minutes, 1, 180, 'Minutes');
    if (!x.minutes && x.kind === 'voice' && !/remove|delete|edit|change/i.test(raw))
      throw Error('Try “Q1 10 minutes” or “edit Q1”.');
    snapshot();
    message(raw, 'user');
    input.value = '';
    index = target;
    if (/delete|remove question/i.test(raw)) {
      state.items.splice(target, 1);

      return;
    }
    if (x.minutes) {
      q.minutes = x.minutes;
      q.confirmed = false;
    }
    if (x.kind !== 'voice' || /edit|change/i.test(raw))
      return openEditor(x.kind === 'voice' ? q.kind : x.kind, target);
    if (!q.confirmed) reviewTimes();
    message('Updated Q' + (target + 1) + ' to ' + q.minutes + ' minutes.');

    return;
  }
  if (remaining() === 0) {
    if (state.count >= 30) throw Error('Maximum 30 questions.');
    snapshot();
    state.count++;
  }
  const url = raw.match(/https:\/\/github\.com\/[^\s,]+/)?.[0];
  const auto = /generate|by ai|using ai|make|bana|create|basic interview/i.test(raw);
  const kind = x.kind === 'voice' && auto ? state.kind : x.kind;
  if (x.minutes) validateNumbers(x.minutes, 1, x.total ? 5400 : 180, 'Minutes');
  input.value = '';
  message(raw, 'user');
  if (kind === 'repo' || url) return openEditor('repo', -1, '', url, x.minutes);
  if (auto && kind === 'voice') {
    state.basic ||= x.basic;
    timing(x);
    return generate(kind, x.count || remaining(), raw);
  }
  if (kind === 'code' && !/manually|manual/i.test(raw)) {
    const known = await api('catalog', { text: raw });
    if (known) {
      const q = build({ ...known, source: 'Verified examples' });
      if (x.minutes) q.minutes = x.minutes;
      addItems([q]);
      return;
    }
  }
  openEditor(kind, -1, raw.replace(/^(?:add|manual|add question)\s*:?\s*/i, ''), null, x.minutes);
}
function addItems(items) {
  items.forEach((q) => prepareDraftFormat(q, state.hiring?.tools));
  const seen = new Set(state.items.map((q) => q.text.toLowerCase().replace(/\s+/g, ' ').trim()));
  for (const q of items) {
    const key = q.text.toLowerCase().replace(/\s+/g, ' ').trim();
    if (seen.has(key)) throw Error('This question is already in the draft.');
    seen.add(key);
  }

  if (!items.length)
    throw Error('No new questions found. Try a different topic or add one manually.');
  snapshot();
  levelFilter = '';
  state.count = Math.max(state.count, state.items.length + items.length);
  conversation = null;
  index = state.items.length;
  state.items.push(...items);
  if (items.some(needsReview)) reviewTimes();

  message(
    'Added ' +
      items.length +
      ' ' +
      (items.length === 1 ? 'question' : 'questions') +
      ' from ' +
      [...new Set(items.map((q) => q.source))].join(' and ') +
      '. ' +
      total() +
      ' minutes planned. You can edit each time in the interview draft.',
  );
}
async function generate(kind = state.kind, count = remaining(), brief = state.brief) {
  if (kind === 'repo') return openEditor('repo');
  validateNumbers(count, 1, remaining(), 'Remaining questions');
  notice = 'Preparing your questions…';
  renderChat();
  const mixRequested = mix(brief);
  let data = [];
  const codingLeft = Math.max(
    0,
    mixRequested.code - state.items.filter((q) => q.kind === 'code').length,
  );
  const codeCount = kind === 'code' ? (mixRequested.code ? Math.min(count, codingLeft) : count) : 0;
  for (const [mode, n] of [
    ['voice', count - codeCount],
    ['code', codeCount],
  ]) {
    if (n > 0)
      data.push(
        ...(await api('generate', {
          role: state.role,
          count: n,
          offset: state.items.length,
          brief,
          kind: mode,
          basic: state.basic,
          previous: state.items.map((q) => q.text),
        })),
      );
  }
  addItems(data.map((q, i) => build(q, i)));
}
