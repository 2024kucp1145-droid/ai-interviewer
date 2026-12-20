import { type AuthMode, type AdminUser } from './types';

export const ADMIN_TOKEN_KEY = 'roundone_admin_token';

export const ADMIN_PROFILE_KEY = 'roundone_admin_profile_token';

export const ADMIN_USER_KEY = 'roundone_admin_user';

export const AUTH_MODE_LABELS: Record<AuthMode, string> = {
  provider: 'Sign in',
  login: 'Admin ID',
  register: 'Join with a code',
  reset: 'Reset',
};

export function readAdminToken(): string | null {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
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
