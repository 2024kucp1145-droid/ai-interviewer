import { useState, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';

import PillNav from '@/components/reactbits/PillNav';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/contexts/AuthContext';
import { Brand } from './Brand';
import { useSitePages } from '@/lib/siteConfig';
import { isSafeUrl } from '@/lib/sanitizeHtml';

const NAV_LINKS = [
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'Interview demo', to: '/#inside-interview' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Join interview', to: '/interview' },
  { label: 'My reports', to: '/portal/profile' },
];

export function SiteHeader() {
  const { isDark, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const sitePages = useSitePages();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const customHeaderLinks = sitePages
    .filter((p) => p.placement === 'header' || p.placement === 'both')
    .slice(0, 3)
    .map((p) => {
      const externalOnly = Boolean(
        p.link_url &&
        !p.has_content &&
        isSafeUrl(p.link_url, true, false) &&
        /^https?:\/\//i.test(p.link_url),
      );
      return externalOnly
        ? { label: p.title, to: '', href: p.link_url }
        : { label: p.title, to: `/p/${encodeURIComponent(p.slug)}`, href: undefined };
    });

  const allNavItems = [
    ...NAV_LINKS.map((item) => ({
      label: item.label,
      to: item.to,
      href: undefined as string | undefined,
    })),
    ...customHeaderLinks,
  ];

  const handleLinkClick = (to: string) => {
    setMobileOpen(false);
    if (to.startsWith('/#') && location.pathname === '/') {
      const targetId = to.slice(2);
      document.getElementById(targetId)?.scrollIntoView();
    }
  };

  return (
    <header
      className="fh-site-header sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'var(--header-bg)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="r1-container flex h-[74px] items-center justify-between gap-2">
        {/* Brand */}
        <Link
          to={location.pathname === '/' ? '/#top' : '/'}
          onClick={() => handleLinkClick('/#top')}
          className="flex shrink-0 items-center gap-2.5 no-underline"
          style={{ color: 'var(--text)' }}
        >
          <Brand />
        </Link>

        {/* Desktop Nav */}
        <div className="hidden min-w-0 flex-1 justify-center lg:flex">
          <PillNav
            ariaLabel="Primary navigation"
            theme={location.pathname === '/' ? 'dark' : 'auto'}
            layout="joined"
            size="sm"
            surface="none"
            itemStyle="text"
            hoverEffect="glide"
            indicator="pill"
            collapse="auto"
            intro={false}
            style={
              {
                '--pn-shadow': 'none',
              } as CSSProperties
            }
            activeValue={
              allNavItems.find((item) =>
                item.to && item.to.startsWith('/#')
                  ? location.pathname === '/' && location.hash === item.to.slice(1)
                  : item.to
                    ? location.pathname.startsWith(item.to)
                    : false,
              )?.to ?? ''
            }
            items={allNavItems.map((item) => ({
              value: item.to || item.href || item.label,
              label: item.label,
              ...(item.to ? { to: item.to } : { href: item.href }),
            }))}
            onItemClick={(item) => handleLinkClick(item.to || item.href || '/')}
          />
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors duration-150 hover:border-[var(--border-strong)]"
          >
            {isDark ? <Sun size={17} strokeWidth={1.75} /> : <Moon size={17} strokeWidth={1.75} />}
          </button>

          {isAuthenticated ? (
            <Link
              to="/app"
              className="r1-btn-primary r1-header-account-link text-[14px] no-underline"
            >
              Open workspace
            </Link>
          ) : (
            <Link to="/signin" className="r1-btn-primary text-[14px] no-underline">
              <span className="hidden xl:inline">Recruiter sign in</span>
              <span className="xl:hidden">Sign in</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] lg:hidden"
          >
            {mobileOpen ? (
              <X size={18} strokeWidth={1.75} />
            ) : (
              <Menu size={18} strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-panel"
          className="max-h-[calc(100dvh-74px)] overflow-y-auto border-t border-[var(--border)] bg-[var(--surface)] lg:hidden"
        >
          <div className="r1-container flex flex-col gap-1 py-4">
            {allNavItems.map((item) =>
              item.href ? (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-[44px] items-center rounded-[8px] px-3 text-[15px] text-[var(--text)] no-underline hover:bg-[var(--surface-subtle)]"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => handleLinkClick(item.to)}
                  className="flex h-[44px] items-center rounded-[8px] px-3 text-[15px] text-[var(--text)] no-underline hover:bg-[var(--surface-subtle)]"
                >
                  {item.label}
                </Link>
              ),
            )}
            <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  onClick={() => setMobileOpen(false)}
                  className="r1-btn-primary w-full no-underline"
                >
                  Open workspace
                </Link>
              ) : (
                <>
                  <Link
                    to="/signin"
                    onClick={() => setMobileOpen(false)}
                    className="r1-btn-secondary w-full no-underline"
                  >
                    Recruiter sign in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="r1-btn-primary w-full no-underline"
                  >
                    Start free trial
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
