import { TelegramSetup, type TelegramStatus } from './TelegramSetup';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronDown,
  CircleCheck,
  Search,
  Radio,
  Activity,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { IncidentDetail, type Incident, type Channels } from './IncidentDetail';
import '@/styles/admin/incidents.css';

type Result = {
  runbook: Pick<Incident, 'title' | 'reason' | 'solution'>[];
  items: Incident[];
  active: number;
  channels: Channels;
  telegram?: TelegramStatus;
  cursor: string | null;
};
const filters = [
  ['all', 'All'],
  ['open', 'Needs review'],
  ['auto', 'Auto-recovered'],
  ['resolved', 'Closed'],
];
const labels: Record<string, string> = {
  open: 'Open',
  investigating: 'Investigating',
  auto: 'Auto-recovered',
  resolved: 'Resolved',
};
const clock = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'Asia/Kolkata',
});
export function IncidentCenter({ token, revision }: { token: string; revision: number }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [pages, setPages] = useState<string[]>([]);
  const [data, setData] = useState<Result>();
  const [selected, select] = useState<Incident | null>(null);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState('');
  const sequence = useRef(0);
  const cursor = pages.at(-1) || '';
  const load = useCallback(async () => {
    const ticket = ++sequence.current;
    try {
      const res = await apiFetch<Result>(
        '/api/admin/incidents?filter=' +
          filter +
          (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
        { tokenOverride: token, cache: 'no-store', signal: AbortSignal.timeout(10000) },
      );
      if (ticket !== sequence.current) return;
      setData(res);
      setChecked(new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
      setError('');
      setSelectedIfVisible(res);
    } catch {
      if (ticket === sequence.current)
        setError('The incident feed is unavailable. Check the database or refresh your session.');
    }
  }, [token, filter, cursor]);
  function setSelectedIfVisible(result: Result) {
    select((current) =>
      current
        ? (result.items.find((i) => i.id === current.id) ?? (result.cursor ? current : null))
        : null,
    );
  }
  useEffect(() => {
    let disposed = false,
      timer: number;
    async function tick() {
      if (!document.hidden) await load();
      if (!disposed) timer = window.setTimeout(tick, 5000);
    }
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    void tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      sequence.current++;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, revision]);
  const rows = (data?.items || []).filter((r) =>
    [r.org_name, r.org_id, r.id, r.title, r.route, r.location?.file, r.severity]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  if (selected && !rows.some((r) => r.id === selected.id) && !query) rows.unshift(selected);
  const reset = () => {
    select(null);
    setData(undefined);
    setQuery('');
  };
  return (
    <section aria-label="Incident feed" className="ic">
      <div className="ic-summary">
        <div>
          <span className="ic-kicker">
            <Activity size={16} />
            Service health
          </span>
          <h2>
            {data
              ? data.active +
                ' ' +
                (data.active === 1 ? 'incident' : 'incidents') +
                ' need' +
                (data.active === 1 ? 's' : '') +
                ' review'
              : 'Incident history'}
          </h2>
          <p>
            {error
              ? 'Updates paused'
              : checked
                ? 'Updated ' + checked + ' IST · Refreshes every 5s'
                : 'Connecting to the incident feed…'}
          </p>
        </div>
        {data && (
          <div className="ic-channels">
            {(['email', 'telegram'] as const).map((k) => (
              <span key={k} data-ready={data.channels[k]}>
                <i />
                {k === 'email' ? 'Email' : 'FlexHire Telegram'} ·{' '}
                {data.channels[k] ? 'Configured' : 'Setup needed'}
              </span>
            ))}
          </div>
        )}
      </div>
      {data?.telegram && <TelegramSetup status={data.telegram} token={token} refresh={load} />}
      {data && !data.channels.email && (
        <details className="ic-setup">
          <summary>Alert setup</summary>
          <p>
            Enable server alerts with INCIDENT_ALERTS_ENABLED. Email requires INCIDENT_ALERT_EMAIL
            and SMTP or Resend. Keep credentials in server settings. Delivery is disabled on Vercel
            previews.
          </p>
        </details>
      )}
      {!!data?.runbook?.length && (
        <details className="ic-setup">
          <summary>Common issues and fixes ({data?.runbook.length})</summary>
          {data?.runbook.map((entry) => (
            <details key={entry.title} className="ic-action">
              <summary>{entry.title}</summary>
              <p>{entry.reason}</p>
              <p>{entry.solution}</p>
            </details>
          ))}
        </details>
      )}
      <div className="ic-tools">
        <div>
          {filters.map(([key, title]) => (
            <button
              type="button"
              key={key}
              aria-pressed={filter === key}
              onClick={() => {
                if (key === filter) return;
                reset();
                setFilter(key);
                setPages([]);
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <label>
          <Search size={16} />
          <input
            type="search"
            placeholder="Search this page"
            aria-label="Search incidents on this page"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <div className="ic-error" role="alert">
          {error} <button onClick={() => void load()}>Retry</button>
        </div>
      )}
      <div className="ic-list">
        {rows.map((row) => {
          const open = selected?.id === row.id;
          return (
            <article key={row.id}>
              <button
                type="button"
                className="ic-row"
                aria-expanded={open}
                onClick={() => select(open ? null : row)}
              >
                <span className="ic-ident">
                  <i data-severity={row.severity} />
                  <span>
                    <strong>{row.title}</strong>
                    <small>
                      {row.severity} · {row.area} {row.http || ''} · {row.route}
                    </small>
                  </span>
                </span>
                <span>
                  <strong>{row.org_name || row.org_id || 'Unknown organization'}</strong>
                  <small>{clock.format(new Date(row.opened))} IST</small>
                </span>
                <span className="ic-badge" data-state={row.state}>
                  {labels[row.state]}
                </span>
                <ChevronDown size={16} />
              </button>
              {open && data && (
                <IncidentDetail
                  key={row.id}
                  item={row}
                  token={token}
                  channels={data.channels}
                  onChange={async () => {
                    select(null);
                    await load();
                  }}
                />
              )}
            </article>
          );
        })}
        {!rows.length && !error && (
          <div className="ic-empty">
            {data ? <CircleCheck /> : <Radio />}
            <strong>
              {!data
                ? 'Loading incidents…'
                : query
                  ? 'No matches on this page'
                  : filter === 'open'
                    ? 'No incidents need review'
                    : 'No incidents in this view'}
            </strong>
          </div>
        )}
      </div>
      {(pages.length > 0 || data?.cursor) && (
        <footer>
          <button
            disabled={!pages.length}
            onClick={() => {
              reset();
              setPages(pages.slice(0, -1));
            }}
          >
            <ChevronLeft size={16} />
            Newer
          </button>
          Page {pages.length + 1}
          <button
            disabled={!data?.cursor}
            onClick={() => {
              if (data?.cursor) {
                reset();
                setPages([...pages, data.cursor]);
              }
            }}
          >
            Older
            <ChevronRight size={16} />
          </button>
        </footer>
      )}
    </section>
  );
}
