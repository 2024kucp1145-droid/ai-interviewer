import { useEffect, useState } from 'react';
import { Monitor, Smartphone, Tablet, HelpCircle, ArrowLeft, ArrowRight } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface Login {
  id: number;
  full_name: string;
  email: string;
  portal: string;
  device: 'Phone' | 'Tablet' | 'Computer' | 'Unknown';
  os: string;
  browser: string;
  logged_at: string;
}
interface HistoryPage {
  entries: Login[];
  next: number | null;
}
const icons = { Computer: Monitor, Phone: Smartphone, Tablet, Unknown: HelpCircle };
const format = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

export function LoginHistory({ token, onExpired }: { token: string; onExpired: () => void }) {
  const [cursors, setCursors] = useState<number[]>([]);
  const [result, setResult] = useState<HistoryPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const before = cursors.at(-1);
  function changePage(pages: number[]) {
    setCursors(pages);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    let active = true;
    setFailed(false);
    setResult(null);
    apiFetch<HistoryPage>('/api/admin/login-history' + (before ? '?before=' + before : ''), {
      tokenOverride: token,
    })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401 || error.status === 403) onExpired();
        else setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token, before, retry, onExpired]);
  return (
    <section aria-label="Successful sign-ins" className="space-y-4">
      <p className="text-sm text-[var(--muted)]">
        Successful sign-ins, newest first. Times are in India Standard Time (IST). Computer includes
        laptops and desktops.
      </p>
      {failed ? (
        <div role="alert">
          Couldn’t load login history.{' '}
          <button className="r1-btn-secondary" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : !result ? (
        <p role="status">Loading sign-ins…</p>
      ) : !result.entries.length ? (
        <p role="status">No sign-ins recorded yet. New sign-ins will appear here.</p>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <div
              aria-hidden="true"
              className="hidden grid-cols-[2fr_1fr_1fr_1fr_1.5fr] gap-4 bg-[var(--surface-subtle)] px-5 py-3 text-sm font-semibold lg:grid"
            >
              {['Name and email', 'Device', 'Operating system', 'Browser', 'Login time (IST)'].map(
                (label) => (
                  <span key={label}>{label}</span>
                ),
              )}
            </div>
            <ol className="divide-y divide-[var(--border)]">
              {result.entries.map((row) => {
                const Icon = icons[row.device] || HelpCircle;
                return (
                  <li
                    key={row.id}
                    className="grid grid-cols-2 items-center gap-3 px-4 py-4 text-sm lg:grid-cols-[2fr_1fr_1fr_1fr_1.5fr] lg:gap-4 lg:px-5"
                  >
                    <div className="col-span-2 min-w-0 [overflow-wrap:anywhere] lg:col-span-1">
                      <strong>{row.full_name || 'Name unavailable'}</strong>{' '}
                      <span className="text-xs text-[var(--muted)]">· {row.portal}</span>
                      <p className="text-[var(--muted)]">{row.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon aria-hidden="true" size={17} className="text-[var(--accent)]" />
                      <span className="sr-only">Device </span>
                      {row.device}
                    </div>
                    <div>
                      <span className="text-[var(--muted)] lg:sr-only">OS </span>
                      {row.os}
                    </div>
                    <div>
                      <span className="text-[var(--muted)] lg:sr-only">Browser </span>
                      {row.browser}
                    </div>
                    <time className="tabular-nums" dateTime={row.logged_at}>
                      <span className="sr-only">Login time </span>
                      {format.format(new Date(row.logged_at))}
                    </time>
                  </li>
                );
              })}
            </ol>
          </div>
          {(cursors.length > 0 || result.next !== null) && (
            <nav
              aria-label="Login history pages"
              className="flex items-center justify-between gap-2"
            >
              <button
                disabled={!cursors.length}
                className="r1-btn-secondary"
                onClick={() => changePage(cursors.slice(0, -1))}
              >
                <ArrowLeft size={16} /> Newer
              </button>
              <span className="text-sm">Page {cursors.length + 1}</span>
              <button
                disabled={!result.next}
                className="r1-btn-secondary"
                onClick={() => {
                  const next = result.next;
                  if (next) changePage([...cursors, next]);
                }}
              >
                Older <ArrowRight size={16} />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
