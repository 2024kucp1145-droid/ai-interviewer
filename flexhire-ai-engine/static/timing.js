function clockText(s) {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function policyForm() {
  const p = state.timing || {},
    seconds = total() * 60;
  return (
    '<section class="policy"><h3>Time management</h3><label>Timing policy<select id="pace">' +
    Object.entries({
      flexible: 'Flexible · carry saved time forward',
      strict: 'Strict · fixed per question',
      section: 'Section · shared time for adjacent questions',
    })
      .map(
        ([k, v]) =>
          '<option value="' + k + '" ' + (p.mode === k ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('') +
    '</select></label><div class="row">' +
    field(
      'Closing · sec',
      'closingSec',
      p.closing ?? Math.min(30, Math.floor(seconds / 20)),
      'number',
      'min="0" max="900"',
    ) +
    (state.resume?.enabled
      ? field(
          'Resume · sec',
          'introSec',
          p.resume || Math.min(300, Math.floor(seconds / 5)),
          'number',
          'min="1" max="3600"',
        )
      : '') +
    field('Network grace · sec', 'graceSec', p.grace ?? 0, 'number', 'min="0" max="120"') +
    '</div><p id="distribution" aria-live="polite"></p><small>Reserves come out of the total. Question minutes set the proportions. Grace covers missed heartbeats beyond 8 seconds, once per interview in total. AI follow-up processing is excluded.</small></section>'
  );
}
function readPolicy() {
  return {
    mode: $('#pace').value,
    closing: $('#closingSec').valueAsNumber,
    resume: $('#introSec')?.valueAsNumber ?? 0,
    grace: $('#graceSec').valueAsNumber,
  };
}
function bindPolicy() {
  const update = () => {
    const p = readPolicy(),
      totalSeconds = total() * 60,
      core = totalSeconds - p.closing - p.resume;
    let sum = 0,
      prev = 0;
    const parts = state.items.map((q, i) => {
      sum += q.minutes;
      const end = Math.floor((core * sum) / total()),
        seconds = end - prev;
      prev = end;
      return (
        'Q' +
        (i + 1) +
        ' · ' +
        (q.section ||
          (['code', 'repo', 'sql', 'debug', 'hybrid', 'notebook', 'whiteboard'].includes(
            q.mode || q.kind,
          )
            ? 'Practical'
            : 'Interview')) +
        ' ' +
        clockText(seconds)
      );
    });
    $('#distribution').textContent =
      core < 10 * state.items.length
        ? 'Leave at least ten seconds per question.'
        : clockText(totalSeconds) + ' total / ' + clockText(core) + ' core · ' + parts.join(' / ');
  };
  $('.policy').oninput = update;
  update();
}
function timingReport(r) {
  const t = r.timing;
  if (!t) return '';
  return (
    '<div class="policy"><b>' +
    esc(t.mode) +
    ' · ' +
    clockText(t.elapsed) +
    ' active / ' +
    clockText(t.total) +
    ' planned</b><p>' +
    t.timedOut +
    ' timed out · ' +
    t.aiSeconds +
    's AI excluded · ' +
    t.graceUsed +
    's network grace · ' +
    t.closing +
    's closing reserve</p>' +
    r.responses
      .map(
        (x) =>
          '<div class="timeLine"><span>Q' +
          x.position +
          ' · ' +
          esc(x.section) +
          (x.timedOut ? ' · Auto-submitted' : '') +
          '</span><b>' +
          x.elapsed +
          's</b></div>',
      )
      .join('') +
    '</div>'
  );
}
