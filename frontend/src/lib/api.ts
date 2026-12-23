import { resilientFetch } from './incidents/recovery';
const TOKEN_KEY = 'roundone_auth_token';
const USER_KEY = 'roundone_auth_user';
const ORG_KEY = 'roundone_auth_org';

export function getStoredToken(): string | null {
  try {
    const handle = localStorage.getItem(TOKEN_KEY);
    if (handle?.startsWith('fh-workspace-')) return handle;
    clearStoredSession();
    return null;
  } catch {
    return null;
  }
}

export const getAuthToken = getStoredToken;

/** Download a binary/text export endpoint using the workspace bearer token. */
export async function authorizedDownload(url: string, fallbackFilename: string): Promise<void> {
  const token = getStoredToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Export failed with status ${res.status}`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export function setStoredSession(token: string): void {
  localStorage.removeItem('token');
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(ORG_KEY);
  localStorage.setItem(TOKEN_KEY, token);
}
export function clearStoredSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('token');
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ORG_KEY);
  } catch {
    // Ignore storage access errors cleanly
  }
}

export class ApiError extends Error {
  status: number;
  payload: Record<string, unknown>;

  constructor(message: string, status: number, payload: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

interface RequestOptions extends RequestInit {
  tokenOverride?: string | null;
  skipAuth?: boolean;
}

export async function apiFetch<T = unknown>(url: string, options: RequestOptions = {}): Promise<T> {
  const { tokenOverride, skipAuth = false, headers: customHeaders, body, ...rest } = options;

  const headers = new Headers(customHeaders || {});
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type') && body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const authToken = tokenOverride ?? getStoredToken();
    if (authToken && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${authToken}`);
    }
  }

  const res = await resilientFetch(url, {
    ...rest,
    headers,
    body,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? ((await res.json().catch(() => ({}))) as Record<string, unknown>)
    : ({ message: await res.text().catch(() => '') } as Record<string, unknown>);

  if (!res.ok) {
    if (
      (res.status === 401 || res.status === 403) &&
      url.startsWith('/api/admin/') &&
      tokenOverride
    ) {
      window.dispatchEvent(new CustomEvent('roundone:admin-denied', { detail: tokenOverride }));
    } else if (res.status === 401 && !skipAuth && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('roundone:unauthorized'));
    }
    const errMsg =
      (typeof data.error === 'string' && data.error) ||
      (typeof data.message === 'string' && data.message) ||
      `Request failed with status ${res.status}`;
    throw new ApiError(errMsg, res.status, data);
  }

  return data as T;
}
