import { type AdminUser } from './types';

export const ADMIN_TOKEN_KEY = 'roundone_admin_token';

export const ADMIN_PROFILE_KEY = 'roundone_admin_profile_token';

export const ADMIN_USER_KEY = 'roundone_admin_user';

export function readAdminToken(): string | null {
  try {
    localStorage.removeItem(ADMIN_PROFILE_KEY);
    const handle = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (handle?.startsWith('fh-admin-')) return handle;
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    return null;
  } catch {
    return null;
  }
}

export function readAdminUser(): AdminUser | null {
  try {
    const raw = localStorage.getItem(ADMIN_USER_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}
