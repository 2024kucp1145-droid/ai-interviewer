// Loaded only by the website shell. Credentials stay in the parent application.
const websiteParams = new URLSearchParams(location.search);
const websiteMode = websiteParams.get('view');
const websiteTab = websiteParams.get('tab');
const studioFields = [
  'purpose',
  'experience_required',
  'qualifications',
  'skills',
  'jd_text',
  'assessment_rules',
  'tools',
  'duration',
  'count',
];
function websiteCall(route, body, event) {
  if (
    route === 'approve' &&
    !body?.hiring?.category?.trim() &&
    /\bsales (?:manager|executive|director|representative|lead)\b/i.test(body?.role || '')
  ) {
    body = { ...body, hiring: { ...body.hiring, category: 'Sales & Business' } };
  }
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(
      () => {
        channel.port1.close();
        reject(Error('The workspace did not respond. Retry.'));
      },
      // Chat can use the worker's full 55–60 second response window.
      route === 'status' ? 12000 : 70000,
    );
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      channel.port1.close();
      if (data.error) reject(Error(data.error));
      else resolve(data.data);
    };
    window.parent.postMessage({ type: 'flexhire-studio', route, body, event }, location.origin, [
      channel.port2,
    ]);
  });
}
const originalFetch = window.fetch.bind(window);
window.fetch = async (url, opt = {}) => {
  if (typeof url !== 'string' || !url.startsWith('/api/') || url.startsWith('/api/studio/'))
    return originalFetch(url, opt);
  const route = url.slice(5);
  const body = opt.body ? JSON.parse(opt.body) : null;
  if (body?.attemptId) body.recordId = websiteAttempts.get(body.attemptId);
  const data = await websiteCall(route, body, opt.headers?.['X-Message-Id']);
  if (route === 'resume/reports') data.forEach((x) => websiteAttempts.set(x.attemptId, x.recordId));
  return Response.json(data);
};
const websiteAttempts = new Map();
const websiteInit = websiteCall('init');
function websiteChat() {
  if (conversation || state.pending) return ['', ''];
  if (!state.role)
    return [
      'What role are you hiring for? Include any skills, timing or questions you have in mind.',
      '',
    ];
  if (!state.count) return ['How many questions should I prepare for ' + state.role + '?', ''];
  if (!state.items.length)
    return ['Tell me what to cover for ' + state.role + ', or type “go ahead”.', ''];
  return ['', ''];
}
function setupSummary() {
  return studioFields
    .map((k) =>
      k === 'duration'
        ? state.budget + ' min'
        : k === 'count'
          ? state.count + ' questions'
          : state.hiring?.[k],
    )
    .filter(Boolean)
    .join(' · ');
}
function websiteReply(text, reply, intent = null) {
  input.value = '';
  message(text, 'user');
  message(reply);
  conversation = intent;
  return true;
}
function sqlReviewPrompt(i) {
  const q = state.items[i];
  const tables = Object.entries(q.tables || {}).map(
    ([name, rows]) =>
      name + ' (' + rows.length + ' rows) ' + JSON.stringify(rows.slice(0, 3)).slice(0, 400),
  );
  return (
    'Q' +
    (i + 1) +
    ' · SQL sample preview\n' +
    tables.join('\n') +
    '\nReview all rows in Edit. Type “confirm SQL Q' +
    (i + 1) +
    '” to use these tables.'
  );
}

// Keep small talk read-only. Route polite requests and follow-ups to the interpreter.
async function websiteSend(raw) {
  const text = raw.trim();
  const confirmSql = text.match(/^confirm sql q(\d+)$/i);
  if (confirmSql) {
    const q = state.items[Number(confirmSql[1]) - 1];
    if (q?.mode !== 'sql' || !Object.keys(q.tables || {}).length || q.locked)
      return websiteReply(text, 'Choose an unlocked SQL question with sample tables.');
    snapshot();
    q.tableConfirmed = true;
    q.confirmed = !!q.difficulty && q.minutes > 0 && !formatIssue(q);
    const next = state.items.findIndex((row) => row.mode === 'sql' && !row.tableConfirmed);
    return websiteReply(
      text,
      'SQL tables confirmed for Q' +
        confirmSql[1] +
        '.' +
        (next < 0 ? '' : '\n' + sqlReviewPrompt(next)),
    );
  }
  const request =
    /^(?:(?:can|could|would) you (?:please )?|please |(?:kya )?(?:tum|aap) )?(?:add|create|generate|build|make|change|set|move|remove|delete|rewrite|lock|unlock|replace|manual|question|show (?:all )?questions)\b/i;
  const advice =
    /^(?:what if|what happens|how (?:can|do|should) I|should (?:I|we)|why|explain|tell me about|agar|kya mujhe)\b/i;
  const practical =
    /^(?:check whether|perform|reverse|write|design|clean|choose|test|implement|predict|find bugs)\b/i.test(
      text,
    );
  const action =
    !advice.test(text) &&
    (practical ||
      /^(?:undo|redo|reset|done|final karo|review interview|go ahead|proceed|show q\d+|q\d+|start)$/i.test(
        text,
      ) ||
      request.test(text) ||
      /\d+\s+(?:nahi|nhi)\s*,?\s*\d+|\b(?:banao|bana do|kar do|karo|rakho|hatao|hata do|daal do|le aao|chahiye)\b/i.test(
        text,
      ));
  const intent = answerFor(text, state, stage(), conversation);
  if (!action && intent?.text && intent.topic !== 'unknown') {
    if (intent.topic === 'plan') {
      const ref = text.match(/\b(?:q|qsn|question|sawal)\s*#?(\d+)/i);
      if (ref) state.last = state.items[Number(ref[1]) - 1]?.id || '';
    }
    return websiteReply(text, intent.text, intent);
  }
  if (!action && intent?.topic === 'idea') return converse(text);
  const asking =
    advice.test(text) ||
    /[?？]$|^(?:what|how|where|when|which|who|kya|kaise|kyun|batao|can you|could you)\b/i.test(
      text,
    );
  if (!action && asking && !state.items.length && !state.pending) {
    let reply;
    if (!['Manual', 'Offline'].includes(model)) {
      try {
        const data = await api('chat', {
          text: text.slice(0, 3000),
          role: state.role,
          history: state.history.slice(-6).map(([who, t]) => [who, t.slice(0, 350)]),
        });
        reply = data.reply?.trim();
      } catch {
        // A failed conversation must never become a job title.
      }
    }
    return websiteReply(
      text,
      reply || 'AI is unavailable right now. Your draft is unchanged. Please retry.',
    );
  }
  if (state.creationMode === 'choose') state.creationMode = 'ai';
  const proceed = /^(?:go ahead|start|generate questions|banao|bana do|haan|yes|proceed)$/i.test(
    text,
  );
  if (
    state.role &&
    !state.items.length &&
    !state.jd &&
    !state.pending &&
    !/^(?:manual|add question|question)\s*:/i.test(text) &&
    (proceed || (!state.count && !asking && !/^(?:undo|redo|reset)$/i.test(text)))
  ) {
    const parsed = await api('parse', { text, stage: 'count' });
    if (parsed.count || proceed) {
      parsed.count ||= state.count || Math.min(5, state.budget || 5);
      state.creationMode = 'ai';
      await buildFromText(text, parsed);
      return true;
    }
    if (parsed.minutes) {
      validateNumbers(parsed.minutes, 1, 5400, 'Duration');
      snapshot();
      state.budget = parsed.minutes;
      state.brief = ((state.brief || '') + ' ' + text).trim().slice(0, 3000);
      return websiteReply(
        text,
        parsed.minutes + ' minutes total. How many questions should I prepare?',
      );
    }
  }
  if (!state.role && !state.pending && !asking && !practical && !state.items.length) {
    if (state.awaitingRole) {
      const role = await api('parse', { text, stage: 'role' });
      if (role.role && !action && !role.count) {
        const parsed = await api('parse', { text: state.awaitingRole, stage: 'count' });
        state.brief = state.awaitingRole;
        delete state.awaitingRole;
        await buildFromText(text, { ...parsed, role: role.role });
        return true;
      }
    }
    const parsed = await api('parse', { text, stage: 'role' });
    if (
      parsed.role &&
      /\b(?:developer|engineer|analyst|designer|manager|intern|scientist|specialist|executive|architect|lead|recruiter|dev|accountant|teacher|consultant)\b/i.test(
        parsed.role,
      )
    ) {
      await buildFromText(text, parsed);
      return true;
    }
    if (parsed.count && !parsed.role) {
      validateNumbers(parsed.count, 1, 30, 'Question count');
      state.awaitingRole = text;
      return websiteReply(text, 'Which role should I prepare these questions for?');
    }
  }
  if (
    state.items.length ||
    state.pending ||
    action ||
    asking ||
    state.count ||
    !['Manual', 'Offline'].includes(model)
  ) {
    if (await planTurn(text)) return true;
    if (state.items.length || asking || state.pending || practical || action)
      return websiteReply(
        text,
        state.role
          ? 'I couldn’t apply that request. Your draft is unchanged. Which question should I work on?'
          : 'Which role should I prepare the interview for?',
      );
  }
  return false;
}
async function websiteOpen() {
  const { job, preset, plan } = await websiteInit;
  if (websiteMode === 'reports') {
    localStorage.setItem(roomKey, JSON.stringify({ role: job.title, room: job.id }));
    await showReports();
    return;
  }
  if (plan) {
    state = {
      ...blank(),
      ...plan,
      items: plan.items.map((x) => ({ ...x, confirmed: true, tableConfirmed: true })),
      setupComplete: true,
      creationMode: 'ai',
    };
  } else if (job || preset) {
    const x = job || preset;
    state = { ...blank(), role: x.title, creationMode: 'ai', hiring: { category: x.category } };
    if (!job && preset?.skills) {
      state.hiring.skills = preset.skills;
      state.hiring.jd_text = preset.jd;
    }
    if (job) {
      for (const key of studioFields) if (job[key]) state.hiring[key] = job[key];
      state.budget = job.max_minutes;
      state.count = job.max_questions;
      state.brief = job.custom_questions || job.jd_text || '';
      if (job.custom_questions) message('Existing question brief: ' + job.custom_questions);
    }
  }
  render();
}
