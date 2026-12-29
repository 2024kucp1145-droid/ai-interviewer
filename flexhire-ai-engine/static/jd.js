// Only extract the text locally. Never upload a binary to a model.
let reviewedJD = null;
function importBrief(openPicker = false) {
  reviewedJD = null;
  modal(
    'Attach a job description',
    '<p>Use a text PDF up to 5 MB and 15 pages, or paste the JD. Review the extracted text before sharing it with AI.</p>' +
      '<label>Job description PDF<input id="jdFile" type="file" accept=".pdf,application/pdf"></label>' +
      '<div id="pdfStatus" role="status"></div><div id="jdReview"></div>' +
      '<label>Job description<textarea id="jdText" maxlength="60000" rows="5" placeholder="Position, responsibilities and required skills"></textarea></label>' +
      '<label>Position<input id="jdRole" maxlength="120" placeholder="Detected from your JD"></label>',
    btn('close', 'Cancel') +
      btn('checkJD', 'Check description', 'Check', 'outline') +
      btn('useBrief', 'Use brief', 'ArrowRight', 'primary'),
  );
  const file = $('#jdFile'),
    area = $('#jdText'),
    role = $('#jdRole'),
    status = $('#pdfStatus'),
    review = $('#jdReview');
  const use = dialog.querySelector('[data-action=useBrief]'),
    check = dialog.querySelector('[data-action=checkJD]');
  let pdfPages = null;
  function invalidate() {
    reviewedJD = null;
    use.disabled = true;
    review.replaceChildren();
    status.textContent = '';
    check.disabled = !area.value.trim();
  }
  invalidate();
  area.oninput = () => {
    pdfPages = null;
    file.value = '';
    invalidate();
  };
  role.oninput = invalidate;
  async function inspect() {
    invalidate();
    check.disabled = use.disabled = area.disabled = role.disabled = file.disabled = true;
    try {
      const pages = pdfPages || [area.value.trim()];
      const result = await api('jd/analyze', { pages, role: role.value.trim() });
      if (!dialog.open || !area.isConnected) return;
      role.value = result.role;
      reviewedJD = result;
      status.textContent =
        'Review ' + result.skills.length + ' detected skills. Checked skills are required.';
      review.innerHTML = result.skills
        .map(
          (s) =>
            '<label class="jdSkill"><input type="checkbox" value="' +
            s.id +
            '" ' +
            (s.required ? 'checked' : '') +
            '><span><strong>' +
            esc(s.name) +
            '</strong> · ' +
            (pdfPages ? 'Page ' + s.page : 'JD') +
            '<small>' +
            esc(s.evidence) +
            '</small></span></label>',
        )
        .join('');
      use.disabled = false;
    } catch (e) {
      status.textContent = e.message;
    } finally {
      check.disabled = area.disabled = role.disabled = file.disabled = false;
    }
  }
  check.onclick = inspect;
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    pdfPages = null;
    role.value = area.value = '';
    invalidate();
    area.disabled = role.disabled = file.disabled = true;
    try {
      status.textContent = 'Reading PDF…';
      const pages = await readPDF(f, () => area.isConnected && dialog.open);
      if (!pages || !area.isConnected) return;
      area.value = pages.join('\n');
      pdfPages = pages;
      await inspect();
    } catch (e) {
      status.textContent =
        e.name === 'PasswordException'
          ? 'Please use an unlocked PDF.'
          : e.message || 'Cannot read this PDF.';
    } finally {
      area.disabled = role.disabled = file.disabled = false;
    }
  };
  if (openPicker) file.click();
}
function useBrief() {
  if (!reviewedJD) throw Error('Check the description before continuing.');
  if (state.role && !confirm('Replace this draft with the reviewed job description?')) return;
  const checked = new Set(
    [...dialog.querySelectorAll('.jdSkill input:checked')].map((el) => el.value),
  );
  const jd = structuredClone(reviewedJD);
  jd.skills.forEach((s) => (s.required = checked.has(s.id)));
  snapshot();
  state = {
    ...blank(),
    role: jd.role,
    jd,
    fromDocument: true,
    creationMode: 'choose',
    brief: jd.skills.map((s) => s.name).join(', '),
  };
  reviewedJD = null;
  conversation = null;
  activePrompt = '';
  input.value = '';
  dialog.close();
  message('Job description · ' + jd.role, 'user');
  message(
    'Found ' +
      jd.skills.length +
      ' skills. ' +
      checked.size +
      ' required. ' +
      (checked.size ? 'Plan at least ' + checked.size + ' questions to cover them.' : ''),
  );
  show('chat');
}
function jdSkill(q) {
  return state.jd?.skills.find((s) => s.id === q.skillId);
}
function missingSkills() {
  return (
    state.jd?.skills.filter((s) => s.required && !state.items.some((q) => q.skillId === s.id)) || []
  );
}
function coverageIssue() {
  if (!state.jd) return '';
  const missing = missingSkills();
  if (missing.length) return 'Missing required skills: ' + missing.map((s) => s.name).join(', ');
  if (state.items.some((q) => !jdSkill(q))) return 'Map every question to a JD skill.';
  return '';
}
function skillLabel(q) {
  const s = jdSkill(q);
  return s
    ? '<details class="skillSource"><summary>' +
        esc(s.name) +
        ' · JD page ' +
        s.page +
        '</summary>' +
        esc(s.evidence) +
        '</details>'
    : '';
}
function showCoverage() {
  const skills = state.jd.skills;
  modal(
    'JD skill coverage',
    '<p>' +
      esc(state.role) +
      '</p>' +
      skills
        .map((s) => {
          const ids = state.items.flatMap((q, i) => (q.skillId === s.id ? ['Q' + (i + 1)] : []));
          return (
            '<section class="coverageRow"><b>' +
            esc(s.name) +
            '</b> · ' +
            (s.required ? 'Required' : 'Optional') +
            ' · ' +
            (ids.join(', ') || 'Not covered') +
            '<p>Page ' +
            s.page +
            ' · ' +
            esc(s.evidence) +
            '</p></section>'
          );
        })
        .join(''),
    btn('close', 'Close'),
  );
}
async function jdQuestions(ai) {
  const count = remaining();
  if (count < missingSkills().length)
    throw Error('Add more question slots to cover required skills.');
  if (!count) throw Error('Add a question slot first.');
  const rows = await api('jd/questions', {
    jd: state.jd,
    existing: state.items.map((q) => ({ skillId: q.skillId, text: q.text })),
    count,
    ai,
    language: state.interviewLanguage || 'English',
    preferences: [state.basic ? 'easy' : '', state.preferences || '']
      .join(' ')
      .trim()
      .slice(0, 600),
  });
  addItems(rows.map((row, i) => build(row, i)));
}
async function mapJD(items) {
  if (!state.jd) return;
  const mapped = await api('jd/map', {
    jd: state.jd,
    questions: items.map((q) => ({ text: q.text, skillId: q.skillId || '' })),
  });
  for (let i = 0; i < items.length; i++) items[i].skillId = mapped[i];
}
