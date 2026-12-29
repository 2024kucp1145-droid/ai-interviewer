function gradeLabel(g) {
  return (
    (g.score == null ? 'No graded submissions' : 'Core score ' + g.score + ' / ' + g.maximum) +
    (g.pending ? ' · ' + g.pending + ' ungraded' : '')
  );
}
function performanceView(r) {
  const p = r.performance;
  if (!p) return '';
  const ref = (id) =>
    '<button type="button" class="turnLink" data-open-ref="' +
    esc(id) +
    '">Open ' +
    esc(id) +
    '</button>';
  const chips = (label, ids) =>
    '<p><b>' +
    label +
    '</b> ' +
    (ids.length
      ? ids
          .map(
            (id) =>
              '<button type="button" class="turnLink" data-jump="' +
              esc(id) +
              '">' +
              esc(id) +
              '</button>',
          )
          .join(' ')
      : 'None') +
    '</p>';
  return (
    '<details class="attemptMemory performance" data-report="' +
    esc(r.attemptId) +
    '"><summary>Performance review · ' +
    p.unresolved.length +
    ' unresolved</summary>' +
    '<p>AI suggestions are provisional. Check the evidence before grading. Core marks are saved separately.</p>' +
    Object.entries(p.skills)
      .map(
        ([s, counts]) =>
          '<p><b>' +
          esc(s) +
          '</b> · ' +
          Object.entries(counts)
            .filter(([, v]) => v)
            .map(([k, v]) => v + ' ' + esc(k))
            .join(' · ') +
          '</p>',
      )
      .join('') +
    chips('Strengths', p.strengths) +
    chips('Improve', p.improvements) +
    chips('Needs review', p.unresolved) +
    r.memory.turns
      .map((t) => {
        const c = t.code;
        if (!c)
          return t.adaptation
            ? '<p>' +
                ref(t.ref) +
                ' ' +
                esc(t.difficulty || 'Resume') +
                ' · ' +
                esc(t.adaptation) +
                '</p>'
            : '';
        return (
          '<details><summary>Code · ' +
          esc(c.language) +
          ' · revision ' +
          c.revision +
          ' · ' +
          (c.passed == null ? 'Unverified' : c.passed + '/' + c.total + ' passed') +
          '</summary>' +
          ref(t.ref) +
          '<p>SHA-256 ' +
          esc(c.sha256) +
          '</p><p>Possible structures · ' +
          esc(c.signals.join(', ') || 'None identified') +
          '</p><p>' +
          esc(c.complexity) +
          '</p><p>' +
          esc(c.claim || '') +
          '</p>' +
          c.cases
            .map(
              (x) =>
                '<details><summary>Case ' +
                x.number +
                ' · ' +
                (x.passed ? 'Passed' : 'Failed') +
                '</summary><pre>' +
                esc(
                  'Input ' +
                    x.input +
                    '\nExpected ' +
                    x.expected +
                    '\nObserved ' +
                    (x.actual ?? x.error ?? 'Unavailable'),
                ) +
                '</pre></details>',
            )
            .join('') +
          '</details>'
        );
      })
      .join('') +
    p.criteria
      .map(
        (x) =>
          '<details data-rule="' +
          esc(x.id) +
          '"><summary>' +
          esc(x.id + ' · ' + x.skill + ' · ' + x.axis + ' · ' + x.rating) +
          '</summary><p>' +
          esc(x.criterion) +
          '</p><p>' +
          esc(x.origin + ' · ' + x.reason) +
          '</p>' +
          x.sources.map(ref).join(' ') +
          '<label>Reviewer rating<select data-rating>' +
          ['Met', 'Partial', 'Needs work', 'Review', 'Insufficient evidence']
            .map((v) => '<option ' + (v === x.rating ? 'selected' : '') + '>' + v + '</option>')
            .join('') +
          '</select></label><label>Evidence<select data-source>' +
          x.sources.map((id) => '<option>' + esc(id) + '</option>').join('') +
          '</select></label><label>Reason<textarea maxlength="500"></textarea></label><button type="button" class="turnLink" data-save>Save review</button> ' +
          (x.id.startsWith('CV.')
            ? ''
            : '<button type="button" class="turnLink" data-related>Related approved questions</button>') +
          '<p role="status"></p></details>',
      )
      .join('') +
    '<details><summary>Review history · ' +
    p.history.length +
    '</summary>' +
    p.history
      .map(
        (h) =>
          '<p>' +
          esc(
            new Date(h.at * 1000).toLocaleString() +
              ' · ' +
              h.criterion +
              ' · ' +
              h.before +
              ' → ' +
              h.after +
              ' · ' +
              h.reason,
          ) +
          ' ' +
          ref(h.evidence) +
          '</p>',
      )
      .join('') +
    '</details><button type="button" class="turnLink" data-export>Export evidence JSON</button></details>'
  );
}
function bindPerformance(root, r, room) {
  root.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.openRef) {
      const book = root.parentElement.querySelector('.attemptMemory:not(.performance)');
      book.open = true;
      book.querySelector('[data-turn-ref="' + b.dataset.openRef + '"]')?.click();
      return;
    }
    if (b.dataset.jump) {
      const section = root.querySelector('[data-rule="' + b.dataset.jump + '"]');
      section.open = true;
      section.querySelector('summary').focus();
      return;
    }
    if (b.hasAttribute('data-export')) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              { attemptId: r.attemptId, performance: r.performance, evidence: r.memory },
              null,
              2,
            ),
          ],
          { type: 'application/json' },
        ),
      );
      a.download = 'review-' + r.attemptId + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }
    const panel = b.closest('[data-rule]');
    if (!panel) return;
    const item = r.performance.criteria.find((x) => x.id === panel.dataset.rule);
    const status = panel.querySelector('[role=status]');
    b.disabled = true;
    try {
      if (b.hasAttribute('data-related')) {
        const rows = await api('resume/related', { ...room, questionId: item.questionId });
        status.textContent =
          rows.map((x) => x.text).join(' · ') || 'No other approved question at this level.';
        return;
      }
      const reason = panel.querySelector('textarea').value.trim();
      if (reason.length < 5) throw Error('Enter a specific reason.');
      r.performance = await api('resume/correct', {
        ...room,
        attemptId: r.attemptId,
        criterionId: item.id,
        version: r.performance.version,
        rating: panel.querySelector('[data-rating]').value,
        evidenceId: panel.querySelector('[data-source]').value,
        reason,
      });
      const holder = document.createElement('div');
      holder.innerHTML = performanceView(r);
      const next = holder.firstElementChild;
      root.replaceWith(next);
      bindPerformance(next, r, room);
      next.open = true;
      next.querySelector('[data-jump="' + item.id + '"]').click();
      toast('Review saved.');
    } catch (err) {
      status.textContent = err.message;
    } finally {
      b.disabled = false;
    }
  };
}
