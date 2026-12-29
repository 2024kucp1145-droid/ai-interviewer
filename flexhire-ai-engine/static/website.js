// Loaded only by the website shell. Credentials stay in the parent application.
const websiteParams = new URLSearchParams(location.search);
const websiteMode = websiteParams.get('view');
const websiteTab = websiteParams.get('tab');
const studioFields = [
  [
    'purpose',
    'What is this interview for?',
    ['Full-time job', 'Internship', 'Campus', 'Freelance', 'Trainee', 'Promotion'],
  ],
  [
    'experience_required',
    'What experience should applicants have?',
    ['Fresher', '0–2 years', '2–5 years', '5+ years'],
  ],
  [
    'qualifications',
    'Which qualifications are required?',
    ['No degree required', 'Bachelor’s or equivalent'],
  ],
  [
    'skills',
    'Which skills should the questions cover? Type a list or use the role.',
    ['Use role skills'],
  ],
  ['jd_text', 'Describe the work or attach a job description.', ['Use role and skills']],
  [
    'assessment_rules',
    'Which instructions should candidates see?',
    ['No outside assistance', 'Open book', 'No extra instructions'],
  ],
  [
    'tools',
    'Which assessment tools should I prepare?',
    ['Spoken', 'Written', 'JavaScript compiler', 'SQL', 'Python notebook', 'Mixed'],
  ],
  [
    'duration',
    'How many minutes should the whole interview last?',
    ['15 minutes', '30 minutes', '45 minutes', '60 minutes'],
  ],
  ['count', 'How many questions should I prepare?', ['3', '5', '8', '10']],
];
function websiteCall(route, body, event) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      reject(Error('The workspace did not respond. Retry.'));
    }, 70000);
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
function setupField() {
  if (!state.role || state.setupComplete || websiteMode !== 'builder') return null;
  const meta = state.hiring || {};
  return studioFields.find(([k]) =>
    k === 'duration' ? !state.budget : k === 'count' ? !state.count : !meta[k],
  );
}
function websiteChat(prompt, options) {
  const field = setupField();
  if (field)
    return [
      field[1],
      field[2].map((t) => btn('role', t, '', 'mainChoice')).join('') +
        btn('role', 'Use defaults', '', ''),
    ];
  if (state.role && !state.items.length && state.count)
    return [
      'Ready to draft your questions.',
      btn('role', 'Generate questions', 'Sparkles', 'mainChoice'),
    ];
  if (state.role && state.items.length)
    return [
      remaining() ? 'Describe the next question or ask me to fill the remaining slots.' : prompt,
      options.replace(/<button[^>]*data-action="(?:manual|chooseManual)"[^>]*>.*?<\/button>/g, '') +
        btn('role', 'Change setup'),
    ];
  return [prompt, options];
}
function setupSummary() {
  return studioFields
    .map(([k]) =>
      k === 'duration'
        ? state.budget + ' min'
        : k === 'count'
          ? state.count + ' questions'
          : state.hiring?.[k],
    )
    .filter(Boolean)
    .join(' · ');
}
async function websiteSend(text) {
  if (!state.role) return false;
  if (/^(?:who are you|what can you do|help|tum kaun ho)\??$/i.test(text)) {
    input.value = '';
    message(text, 'user');
    message(
      'I’m FlexHire AI. I can turn a role or job description into a timed interview. Answer the next prompt or choose Use defaults.',
    );
    return true;
  }
  if (/^change setup$/i.test(text)) {
    snapshot();
    state.setupComplete = false;
    state.hiring = { category: state.hiring?.category };
    state.budget = null;
    conversation = null;
    input.value = '';
    return true;
  }
  const field = setupField();
  if (!field && !/^generate questions$/i.test(text)) return false;
  if (field) {
    const [k] = field;
    const defaults = /^use defaults$/i.test(text);
    const meta = state.hiring || {};
    let value = text.trim();
    if (k === 'purpose' && !defaults) {
      const match = ['internship', 'campus', 'freelance', 'trainee', 'promotion', 'job'].find((x) =>
        value.toLowerCase().includes(x),
      );
      if (!match && !/full.?time|hiring/i.test(value))
        throw Error('Choose the hiring purpose above.');
      value = match || 'job';
    }
    if (!defaults && ['duration', 'count'].includes(k)) {
      const n =
        k === 'count'
          ? (await api('parse', { stage: 'count', text })).count
          : Number(value.match(/\d+/)?.[0]);
      if (!Number.isInteger(n) || n < 1 || n > (k === 'count' ? 30 : 180))
        throw Error('Enter a valid ' + k + '.');
      if (k === 'count' && state.budget < n) throw Error('Allow at least one minute per question.');
      value = n;
    }
    snapshot();
    input.value = '';
    conversation = null;
    if (activePrompt !== field[1]) message(field[1]);
    message(text, 'user');
    state.hiring = meta;
    if (defaults) {
      state.hiring = {
        purpose: 'job',
        experience_required: '0–2 years',
        qualifications: 'No degree required',
        skills: state.role,
        jd_text: state.role,
        assessment_rules: 'No outside assistance',
        tools: 'Spoken',
        ...meta,
      };
      state.count ||= Math.min(5, state.budget || 5);
      state.budget ||= Math.max(30, state.count);
    } else if (k === 'duration') state.budget = value;
    else if (k === 'count') state.count = value;
    else
      meta[k] =
        value === 'Use role skills'
          ? state.role
          : value === 'Use role and skills'
            ? state.role + ' · ' + meta.skills
            : value;
    if (setupField()) return true;
  }
  state.creationMode = 'ai';
  state.setupComplete = true;
  state.preferences = setupSummary().slice(0, 1200);
  state.brief = (state.preferences + ' ' + (state.brief || '')).slice(0, 2400);
  if (state.items.length) {
    message('Updated setup. ' + setupSummary());
    return true;
  }
  message('Preparing ' + state.count + ' questions. ' + setupSummary());
  try {
    if (model === 'Manual' || model === 'Offline') throw Error('AI is offline.');
    await beginQuestions();
  } catch (error) {
    if (state.items.length || state.jd) throw error;
    if (/sql|notebook/i.test(state.hiring?.tools || ''))
      throw Error('AI is unavailable for this workspace. Retry generation when connected.');
    state.creationMode = 'ai';
    const rows = await api('draft', {
      role: state.role,
      brief: state.brief,
      tools: state.hiring?.tools,
      count: state.count,
    });
    message('AI is unavailable. Review this local role-based draft before saving.');
    addItems(rows.map((q, i) => build(q, i)));
  }
  return true;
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
    if (job) {
      for (const [key] of studioFields) if (job[key]) state.hiring[key] = job[key];
      state.budget = job.max_minutes;
      state.count = job.max_questions;
      state.brief = job.custom_questions || job.jd_text || '';
      if (job.custom_questions) message('Existing question brief: ' + job.custom_questions);
    }
  }
  render();
}
