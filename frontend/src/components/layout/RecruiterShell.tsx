import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  CreditCard,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { apiFetch } from '@/lib/api';

interface RecruiterShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const SIDEBAR_LINKS = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard, exact: true },
  { label: 'Interviews', to: '/app/interviews', icon: Briefcase },
  { label: 'Candidates', to: '/app/candidates', icon: Users },
  { label: 'Templates', to: '/app/templates', icon: Layers },
  { label: 'Billing', to: '/app/billing', icon: CreditCard },
  { label: 'Settings', to: '/app/settings', icon: Settings },
] as const;

export function RecruiterShell({ title, subtitle, actions, children }: RecruiterShellProps) {
  const { isAuthenticated, loading, user, org, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [credits, setCredits] = useState<number | null>(org?.included_interviews ?? null);

  useEffect(() => {
    if (!isAuthenticated) return;
    apiFetch<{ creditsRemaining?: number }>('/billing/balance')
      .then((res) => {
        if (typeof res?.creditsRemaining === 'number') {
          setCredits(res.creditsRemaining);
        }
      })
      .catch(() => {});
  }, [isAuthenticated, location.pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <div className="flex items-center gap-3 font-mono text-[13px] text-[var(--muted)]">
          <span
            className="h-2.5 w-2.5 animate-pulse rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
          />
          Verifying workspace session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/signin?next=${next}`} replace />;
  }

  const handleSignOut = async () => {
    await signOut();
    navigate('/signin', { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link
          to="/"
          className="flex items-center gap-2.5 px-2 py-1.5 no-underline"
          style={{ color: 'var(--text)' }}
        >
          <span
            className="flex h-7 items-center gap-1.5 rounded-[7px] border px-2 font-mono text-[12px] font-semibold"
            style={{
              backgroundColor: 'var(--code-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--code-text)',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            R1
          </span>
          <span className="font-display text-[22px] leading-none">RoundOne</span>
        </Link>

        {/* Organization Pill */}
        <div className="mt-4 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
          <p className="truncate text-[13px] font-semibold text-[var(--text)]">
            {org?.name || 'Hiring Workspace'}
          </p>
          <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[var(--muted)]">
            <span className="uppercase">{(org?.plan || 'free_trial').replace(/_/g, ' ')}</span>
            <span>{credits !== null ? `${credits} credits` : '—'}</span>
          </div>
        </div>

        <nav className="mt-6 space-y-1" aria-label="Workspace navigation">
          {SIDEBAR_LINKS.map((item) => {
            const Icon = item.icon;
            const exact = 'exact' in item && item.exact;
            const active = exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="flex h-[40px] items-center gap-2.5 rounded-[8px] px-3 text-[14px] no-underline transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-tint)' : 'transparent',
                  color: active ? 'var(--text)' : 'var(--muted)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  style={{ color: active ? 'var(--accent)' : 'var(--muted)' }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-[var(--border)] pt-4">
        <div className="px-2">
          <p className="truncate text-[13px] font-semibold text-[var(--text)]">
            {user?.fullName || user?.full_name || 'Recruiter'}
          </p>
          <p className="truncate font-mono text-[11px] text-[var(--muted)]">{user?.email}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--border-strong)]"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-[38px] flex-1 items-center justify-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px] font-medium text-[var(--text)] hover:border-[var(--border-strong)]"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[252px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (Mobile nav toggle + Header) */}
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen((p) => !p)}
                aria-label="Toggle workspace menu"
                aria-expanded={mobileOpen}
                className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg)] lg:hidden"
              >
                {mobileOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-display text-[28px] leading-[1.1] text-[var(--text)] sm:text-[32px]">
                  {title}
                </h1>
                {subtitle && (
                  <p className="mt-0.5 truncate text-[13px] text-[var(--muted)]">{subtitle}</p>
                )}
              </div>
            </div>

            {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-b border-[var(--border)] bg-[var(--surface)] lg:hidden">
            {navContent}
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
