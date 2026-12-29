const roomKey = aKey + '.candidate';
function renderResumeOptions() {
  const active = state.resume?.enabled;
  $('#resumeOptions').innerHTML = state.role
    ? '<button class="resumeToggle" data-action="resumeConfig"><span>Resume-based interview</span><b>' +
      (active ? 'On · Edit' : 'Off · Set up') +
      '</b></button>'
    : '';
  const room = JSON.parse(localStorage.getItem(roomKey) || 'null');
  $('#lastSession').innerHTML = room
    ? '<div class="roomLinks"><a rel="noopener" target="_blank" href="/candidate.html#' +
      encodeURIComponent(room.room) +
      '">Open approved interview · ' +
      esc(room.role) +
      ' ↗</a>' +
      btn('resumeResults', 'Reports') +
      '</div>'
    : '';
}
async function configureResume() {
  const current = state.resume || {};
  const skills = state.jd
    ? state.jd.skills.map((s) => s.name)
    : current.skills ||
      (await api('resume/skills', {
        role: state.role,
        questions: state.items.map((q) => q.text.slice(0, 180)),
      }));
  modal(
    'Resume-based interview',
    '<p>Require a resume PDF before starting the ' +
      esc(state.role) +
      ' interview. Ask up to three levels of questions on each relevant claim before the approved questions.</p>' +
      (state.jd
        ? '<div class="note">JD skills · ' + esc(skills.join(', ')) + '</div>'
        : '<label>Skills to check, separated by commas<textarea rows="3" id="resumeSkills" placeholder="SQL, Python, Data Analysis">' +
          esc(skills.join(', ')) +
          '</textarea></label>') +
      field(
        'Maximum resume questions (1–5)',
        'resumeCount',
        current.maxQuestions || 3,
        'number',
        'min="1" max="5"',
      ) +
      '<p>Missing evidence scores 0, a mention scores 1 and a supported contribution scores 2. Required JD skills count twice. The score never blocks an interview.</p>',
    (current.enabled ? btn('resumeOff', 'Turn off') : btn('close', 'Cancel')) +
      btn('resumeSave', current.enabled ? 'Save settings' : 'Enable resume', 'Check', 'primary'),
  );
}
function saveResumeOptions() {
  const maxQuestions = Number($('#resumeCount').value);
  validateNumbers(maxQuestions, 1, 5, 'Question count');
  const skills = state.jd
    ? state.jd.skills.map((s) => s.name)
    : $('#resumeSkills')
        .value.split(/[,\n]/)
        .map((x) => x.trim())
        .filter(Boolean);
  if (
    !skills.length ||
    skills.length > 30 ||
    skills.some((x) => x.length > 65) ||
    new Set(skills.map((x) => x.toLowerCase())).size !== skills.length
  )
    throw Error('Choose 1–30 distinct job skills, each up to 65 characters.');
  snapshot();
  state.resume = { enabled: true, skills, maxQuestions };
  dialog.close();
}
async function showReports() {
  const room = JSON.parse(localStorage.getItem(roomKey));
  const results = await api('resume/reports', room);
  modal(
    'Interview reports',
    '<p>' +
      esc(room.role) +
      (window.websiteCall
        ? ' · Candidate reports</p>'
        : ' · Latest approved room · Local only</p>') +
      (results.length
        ? results
            .map(
              (r, i) =>
                '<details class="coverageRow"><summary>Attempt ' +
                (i + 1) +
                (r.candidateName ? ' · ' + esc(r.candidateName) : '') +
                ' · ' +
                (r.report ? 'Resume evidence ' + r.report.score + '/100' : 'Standard interview') +
                '</summary>' +
                timingReport(r) +
                performanceView(r) +
                memoryReport(r) +
                (r.decisions
                  ? '<details><summary>Interviewer decisions</summary>' +
                    r.decisions
                      .map(
                        (x) =>
                          '<p>' +
                          clockText(x.second) +
                          ' · ' +
                          esc(x.state) +
                          ' · ' +
                          esc(x.reason) +
                          '</p>',
                      )
                      .join('') +
                    '</details>'
                  : '') +
                (r.report
                  ? '<p>' +
                    esc(r.report.method) +
                    '</p>' +
                    r.report.skills
                      .map(
                        (s) =>
                          '<p><b>' +
                          esc(s.skill) +
                          ' · ' +
                          s.points +
                          '/2</b> ' +
                          (s.page
                            ? 'Page ' + s.page + ' · ' + esc(s.evidence)
                            : 'No evidence found') +
                          '</p>',
                      )
                      .join('')
                  : '') +
                '<div class="grading" data-attempt="' +
                esc(r.attemptId) +
                '">' +
                r.responses
                  .map(
                    (x) =>
                      '<div class="submission"><b>' +
                      esc(x.question) +
                      '</b><br>' +
                      responseReview(x) +
                      '<br>Next step · ' +
                      esc(x.route) +
                      (x.auto
                        ? ' · Answer key: ' + esc(x.auto)
                        : x.questionId
                          ? x.answer.trim() && !x.insufficient
                            ? '<label>Core score<select data-grade="' +
                              esc(x.questionId) +
                              '"><option value="">Choose outcome</option><option value="correct" ' +
                              (r.grade?.outcomes[x.questionId] === 'correct' ? 'selected' : '') +
                              '>Correct +' +
                              x.marks +
                              '</option><option value="incorrect" ' +
                              (r.grade?.outcomes[x.questionId] === 'incorrect' ? 'selected' : '') +
                              '>Incorrect −' +
                              x.penalty +
                              '</option></select></label>'
                            : ' · Insufficient evidence · ungraded'
                          : '') +
                      '</div>',
                  )
                  .join('') +
                (r.grade?.history || [])
                  .map(
                    (h) =>
                      '<p>Score corrected · ' +
                      esc(new Date(h.at * 1000).toLocaleString()) +
                      ' · ' +
                      esc(h.reason) +
                      '</p>',
                  )
                  .join('') +
                '<label>Reason for changing an existing score<input data-reason maxlength="500"></label>' +
                btn('grade', 'Save score', 'Check', 'outline') +
                '<p role="status">' +
                (r.grade ? gradeLabel(r.grade) : '') +
                '</p></div></details>',
            )
            .join('')
        : '<p>No completed attempts yet.</p>'),
    btn('close', 'Close'),
  );
  dialog.querySelectorAll('.attemptMemory:not(.performance)').forEach(bindMemory);
  dialog.querySelectorAll('.performance').forEach((el) =>
    bindPerformance(
      el,
      results.find((r) => r.attemptId === el.dataset.report),
      room,
    ),
  );
}

async function saveGrade(section) {
  const outcomes = Object.fromEntries(
    [...section.querySelectorAll('[data-grade]')].map((el) => [el.dataset.grade, el.value]),
  );
  if (Object.values(outcomes).some((v) => !v))
    throw Error('Choose an outcome for each submitted answer.');
  const grade = await api('resume/grade', {
    ...JSON.parse(localStorage.getItem(roomKey)),
    attemptId: section.dataset.attempt,
    reason: section.querySelector('[data-reason]').value,
    outcomes,
  });
  section.querySelector('[role=status]').textContent = gradeLabel(grade);
}
function memoryReport({ memory: m }) {
  if (!m) return '';
  const link = (ref) =>
    '<button type="button" class="turnLink" data-turn-ref="' +
    esc(ref) +
    '" aria-label="Open original answer ' +
    esc(ref) +
    '">' +
    esc(ref) +
    '</button>';
  const claims = m.turns.flatMap((t) =>
    t.claims.map((c) => '<p>' + link(t.ref) + ' ' + esc(c) + '</p>'),
  );
  const pending = m.doubts.filter((x) => x.status === 'Pending').length;
  return (
    '<details class="attemptMemory"><summary>Interview memory · ' +
    m.turns.length +
    ' turns · ' +
    pending +
    ' pending</summary>' +
    '<h4>Skill coverage</h4><p>Counts show responses, not proficiency.</p>' +
    m.skills
      .map(
        (s) =>
          '<p><strong>' +
          esc(s.skill) +
          '</strong> · ' +
          esc(s.status) +
          ' (' +
          s.answered +
          '/' +
          s.total +
          ') ' +
          s.refs.map(link).join(' ') +
          '</p>',
      )
      .join('') +
    '<h4>Claims to verify</h4>' +
    (claims.join('') || '<p>No first-person claims captured.</p>') +
    '<h4>Clarifications</h4>' +
    (m.doubts
      .map(
        (d) =>
          '<p><strong>' +
          esc(d.status) +
          '</strong> · ' +
          (d.kind === 'conflict' ? 'Possible inconsistency' : 'More detail requested') +
          ' · ' +
          esc(d.detail) +
          ' ' +
          [d.prior, d.ref, ...d.responses].filter(Boolean).map(link).join(' ') +
          (d.revisited ? ' · Revisited' : '') +
          '</p>',
      )
      .join('') || '<p>No clarification requested.</p>') +
    '<h4>Original responses</h4><label>Search turns<input type="search" placeholder="Question, answer or skill" /></label><small role="status"></small>' +
    m.turns
      .map(
        (t) =>
          '<details data-evidence="' +
          esc(t.ref) +
          '"><summary>' +
          esc(t.ref) +
          ' · ' +
          esc(t.skill) +
          ' · ' +
          esc(t.phase) +
          (t.incomplete ? ' · Incomplete' : '') +
          (t.expired ? ' · Time expired' : '') +
          '<br>' +
          esc(t.summary || 'Skipped') +
          (t.answer.trim().length > 180 ? '…' : '') +
          '</summary><p><strong>' +
          esc(t.question) +
          '</strong></p><pre>' +
          esc(t.answer || 'Skipped') +
          '</pre></details>',
      )
      .join('') +
    '</details>'
  );
}
function bindMemory(root) {
  const turns = [...root.querySelectorAll('[data-evidence]')];
  const input = root.querySelector('input');
  const search = () => {
    const query = input.value.trim().toLowerCase();
    turns.forEach((t) => (t.hidden = !t.textContent.toLowerCase().includes(query)));
    root.querySelector('small').textContent = query
      ? turns.filter((t) => !t.hidden).length + ' matching turns'
      : '';
  };
  input.oninput = search;
  root.querySelectorAll('[data-turn-ref]').forEach(
    (b) =>
      (b.onclick = () => {
        const row = turns.find((t) => t.dataset.evidence === b.dataset.turnRef);
        if (!row) return;
        input.value = '';
        search();
        row.open = true;
        row.querySelector('summary').focus();
        row.scrollIntoView({ block: 'nearest' });
      }),
  );
}
