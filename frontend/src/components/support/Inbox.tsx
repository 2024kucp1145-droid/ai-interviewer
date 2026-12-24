import { PrivacyLink } from '@/components/layout/PrivacyLink';
import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { type Ticket, type Result, statuses, Thread } from './conversations';
import { useLive } from './useLive';

export function SupportInbox({ token, revision }: { token: string; revision: number }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState('All');
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [selected, setSelected] = useState('');
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [topic, setTopic] = useState<string>();
  const [notice, setNotice] = useState('');
  const listUrl =
    '/api/admin/support?' + new URLSearchParams({ status: filter, offset: String(offset) });
  const liveStatus = useLive(loading || saving ? undefined : topic, true, async () => {
    const data = await apiFetch<{ tickets: Ticket[]; more: boolean }>(listUrl, {
      tokenOverride: token,
      signal: AbortSignal.timeout(12000),
    });
    setTickets((old) =>
      JSON.stringify(old) === JSON.stringify(data.tickets) ? old : data.tickets,
    );
    setMore(data.more);
  });
  const current = tickets.find((t) => t.id === selected) ?? tickets[0];
  const draft = drafts[current?.id] || '';
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    apiFetch<{ tickets: Ticket[]; more: boolean; channel?: string }>(listUrl, {
      tokenOverride: token,
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.tickets))
          throw new Error('Could not load tickets. Refresh the inbox.');
        setTopic(data.channel || 'local-inbox');
        setSelected((old) =>
          data.tickets.some((t) => t.id === old) ? old : data.tickets[0]?.id || '',
        );
        setTickets(data.tickets);
        setMore(data.more);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setTickets([]);
          setError(e.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filter, offset, token, revision, reload]);
  async function update(status: string, reply = false) {
    setSaving(true);
    setError('');
    try {
      const result = await apiFetch<Result>('/api/admin/support/' + current.id, {
        method: 'PATCH',
        tokenOverride: token,
        body: JSON.stringify({
          status,
          version: current.version,
          message: reply ? draft.trim() : '',
        }),
      });
      setNotice(
        result.notice === 'failed'
          ? 'Saved. Email delivery failed.'
          : result.notice === 'sent'
            ? 'Saved and email sent.'
            : 'Saved.',
      );
      if (reply) setDrafts((d) => ({ ...d, [current.id]: '' }));
      setSelected(current.id);
      setReload((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update ticket.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="fh-support mt-6" aria-label="Support inbox">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="fh-hint">{liveStatus}</span>
        {['All', ...statuses].map((s) => (
          <button
            className="fh-chip"
            aria-pressed={filter === s}
            key={s}
            onClick={() => {
              setFilter(s);
              setSelected('');
              setOffset(0);
            }}
          >
            {s}
          </button>
        ))}
        <button aria-label="Refresh inbox" onClick={() => setReload((n) => n + 1)}>
          <RefreshCw size={16} />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading ? (
        <p role="status">Loading tickets…</p>
      ) : !current ? (
        <p>No tickets in this view.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="fh-list">
            {tickets.map((t) => (
              <button
                key={t.id}
                aria-pressed={t.id === current.id}
                onClick={() => setSelected(t.id)}
              >
                <small>
                  {t.audience} · #{t.id.slice(0, 8)} · {t.status}
                </small>
                <strong className="line-clamp-2">{t.thread.at(-1)?.text}</strong>
                <small>{new Date(t.updated_at).toLocaleString()}</small>
              </button>
            ))}
          </div>
          <article className="fh-detail">
            <h2>
              #{current.id.slice(0, 8)} · {current.status}
            </h2>
            <p className="fh-hint mb-4">
              {current.audience} · Unverified sender ·{' '}
              {current.assignee ? 'Last handled by ' + current.assignee : 'Unassigned'}
            </p>
            <Thread items={current.thread} staff />
            <PrivacyLink />
            <textarea
              className="my-4"
              rows={3}
              placeholder="Reply to the customer"
              aria-label="Reply to the customer"
              maxLength={1000}
              value={draft}
              disabled={saving}
              onChange={(e) => setDrafts({ ...drafts, [current.id]: e.target.value })}
            />
            <div className="flex flex-wrap gap-2">
              <button
                className="r1-btn-primary"
                disabled={saving || !draft.trim()}
                onClick={() => void update('In progress', true)}
              >
                Send reply
              </button>
              {statuses
                .filter((s) => s !== current.status)
                .map((s) => (
                  <button
                    className="fh-chip"
                    key={s}
                    disabled={saving}
                    onClick={() => void update(s)}
                  >
                    {s === 'Open' ? 'Reopen' : s === 'Resolved' ? 'Resolve' : 'Mark in progress'}
                  </button>
                ))}
            </div>
          </article>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        {offset > 0 && <button onClick={() => setOffset(offset - 20)}>Previous</button>}
        {more && <button onClick={() => setOffset(offset + 20)}>Next</button>}
      </div>
    </section>
  );
}
