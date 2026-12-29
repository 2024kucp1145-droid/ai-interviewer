function responseFields(q) {
  if (advanced(q.mode)) return labShell(q);
  if (['mcq', 'multi'].includes(q.mode)) {
    const multi = q.mode === 'multi';
    return (
      '<fieldset class="candidateOptions"><legend>' +
      (multi ? 'Select all that apply' : 'Choose one answer') +
      '</legend>' +
      q.options
        .map(
          (v, i) =>
            '<label><input type="' +
            (multi ? 'checkbox' : 'radio') +
            '" name="selection" value="' +
            i +
            '"><span>' +
            esc(v) +
            '</span></label>',
        )
        .join('') +
      '</fieldset>'
    );
  }
  const sql = q.mode === 'sql',
    code = q.kind === 'code',
    voice = q.mode === 'voice';
  const tables = sql
    ? Object.entries(q.tables)
        .map(([name, rows]) => {
          const cols = Object.keys(rows[0]);
          return (
            '<details open><summary>' +
            esc(name) +
            ' · ' +
            esc(
              Object.keys(rows[0])
                .map((k) => k + ' ' + (typeof rows[0][k] === 'number' ? 'NUMERIC' : 'TEXT'))
                .join(', '),
            ) +
            ' · ' +
            rows.length +
            ' rows</summary>' +
            grid(
              cols,
              rows.map((r) => cols.map((k) => r[k])),
            ) +
            '</details>'
          );
        })
        .join('')
    : '';
  const label = sql
    ? 'SQLite · SELECT query'
    : code
      ? (q.mode === 'debug'
          ? 'Fix the bug'
          : q.mode === 'hybrid'
            ? 'Step 1 · Implement, then explain'
            : 'JavaScript') + ' · solve(input)'
      : voice
        ? 'Your answer'
        : q.mode === 'repo'
          ? 'Proposed changes and tests'
          : 'Written answer';
  return (
    tables +
    '<label>' +
    label +
    '<textarea id="answer" maxlength="' +
    (sql ? 5000 : 20000) +
    '" rows="' +
    (voice ? 5 : 10) +
    '" class="' +
    (code || sql ? 'code' : '') +
    '" ' +
    (code || sql ? 'spellcheck="false"' : '') +
    '>' +
    esc(code ? q.starter : '') +
    '</textarea></label>' +
    (sql || code
      ? '<button type="button" class="outline" id="runTask">' +
        (sql ? 'Run query' : 'Run tests') +
        '</button><div role="status" id="runOutput"></div>'
      : '')
  );
}
function grid(cols, rows) {
  return (
    '<div class="sqlGrid"><table><thead><tr>' +
    cols.map((c) => '<th>' + esc(c) + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows
      .map((r) => '<tr>' + r.map((v) => '<td>' + esc(v ?? 'NULL') + '</td>').join('') + '</tr>')
      .join('') +
    '</tbody></table></div>'
  );
}
function showRun(data) {
  $('#runOutput').innerHTML = data.columns
    ? grid(data.columns, data.rows) +
      (data.truncated ? 'First 50 rows' : data.rows.length + ' rows')
    : data.passed + ' / ' + data.total + ' tests passed';
}
