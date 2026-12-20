import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { TraceMap, originalPositionFor, sourceContentFor } from '@jridgewell/trace-mapping';
import path from 'node:path';
const base = fileURLToPath(new URL('../../../', import.meta.url));
function excerpt(file, line, column, text, origin) {
  const lines = text?.split(/\r?\n/) || [];
  const context = [];
  for (let n = Math.max(1, line - 2); n <= Math.min(lines.length, line + 2); n++) {
    const value = lines[n - 1];
    const sensitive =
      /authorization|bearer |password|token|secret|api[_-]?key|private.key|postgres(?:ql)?:|[\w-]{36,}|[\w.+-]+@[\w.-]+\.\w+/i.test(
        value,
      );
    context.push({ line: n, text: sensitive ? '// Sensitive line hidden' : value.slice(0, 200) });
  }
  return { file, line, column, context, origin };
}
export async function serverFrame(error, origin = 'Exception') {
  // Only local application frames can be read. Never use a submitted filename.
  const stack = typeof error?.stack === 'string' ? error.stack.split('\n').slice(1, 16) : [];
  for (const frame of stack) {
    const match = frame
      .replaceAll('\\', '/')
      .match(/\/(backend\/src\/[A-Za-z0-9_/-]+\.js):(\d+):(\d+)\)?$/);
    if (!match || match[1].startsWith('backend/src/incidents/')) continue;
    const [, file, line, col] = match;
    const text = await readFile(path.join(base, file), 'utf8').catch(() => null);
    return excerpt(file, Number(line), Number(col), text, origin);
  }
  return null;
}
export async function browserFrame(frame) {
  if (
    !frame ||
    typeof frame.asset !== 'string' ||
    !/^[\w-]{1,140}\.js$/.test(frame.asset) ||
    !Number.isSafeInteger(frame.line) ||
    !Number.isSafeInteger(frame.column) ||
    frame.line < 1 ||
    frame.column < 1
  )
    return null;
  const { asset, line, column } = frame;
  const fallback = excerpt('assets/' + asset, line, column, null, 'Browser bundle');
  try {
    const raw = await readFile(path.join(base, 'backend/incident-maps', asset + '.map'), 'utf8');
    const map = new TraceMap(JSON.parse(raw));
    const pos = originalPositionFor(map, { line, column: column - 1 });
    if (!pos.source?.startsWith('frontend/src/') || !pos.line) return fallback;
    return excerpt(
      pos.source,
      pos.line,
      pos.column + 1,
      sourceContentFor(map, pos.source),
      'Mapped browser frame',
    );
  } catch {
    return fallback;
  }
}
