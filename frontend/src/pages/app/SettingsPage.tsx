import { updateSettings } from '@/lib/devices';
import { PrivacyLink } from '@/components/layout/PrivacyLink';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Clock,
  Copy,
  CreditCard,
  Globe,
  History,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme, type ThemeMode } from '@/hooks/useTheme';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';

interface TeamMember {
  id: string;
  email: string;
  full_name: string;
  org_role: string;
  created_at?: string;
}

interface TeamInvite {
  id: string;
  email: string;
  org_role: string;
  expires_at: string;
  created_at?: string;
}

interface TeamPayload {
  currentUserRole: string;
  members: TeamMember[];
  invites: TeamInvite[];
  seatPolicy?: {
    freeSeats: number;
    paidExtraSeats: number;
    totalAllowedHrSeats: number;
    usedHrSeats: number;
    pricePerExtraSeatUsd: number;
  };
}

interface HistoryItem {
  id: string;
  action: string;
  actor_email?: string | null;
  actor_name?: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
  details?: string | Record<string, unknown> | null;
  created_at: string;
}

const LANGUAGE_OPTIONS = [
  {
    code: 'en',
    label: 'English (US)',
    native: 'English',
    desc: 'Default workspace & interview language',
  },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', desc: 'Hindi prompts & candidate instructions' },
  {
    code: 'hinglish',
    label: 'Hinglish',
    native: 'Hinglish',
    desc: 'Conversational English + Hindi mix',
  },
  { code: 'es', label: 'Spanish', native: 'Español', desc: 'Spanish workspace & candidate UI' },
  { code: 'fr', label: 'French', native: 'Français', desc: 'French workspace & candidate UI' },
  { code: 'de', label: 'German', native: 'Deutsch', desc: 'German workspace & candidate UI' },
  { code: 'ja', label: 'Japanese', native: '日本語', desc: 'Japanese workspace & candidate UI' },
] as const;

const THEME_STORAGE_PREF = 'flexhire_theme_pref';
const LANG_STORAGE_KEY = 'flexhire_language';

function formatDateTime(iso?: string | null) {
  if (!iso) return 'Not set';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatActionLabel(action: string) {
  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function SettingsPage() {
  useDocumentHead({
    title: 'Settings | FlexHire',
    description:
      'Manage appearance, language preferences, HR team invites, activity history, and session sign out.',
  });

  const navigate = useNavigate();
  const { user, org, signOut, token } = useAuth();
  const { theme, setTheme } = useTheme();

  // Appearance
  const [themePref, setThemePref] = useState<'light' | 'dark' | 'system'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_PREF);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {}
    return theme;
  });

  // Language
  const [language, setLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) || 'en';
    } catch {
      return 'en';
    }
  });

  // Invite HR & Seat Policy (1 free HR member allowed; $5 per additional HR member)
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [seatPolicy, setSeatPolicy] = useState({
    freeSeats: 1,
    paidExtraSeats: 0,
    totalAllowedHrSeats: 1,
    usedHrSeats: 0,
    pricePerExtraSeatUsd: 5,
  });
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'recruiter' | 'reviewer'>('recruiter');
  const [lastInviteUrl, setLastInviteUrl] = useState('');

  // History
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTeamAndHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [teamRes, histRes] = await Promise.all([
        apiFetch<TeamPayload>('/org/team').catch(() => null),
        apiFetch<{ activities?: HistoryItem[] }>('/org/history?limit=40').catch(() => null),
      ]);
      if (teamRes) {
        setMembers(teamRes.members || []);
        setInvites(teamRes.invites || []);
        if (teamRes.seatPolicy) {
          setSeatPolicy(teamRes.seatPolicy);
        }
      }
      if (histRes?.activities) {
        setHistory(histRes.activities);
      }
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadTeamAndHistory();
  }, [loadTeamAndHistory]);

  const handleAppearanceChange = (choice: 'light' | 'dark' | 'system') => {
    setThemePref(choice);
    if (token)
      void updateSettings(token, { theme: choice }).catch(() =>
        setError('Appearance saved on this browser only.'),
      );
    try {
      localStorage.setItem(THEME_STORAGE_PREF, choice);
    } catch {}
    if (choice === 'system') {
      const sysDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      setTheme(sysDark ? 'dark' : 'light');
    } else {
      setTheme(choice as ThemeMode);
    }
    setNotice(`Appearance updated to ${choice}.`);
    setError('');
  };

  const handleLanguageChange = async (code: string) => {
    setLanguage(code);
    if (token)
      void updateSettings(token, { language: code }).catch(() =>
        setError('Language saved on this browser only.'),
      );
    try {
      localStorage.setItem(LANG_STORAGE_KEY, code);
    } catch {}
    setNotice(`Language set to ${LANGUAGE_OPTIONS.find((l) => l.code === code)?.label || code}.`);
    setError('');
    try {
      await apiFetch('/org/preferences', {
        method: 'PUT',
        body: JSON.stringify({ language: code }),
      });
    } catch {
      // Local persistence already succeeded
    }
  };

  const handleInviteHr = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid HR work email address.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{
        success?: boolean;
        signupUrl?: string;
        email?: string;
      }>('/org/team/invite', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, org_role: inviteRole }),
      });
      setInviteEmail('');
      if (res.signupUrl) {
        setLastInviteUrl(`${window.location.origin}${res.signupUrl}`);
      }
      setNotice(`Invitation created for ${res.email || cleanEmail}.`);
      await loadTeamAndHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send the invitation.');
    } finally {
      setBusy(false);
    }
  };

  const handlePurchaseExtraSeat = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{
        success?: boolean;
        seatPolicy?: TeamPayload['seatPolicy'];
        message?: string;
      }>('/org/team/add-seat', {
        method: 'POST',
        body: JSON.stringify({ seats: 1 }),
      });
      if (res.seatPolicy) setSeatPolicy(res.seatPolicy);
      setNotice(res.message || '1 extra HR seat ($5/person) added to your workspace.');
      await loadTeamAndHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add extra HR seat.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMemberOrInvite = async (id: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiFetch(`/org/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setNotice('Team access removed.');
      await loadTeamAndHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/signin', { replace: true });
  };

  const nonOwnerMembers = members.filter((m) => m.id !== user?.id && m.org_role !== 'owner');
  const usedHrSeats = nonOwnerMembers.length + invites.length;
  const seatsRemaining = Math.max(0, seatPolicy.totalAllowedHrSeats - usedHrSeats);
  const limitReached = seatsRemaining === 0;

  return (
    <RecruiterShell title="Settings" subtitle="Manage your team, preferences and sign-in sessions.">
      <div className="space-y-6">
        {notice && (
          <div
            className="rounded-[10px] border px-4 py-3 text-[13px]"
            style={{
              borderColor: 'var(--status-green-text)',
              backgroundColor: 'var(--status-green-bg)',
              color: 'var(--status-green-text)',
            }}
          >
            {notice}
          </div>
        )}
        {error && (
          <div
            className="rounded-[10px] border px-4 py-3 text-[13px]"
            style={{
              borderColor: 'var(--status-red-text)',
              backgroundColor: 'var(--status-red-bg)',
              color: 'var(--status-red-text)',
            }}
          >
            {error}
          </div>
        )}

        {/* 1. APPEARANCE */}
        <MagicBentoPanel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[22px] text-[var(--text)]">Appearance</h2>
              <p className="text-[13px] text-[var(--muted)]">
                Choose how FlexHire looks across your workspace.
              </p>
            </div>
            <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 font-mono text-xs text-[var(--muted)]">
              Active: {theme}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                key: 'light' as const,
                label: 'Light',
                desc: 'Clean daylight workspace',
                Icon: Sun,
              },
              { key: 'dark' as const, label: 'Dark', desc: 'Low-glare studio mode', Icon: Moon },
              {
                key: 'system' as const,
                label: 'System',
                desc: 'Match OS appearance',
                Icon: Monitor,
              },
            ].map(({ key, label, desc, Icon }) => {
              const active = themePref === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleAppearanceChange(key)}
                  className="flex items-start justify-between rounded-[12px] border p-4 text-left transition"
                  style={{
                    backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
                      <Icon className="h-4 w-4 text-[var(--accent)]" />
                    </div>
                    <div>
                      <strong className="block text-[14px] text-[var(--text)]">{label}</strong>
                      <span className="text-[12px] text-[var(--muted)]">{desc}</span>
                    </div>
                  </div>
                  {active && <Check className="h-4 w-4 text-[var(--accent)]" />}
                </button>
              );
            })}
          </div>
        </MagicBentoPanel>

        {/* 2. LANGUAGES */}
        <MagicBentoPanel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Globe className="h-5 w-5 text-[var(--accent)]" />
              <div>
                <h2 className="font-display text-[22px] text-[var(--text)]">Languages</h2>
                <p className="text-[13px] text-[var(--muted)]">
                  Select your preferred workspace &amp; interview language.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 font-mono text-xs text-[var(--accent)]">
              {LANGUAGE_OPTIONS.find((l) => l.code === language)?.label || 'English'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {LANGUAGE_OPTIONS.map((lang) => {
              const active = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => void handleLanguageChange(lang.code)}
                  className="flex items-center justify-between gap-3 rounded-[10px] border p-3.5 text-left transition"
                  style={{
                    backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <div>
                    <strong className="block text-[13px] text-[var(--text)]">
                      {lang.label}{' '}
                      <span className="font-normal text-[var(--muted)]">({lang.native})</span>
                    </strong>
                    <span className="text-xs text-[var(--muted)]">{lang.desc}</span>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />}
                </button>
              );
            })}
          </div>
        </MagicBentoPanel>

        {/* 3. INVITE HR (1 Free HR Member · $5 per extra person) */}
        <MagicBentoPanel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <UserPlus className="mt-1 h-5 w-5 text-[var(--accent)]" />
              <div>
                <h2 className="font-display text-[22px] text-[var(--text)]">Invite a teammate</h2>
                <p className="text-[13px] text-[var(--muted)]">
                  <strong>1 HR member</strong> is included free with your workspace. Need more HR
                  team members? Each extra HR seat is <strong>$5 / person</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-[var(--text)]">
                Seats Used: {usedHrSeats} / {seatPolicy.totalAllowedHrSeats}
              </span>
              <span className="rounded-full bg-[var(--accent-tint)] px-3 py-1 font-semibold text-[var(--accent)]">
                Extra Seat: ${seatPolicy.pricePerExtraSeatUsd}/person
              </span>
            </div>
          </div>

          {limitReached && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-amber-500/40 bg-amber-500/10 px-4 py-3">
              <div className="text-[13px]">
                <strong className="text-[var(--status-amber-text)]">
                  Your free seat is in use.
                </strong>{' '}
                <span className="text-[var(--muted)]">
                  Add a seat for <strong>$5</strong> to invite another teammate.
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePurchaseExtraSeat()}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3.5 py-2 font-mono text-[12px] font-semibold text-[var(--button-ink)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Add seat ($5)
              </button>
            </div>
          )}

          <form onSubmit={handleInviteHr} className="mt-4 flex flex-wrap gap-2.5">
            <input
              type="email"
              required
              aria-label="Teammate email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="hr.teammate@company.com"
              className="h-[42px] min-w-[220px] flex-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[13px]"
            />
            <select
              value={inviteRole}
              onChange={(e) =>
                setInviteRole(e.target.value === 'reviewer' ? 'reviewer' : 'recruiter')
              }
              aria-label="Teammate role"
              className="h-[42px] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
            >
              <option value="recruiter">Recruiter · Create and review</option>
              <option value="reviewer">Reviewer · View scorecards</option>
            </select>
            <button
              type="submit"
              disabled={busy || limitReached}
              className="r1-btn-primary h-[42px] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Send invitation
            </button>
          </form>
          <PrivacyLink />

          {lastInviteUrl && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs">
              <span className="truncate text-[var(--muted)]">Invite link: {lastInviteUrl}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(lastInviteUrl);
                  setNotice('HR invite link copied to clipboard.');
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
          )}

          {/* Active HR Members & Pending Invites */}
          <div className="mt-5 space-y-2">
            <p className="flex items-center gap-1.5 font-mono text-xs text-[var(--muted)]">
              <Users className="h-3.5 w-3.5" /> Workspace Members ({members.length}) &amp; Pending
              Invites ({invites.length})
            </p>
            <div className="divide-y divide-[var(--border)] rounded-[10px] border border-[var(--border)] bg-[var(--bg)]">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]"
                >
                  <div>
                    <strong className="text-[var(--text)]">{m.full_name || m.email}</strong>
                    <span className="ml-2 text-[12px] text-[var(--muted)]">{m.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[var(--surface)] px-2 py-0.5 font-mono text-xs text-[var(--accent)]">
                      {m.org_role}
                    </span>
                    {m.id !== user?.id && m.org_role !== 'owner' && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveMemberOrInvite(m.id)}
                        className="inline-flex items-center gap-1 rounded border border-red-500/30 px-2 py-1 font-mono text-xs text-[var(--status-red-text)] hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]"
                >
                  <div>
                    <strong className="text-[var(--text)]">{inv.email}</strong>
                    <span className="ml-2 font-mono text-xs text-[var(--status-amber-text)]">
                      Pending Invite
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[var(--surface)] px-2 py-0.5 font-mono text-xs text-[var(--muted)]">
                      {inv.org_role}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveMemberOrInvite(inv.id)}
                      className="inline-flex items-center gap-1 rounded border border-red-500/30 px-2 py-1 font-mono text-xs text-[var(--status-red-text)] hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3 w-3" /> Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </MagicBentoPanel>

        {/* 4. ACTIVITY HISTORY WITH DATE & TIME */}
        <MagicBentoPanel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <History className="h-5 w-5 text-[var(--accent)]" />
              <div>
                <h2 className="font-display text-[22px] text-[var(--text)]">History</h2>
                <p className="text-[13px] text-[var(--muted)]">
                  Workspace audit log with exact date &amp; time for interviews, invites, and
                  settings changes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadTeamAndHistory()}
              disabled={loadingHistory}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="mt-4 max-h-[300px] overflow-y-auto rounded-[10px] border border-[var(--border)] bg-[var(--bg)]">
            {history.length === 0 ? (
              <p className="p-5 text-center text-[13px] text-[var(--muted)]">
                No workspace history recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="mr-2 rounded bg-[var(--accent-tint)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
                        {formatActionLabel(h.action)}
                      </span>
                      <span className="text-[var(--text)]">
                        {h.actor_email || h.actor_name || 'Workspace User'}
                      </span>
                      {h.entity_type && (
                        <span className="ml-2 font-mono text-xs text-[var(--muted)]">
                          ({h.entity_type})
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--muted)]">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(h.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </MagicBentoPanel>

        {/* 5. SIGN OUT */}
        <MagicBentoPanel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-[22px] text-[var(--text)]">
                Account &amp; Sign Out
              </h2>
              <p className="text-[13px] text-[var(--muted)]">
                Signed in as <strong>{user?.email || 'Recruiter'}</strong> in{' '}
                <strong>{org?.name || 'Workspace'}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-2 rounded-[10px] border border-red-500/40 bg-red-500/10 px-5 py-2.5 font-mono text-[13px] font-semibold text-[var(--status-red-text)] transition hover:bg-red-500/20"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </MagicBentoPanel>
      </div>
    </RecruiterShell>
  );
}
