function readyToFinish() {
  return (
    !duplicates(state.items) &&
    !state.items.some(needsReview) &&
    !formatProblem() &&
    !coverageIssue() &&
    state.items.length > 0 &&
    remaining() === 0 &&
    (!state.budget || state.budget === total())
  );
}
function formatFixButton() {
  const i = state.items.findIndex(q => formatIssue(q));
  if (i < 0) return '';
  const locked = state.items[i].locked;
  return btn(locked ? 'unlockFormat' : 'edit', (locked ? 'Unlock and edit Q' : 'Edit Q') + (i+1) + ' format', '', 'formatFix', i);
}
function toggleMenu(open = $('#moreMenu').hidden) {
  $('#moreMenu').hidden = !open;
  $('#more').setAttribute('aria-expanded', String(open));
  if (open) $('#moreMenu button')?.focus();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#moreMenu').hidden) {
    toggleMenu(false);
    $('#more').focus();
  } else if (e.key === 'Escape' && !dialog.open && document.body.classList.contains('view')) {
    window.speechSynthesis?.cancel();
    show('chat');
  }
});
$('#tools').addEventListener('focusout', (e) => {
  if (e.relatedTarget && !$('#tools').contains(e.relatedTarget)) toggleMenu(false);
});
function renderHeader() {
  const n = state.items.length;
  const progress =
    stage() !== 'build'
      ? '1 of 3: Interview brief'
      : readyToFinish()
        ? '3 of 3: Review interview'
        : '2 of 3: Add questions';
  $('#model').textContent = 'Step ' + progress + ' · ' + n + ' added';
  $('#undo').innerHTML = icon('Undo2') + 'Undo';
  $('#undo').disabled = !undo.length || busy;
  $('#reset').innerHTML = icon('RotateCcw') + 'Reset';
  $('#more').innerHTML = icon('MoreHorizontal') || '⋯';
  $('#moreMenu').innerHTML =
    (state.role ? btn('settings', 'Edit brief', 'SlidersHorizontal') : '') +
    btn('importBrief', 'PDF or job description', 'FileText') +
    btn('memory', 'Draft memory', 'Info') +
    btn('examples', 'Prompt examples', 'Lightbulb') +
    btn(
      'aiInfo',
      model.startsWith('Groq') || model === 'Gemini 3.6 Flash' ? model : 'AI options',
      'Info',
    ) +
    (redo.length ? btn('redo', 'Redo', 'RotateCcw') : '') +
    (localStorage.getItem(approvedKey)
      ? btn('versions', 'Version history', 'RotateCcw') +
        btn('previous', 'Download last approved', 'Download')
      : '');
}
function renderDraft() {
  renderResumeOptions();
  drawFilters();
  const n = state.items.length,
    ready = readyToFinish();
  $('#switcher [data-action=draft]').textContent = 'Interview draft (' + n + ')';
  $('#draftNumber').textContent = state.count ? n + ' / ' + state.count + ' added' : n + ' added';
  $('#draftRole').innerHTML =
    '<h3>' +
    esc(state.role || 'Position not set') +
    '</h3><span>' +
    icon('Clock3') +
    total() +
    (state.budget ? ' / ' + state.budget : '') +
    ' min</span>';
  $('#completion').innerHTML =
    '<progress aria-label="Questions added" max="' +
    (state.count || 1) +
    '" value="' +
    n +
    '"></progress>';
  if (state.jd)
    $('#completion').innerHTML += btn(
      'coverage',
      'JD skills · ' +
        state.jd.skills.filter((s) => state.items.some((q) => q.skillId === s.id)).length +
        ' / ' +
        state.jd.skills.length +
        ' covered',
      'ListOrdered',
      'coverageBtn',
    );
  const list = $('#draftList');
  const previousCount = list.querySelectorAll('.draftRow').length;
  list.innerHTML = n
    ? levelFilter && !state.items.some((q) => q.difficulty === levelFilter)
      ? '<p class="noLevel">No ' +
        levelFilter +
        ' questions. Choose All levels to see the draft.</p>'
      : '<ol>' +
        state.items
          .map((q, i) =>
            levelFilter && levelFilter !== q.difficulty
              ? ''
              : '<li class="draftRow" data-pos="' +
                i +
                '" draggable="' +
                (!levelFilter && !q.locked) +
                '"><span class="ordinal" title="Drag to reorder">' +
                (i + 1) +
                '</span><div class="questionBody"><div class="questionMeta">' +
                icon(symbols[q.kind]) +
                modeNames[q.mode || q.kind] +
                (formatIssue(q) ? ' · Needs setup' : '') +
                ' · ' +
                q.minutes +
                ' min · ' +
                esc(q.difficulty || 'medium') +
                ' · ' +
                pointsFor(q) +
                ' pts' +
                (q.penalty ? ' / −' + q.penalty : '') +
                (needsReview(q) ? ' · Confirm settings' : '') +
                (q.kind === 'code' ? (q.verified ? ' · Checked' : ' · Unchecked') : '') +
                '</div>' +
                '<p>' +
                esc(q.text) +
                '</p>' +
                skillLabel(q) +
                '<div class="questionTools">' +
                btn('see', 'Preview', 'Eye', '', i) +
                btn('rubric', 'Rubric', '', '', i) +
                (q.locked
                  ? btn('unlockItem', 'Unlock', '', '', i)
                  : btn('edit', 'Edit', 'Pencil', '', i) +
                    btn('regenerate', q.kind === 'voice' ? 'Regenerate' : 'Rephrase', '', '', i) +
                    btn('delete', 'Delete', 'Trash2', '', i) +
                    btn('lockItem', 'Lock', '', '', i)) +
                (!levelFilter && !q.locked && i
                  ? ib('up', 'Move question ' + (i + 1) + ' up', 'ArrowUp', i)
                  : '') +
                (!levelFilter && !q.locked && i < n - 1
                  ? ib('down', 'Move question ' + (i + 1) + ' down', 'ArrowUp', i)
                  : '') +
                '</div></div></li>',
          )
          .join('') +
        '</ol>'
    : '<div class="emptyDraft"><span>' +
      icon('ListOrdered') +
      '</span><h3>No questions yet</h3><p>' +
      (!state.role
        ? 'Enter a position in the chat to start your interview.'
        : !state.count
          ? 'Choose how many questions to include in the chat.'
          : 'Write your own question or ask AI to draft one.') +
      '</p></div>';
  if (previousCount && n > previousCount) list.scrollTop = list.scrollHeight;
  const budgetMismatch = state.budget && total() !== state.budget;
  $('#draftStatus').textContent = ready
    ? 'Ready for review · ' + n + ' question' + (n === 1 ? '' : 's') + ' · ' + total() + ' min'
    : !state.count
      ? 'Set a position and question count to begin.'
      : remaining()
        ? remaining() + ' more question' + (remaining() === 1 ? '' : 's') + ' to add'
        : budgetMismatch
          ? 'Adjust question times to match the ' + state.budget + ' min budget.'
          : '';
  if (coverageIssue()) $('#draftStatus').textContent = coverageIssue();
  if (state.items.some(needsReview))
    $('#draftStatus').textContent = 'Confirm time and level before review.';
  if (duplicates(state.items)) $('#draftStatus').textContent = duplicates(state.items);
  const problem = formatProblem();
  if (problem) $('#draftStatus').innerHTML = esc(problem.replace(' in Edit.', '.')) + ' ' + formatFixButton();
  $('#finish').disabled = !ready;
  $('#finish').innerHTML = 'Finish interview' + icon('ArrowRight');
}
