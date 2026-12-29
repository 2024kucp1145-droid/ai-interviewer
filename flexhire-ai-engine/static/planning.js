// Sparse term vectors scoped to a single draft. Do not index candidate answers.
const normalizeTerms = (text) =>
  (
    text
      .toLowerCase()
      .normalize('NFKC')
      .match(/[\p{L}\p{M}\d+#]+/gu) || []
  )
    .filter(
      (w) =>
        w.length > 1 &&
        ![
          'the',
          'ka',
          'ke',
          'do',
          'and',
          'aur',
          'question',
          'questions',
          'please',
          'add',
          'karo',
          'hai',
        ].includes(w),
    )
    .map(
      (w) =>
        ({
          sawaal: 'sawal',
          harder: 'hard',
          difficult: 'hard',
          js: 'javascript',
          db: 'database',
          timing: 'time',
          minutes: 'time',
        })[w] || w,
    );
function vector(text) {
  const tokens = normalizeTerms(text);
  return [...new Set(tokens)];
}
function memoryStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('flexhire.planner.memory', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('turns');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function memoryAccess(update) {
  if (!state.memoryId) return [];
  const id = state.memoryId;
  const db = await memoryStore();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('turns', update ? 'readwrite' : 'readonly');
      const store = tx.objectStore('turns');
      const read = store.get(id);
      read.onsuccess = () => {
        if (update) {
          const next = update(read.result || []);
          if (next) store.put(next, id);
          else store.delete(id);
        }
      };
      tx.oncomplete = () => resolve(read.result || []);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
async function rememberTurn(raw, changes) {
  if (
    state.memoryOff ||
    state.fromDocument ||
    /@|https?:|gsk_|api.key|password|resume|phone/i.test(raw)
  )
    return;
  state.memoryId ||= crypto.randomUUID();
  const text = (raw.slice(0, 200) + ' → ' + changes.join(', ')).slice(0, 320);
  try {
    await memoryAccess((rows) =>
      [...rows, { text, terms: vector(text), version: (state.version || 0) + 1 }].slice(-250),
    );
  } catch {
    toast('Memory storage unavailable. Draft editing still works.');
  }
}
async function recallMemory(raw) {
  if (state.memoryOff || !state.memoryId) return [];
  try {
    const tokens = new Set(vector(raw + ' ' + (state.preferences || '')));
    const rows = await memoryAccess();
    return rows
      .filter((r) => r.version <= state.version)
      .reverse()
      .map((r) => ({
        ...r,
        score:
          r.terms.filter((w) => tokens.has(w)).length /
          Math.sqrt(Math.max(1, r.terms.length * tokens.size)),
      }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((r) => r.text);
  } catch {
    return [];
  }
}
function showRubric(i) {
  const q = state.items[i];
  const criteria = q.expectedPoints?.length
    ? q.expectedPoints
    : jdSkill(q)
      ? [
          'Explains how ' + jdSkill(q).name + ' applies to this role',
          'Provides a concrete, verifiable example',
        ]
      : q.kind === 'code'
        ? ['Meets the input and output contract', 'Handles edge cases', 'Justifies complexity']
        : q.kind === 'repo'
          ? [
              'Identifies the relevant code path',
              'Proposes a compatible change',
              'Explains a regression test',
            ]
          : [
              'Explains a relevant approach',
              'Supports it with a concrete example',
              'Explains a limitation or trade-off',
            ];
  const marks = q.marks || { easy: 6, medium: 10, hard: 15 }[q.difficulty] || 10;
  modal(
    'Scoring guide · Q' + (i + 1),
    skillLabel(q) +
      '<p>' +
      esc(q.text) +
      '</p><h3>Expected answer</h3><p>' +
      esc(q.expectedAnswer || 'No model answer yet. Use the criteria below or add your own.') +
      '</p>' +
      (!q.locked
        ? btn(
            'answer',
            q.expectedAnswer ? 'Refresh answer' : 'Generate answer',
            'Sparkles',
            'outline',
            i,
          )
        : '') +
      '<h3>Scoring criteria</h3><ol>' +
      criteria
        .map(
          (point, j) =>
            '<li>' +
            esc(point) +
            ' · ' +
            (Math.floor(marks / criteria.length) + Number(j < marks % criteria.length)) +
            ' points</li>',
        )
        .join('') +
      '</ol><p>Total ' +
      marks +
      ' points · Incorrect −' +
      (q.penalty || 0) +
      ' · Skipped · ungraded</p>' +
      (q.followUps?.length
        ? '<h3>Suggested follow-ups</h3><ul>' +
          q.followUps.map((x) => '<li>' + esc(x) + '</li>').join('') +
          '</ul>'
        : ''),
    btn('close', 'Close'),
  );
}
const rehearsals = new Map();
let recorder;
function stopDictation() {
  if (!recorder) return;
  recorder.onend = null;
  recorder.onerror = null;
  recorder.onresult = null;
  recorder.abort();
  recorder = null;
}
function dictate(btnEl) {
  if (recorder) {
    recorder.stop();
    return;
  }
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return toast('Voice input is unavailable here. Type a practice answer.');
  const box = $('#practiceAnswer');
  const active = new Recognition();
  active.lang = /hindi|hi-IN/i.test(state.interviewLanguage || '') ? 'hi-IN' : 'en-IN';
  active.continuous = true;
  active.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal)
        box.value = (box.value + ' ' + e.results[i][0].transcript).trim().slice(0, 3000);
    }
  };
  active.onerror = () => toast('Voice input interrupted. You can edit or type your answer.');
  active.onend = () => {
    if (recorder === active) recorder = null;
    btnEl.textContent = 'Speak answer';
  };
  active.start();
  recorder = active;
  btnEl.textContent = 'Stop listening';
}

function practicePanel(q) {
  const turns = rehearsals.get(q.id) || [];
  return (
    '<section class="practice"><p>' +
    turns
      .map((x) => esc(x.answer) + '<br><b>' + esc(x.question) + '</b> · ' + esc(x.source))
      .join('<br>') +
    '</p>' +
    (turns.length < 3
      ? '<label>Practice answer<textarea rows="3" id="practiceAnswer" maxlength="3000" placeholder="Enter a sample answer. AI follow-ups use your configured provider."></textarea></label>' +
        (window.SpeechRecognition || window.webkitSpeechRecognition
          ? '<small>Browser dictation may send audio to its speech service.</small>' +
            btn('dictate', 'Speak answer', 'AudioLines', 'outline')
          : '') +
        btn('probe', 'Ask a follow-up', 'Sparkles', 'outline')
      : '<p>Practice complete. Continue to the next question.</p>') +
    (turns.length ? btn('clearPractice', 'Start over') : '') +
    '</section>'
  );
}
async function askProbe(q) {
  stopDictation();
  const answer = $('#practiceAnswer').value.trim();
  if (answer.length < 3) throw Error('Enter a sample answer first.');
  const turns = rehearsals.get(q.id) || [];
  const out = await api('followup', {
    role: state.role,
    language: state.interviewLanguage || 'English',
    question: q.text,
    answer,
    previous: turns.map((t) => t.question),
    priorAnswers: turns.map((t) => t.answer.slice(0, 500)),
    suggestions: q.followUps || [],
  });
  rehearsals.set(q.id, [...turns, { answer, ...out }]);
  renderScreen();
  $('#stage').scrollTop = $('#stage').scrollHeight;
  if (window.speechSynthesis) speak($('#stage [data-action=listen]'));
}
async function createVerified() {
  const text = $('#requestCode').value.trim();
  if (!text) throw Error('Describe a coding task first.');
  const task = await api('create-code', { text });
  const timing = await api('parse', { stage: 'build', text });
  openEditor('code', -1, task.text, null, timing.minutes || 15);
  Object.assign(editor.item, { ...task, source: 'AI', testSource: 'Reference checks passed' });
  drawEditor();
}
async function verifyEditor() {
  collect();
  const q = editor.item;
  const result = await api('verify-code', { text: q.text, tests: q.tests });
  q.verified = result.verified;
  q.testSource = result.passed + ' reference checks passed';
  drawEditor();
}
