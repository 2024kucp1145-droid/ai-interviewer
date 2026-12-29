import { createHmac } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const studioRoot = fileURLToPath(new URL('../../../flexhire-ai-engine/', import.meta.url));
let worker,
  pending,
  queue = Promise.resolve(),
  count = 0,
  idle;
function stop(child) {
  if (worker !== child) return;
  worker = null;
  child.kill();
  pending?.reject(new Error('Worker stopped'));
  pending = null;
}
function local(packet) {
  if (!worker) {
    const python = path.join(
      studioRoot,
      '.venv',
      process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
    );
    worker = spawn(
      process.env.STUDIO_PYTHON || (existsSync(python) ? python : 'python3'),
      ['-X', 'utf8', 'website.py'],
      {
        cwd: studioRoot,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore'],
        env: Object.fromEntries(
          Object.entries(process.env).filter(([k]) =>
            /^(PATH|SystemRoot|TEMP|TMP|HOME|USERPROFILE|STUDIO_OFFLINE|STUDIO_GROQ_KEY|STUDIO_GEMINI_KEY|STUDIO_LOCAL_ONLY|OLLAMA_MODEL)$/i.test(
              k,
            ),
          ),
        ),
      },
    );
    const child = worker;
    child.on('error', () => stop(child));
    child.on('exit', () => stop(child));
    child.stdin.on('error', () => stop(child));
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (child !== worker || !pending) return;
      try {
        pending.resolve(JSON.parse(line));
        pending = null;
      } catch {
        stop(child);
      }
    });
  }
  const child = worker;
  clearTimeout(idle);
  const timer = setTimeout(() => stop(child), 60000);
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    child.stdin.write(JSON.stringify(packet) + '\n');
  }).finally(() => {
    clearTimeout(timer);
    idle = setTimeout(() => stop(child), 120000);
    idle.unref();
  });
}
export async function dispatch(packet) {
  let result;
  try {
    if (process.env.VERCEL && !process.env.STUDIO_SERVICE_URL) {
      const host =
        process.env.VERCEL_ENV === 'production' ? 'www.flexhire.live' : process.env.VERCEL_URL;
      if (!host || !(/^[a-z0-9-]+\.vercel\.app$/.test(host) || host === 'www.flexhire.live'))
        throw Error();
      const body = JSON.stringify(packet);
      const key = createHmac('sha256', Buffer.from(process.env.ENCRYPTION_MASTER_KEY, 'hex'))
        .update('flexhire.studio.v1')
        .digest();
      const headers = {
        'content-type': 'application/json',
        'x-studio-signature': createHmac('sha256', key).update(body).digest('hex'),
      };
      if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET)
        headers['x-vercel-protection-bypass'] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
      const response = await fetch('https://' + host + '/api/prompt_runtime', {
        method: 'POST',
        body,
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(55000),
      });
      if (!response.ok) throw Error();
      result = await response.json();
    } else if (process.env.STUDIO_SERVICE_URL) {
      const url = new URL('/dispatch', process.env.STUDIO_SERVICE_URL);
      const secret = process.env.STUDIO_BRIDGE_SECRET;
      if (url.protocol !== 'https:' || !secret || secret.length < 32) throw Error();
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        headers: { authorization: 'Bearer ' + secret, 'content-type': 'application/json' },
        body: JSON.stringify(packet),
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok) throw Error();
      result = await response.json();
    } else {
      if (process.env.VERCEL || count >= 16) throw Error();
      count++;
      const task = queue.then(() => local(packet));
      queue = task.catch(() => {});
      try {
        result = await task;
      } finally {
        count--;
      }
    }
  } catch {
    throw Object.assign(
      Error('Prompt studio is unavailable. Check the engine connection and retry.'),
      { status: 503 },
    );
  }
  if (result.status !== 200)
    throw Object.assign(
      Error(
        typeof result.data?.detail === 'string'
          ? result.data.detail
          : 'Check the interview fields and retry.',
      ),
      { status: result.status },
    );
  return result;
}
