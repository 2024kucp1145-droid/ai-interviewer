type Fault = 'microphone' | 'render' | 'browser' | 'network' | 'offline' | 'asset';
export function feedback(text: string, ms = 4500) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('flexhire:recovery', { detail: { text, ms } }));
}
const recent = new Map<string, number>();
function frameFor(stack: string) {
  if (typeof stack !== 'string') return undefined;
  const match = stack.match(/\/assets\/([\w-]+\.js):(\d+):(\d+)/);
  return match ? { asset: match[1], line: Number(match[2]), column: Number(match[3]) } : undefined;
}
export function report(kind: Fault, stack = '', recovered = false) {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  const now = Date.now(),
    frame = frameFor(stack);
  const key = [kind, frame?.asset, frame?.line, recovered].join(':');
  if (now - (recent.get(key) || 0) < 30000) return;
  if (recent.size > 100) recent.clear();
  recent.set(key, now);
  const area = location.pathname.split('/')[1]?.replace(/\.html$/, '');
  const route = ['admin', 'interview', 'portal', 'signin', 'signup', 'pricing', 'app'].includes(
    area,
  )
    ? area
    : 'public';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (route === 'app') {
    try {
      const token = localStorage.getItem('roundone_auth_token') || localStorage.getItem('token');
      if (token) headers.Authorization = 'Bearer ' + token;
    } catch {
      /* Restricted storage. */
    }
  }
  void fetch('/api/incident-events', {
    method: 'POST',
    headers,
    body: JSON.stringify({ kind, route, frame, recovered }),
    keepalive: true,
  }).catch(() => {});
}
export function monitorBrowser() {
  window.addEventListener(
    'error',
    (e: Event) => {
      if (e instanceof ErrorEvent) {
        report('browser', e.error?.stack || [e.filename, e.lineno, e.colno].join(':'));
      } else if (
        e.target instanceof HTMLScriptElement ||
        (e.target instanceof HTMLLinkElement && e.target.rel === 'stylesheet')
      ) {
        report('asset');
      }
    },
    true,
  );
  window.addEventListener('unhandledrejection', (e) => {
    if (e.reason?.name !== 'AbortError' && e.reason?.name !== 'ApiError')
      report('browser', e.reason?.stack);
  });
  window.addEventListener('offline', () =>
    feedback('You’re offline. Keep this page open and save your work.', 0),
  );
  window.addEventListener('online', () => {
    feedback('Connection restored. Check the last saved change before continuing.');
    report('offline', '', true);
  });
}
export function safeRead(url: string, options: RequestInit) {
  return (
    (options.method || 'GET').toUpperCase() === 'GET' &&
    !options.body &&
    /^\/(?:jobs(?:\/[\w-]+(?:\/(?:interviews|pipeline))?)?|api\/(?:resources(?:\/[\w-]+)?|site\/config|leetcode\/(?:topics|problems))|billing\/(?:pricing|balance|history)|org\/responses)$/.test(
      url.split('?')[0],
    )
  );
}
function delay(ms: number, signal?: AbortSignal | null) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
  });
}
// One retry only for known read-only requests. Never replay a submission.
export async function resilientFetch(url: string, options: RequestInit): Promise<Response> {
  let first: Response | undefined;
  const read = safeRead(url, options);
  try {
    first = await fetch(url, options);
    if (!read || ![408, 429, 502, 503, 504].includes(first.status)) return first;
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (!read || !navigator.onLine) {
      report('network');
      throw error;
    }
  }
  const wait = first?.headers.get('Retry-After');
  const seconds = wait ? Math.ceil(Number(wait)) : 2;
  if (
    first &&
    (!Number.isFinite(seconds) || seconds > 5 || seconds < 1 || (first.status === 429 && !wait))
  )
    return first;
  const headers = new Headers(options.headers);
  const id = first?.headers.get('X-Incident-ID');
  if (id) headers.set('X-Recovery-For', id);
  try {
    for (let s = seconds; s > 0; s--) {
      feedback('Temporary issue. Retrying in ' + s + 's…', 1500);
      await delay(1000, options.signal);
    }
    feedback('Retrying…', 7500);
    const response = await fetch(url, { ...options, headers, cache: 'no-store' });
    if (!first) report('network', '', response.ok);
    feedback(
      response.ok
        ? 'Recovered. Your request succeeded.'
        : 'Still unavailable. Please try again later.',
    );
    return response;
  } catch (error) {
    if (options.signal?.aborted) {
      feedback('');
      throw error;
    }
    report('network');
    feedback('Connection failed. Please check your network and try again.');
    throw error;
  }
}
