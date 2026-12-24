import { applyTheme } from '@/hooks/useTheme';
export type Scope = 'workspace' | 'candidate' | 'admin';
export interface DeviceInfo {
  current: string;
  sessions: { id: string; device: string; created: number; expires: number; persistent: number }[];
  preferences: { theme?: 'light' | 'dark' | 'system'; language?: string; suggestions?: boolean };
}
export async function deviceRequest<T = DeviceInfo>(
  token: string,
  method = 'GET',
  body?: unknown,
  path = '',
): Promise<T> {
  const res = await fetch('/api/devices' + path, {
    method,
    headers: {
      'X-FlexHire-Device': '1',
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Could not update this device. Please sign in again.');
  return res.json();
}
const pending = new Map<string, Promise<string>>();
export function registerDevice(scope: Scope, token: string, remember = false) {
  const existing = pending.get(token);
  if (existing) return existing;
  const result = deviceRequest<{ handle: string }>(token, 'POST', { scope, remember })
    .then((r) => r.handle)
    .finally(() => pending.delete(token));
  pending.set(token, result);
  return result;
}
export function rememberEmail(email: string) {
  if (localStorage.getItem('fh.rememberEmail') === 'yes') localStorage.setItem('fh.email', email);
}
export function preferenceKey(token: string) {
  return 'fh.options.' + token;
}
export function suggestions(token: string) {
  return localStorage.getItem(preferenceKey(token)) === 'yes';
}
export async function restoreSettings(token: string) {
  const { preferences } = await deviceRequest(token);
  if (localStorage.getItem('roundone_auth_token') !== token) return;
  localStorage.setItem(preferenceKey(token), preferences.suggestions ? 'yes' : 'no');
  if (preferences.language) localStorage.setItem('flexhire_language', preferences.language);
  if (preferences.theme) {
    localStorage.setItem('flexhire_theme_pref', preferences.theme);
    applyTheme(
      preferences.theme === 'system'
        ? matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : preferences.theme,
    );
  }
}
export async function updateSettings(token: string, patch: DeviceInfo['preferences']) {
  const { preferences } = await deviceRequest(token);
  return deviceRequest(token, 'PUT', { ...preferences, ...patch });
}
