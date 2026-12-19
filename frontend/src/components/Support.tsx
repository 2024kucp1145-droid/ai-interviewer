import { useEffect, useRef, useState } from 'react';
import { LifeBuoy, MessagesSquare, RefreshCw, Send, X, Copy, ArrowLeft, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import './support.css';
// Broadcast payloads never carry customer data. Fetch the thread again with the normal permissions.
function useLive(topic: string | undefined, admin: boolean, refresh: () => Promise<void>) {
  const latest = useRef(refresh);
  latest.current = refresh;
  const [state, setState] = useState('Connecting…');
  useEffect(() => {
    if (!topic) return;
    let stopped = false,
      connected = false,
      running = false,
      queued = false;
    let cleanup = () => {};
    let timer: number;
    async function sync() {
      if (stopped || document.hidden) return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      window.clearTimeout(timer);
      try {
        await latest.current();
        if (!stopped) setState(connected ? 'Live chat' : 'Auto-refresh');
      } catch {
        if (!stopped) setState('Reconnecting…');
      } finally {
        running = false;
        if (!stopped) timer = window.setTimeout(sync, queued ? 500 : connected ? 15000 : 4000);
        queued = false;
      }
    }
    timer = window.setTimeout(sync, 4000);
    document.addEventListener('visibilitychange', sync);
    void getSupabaseBrowserClient(false, admin)
      .then(({ client }) => {
        if (!client || stopped) return;
        const stream = client.channel(topic);
        cleanup = () => {
          void client.removeChannel(stream);
        };
        stream
          .on('broadcast', { event: 'changed' }, () => void sync())
          .subscribe((status) => {
            if (stopped) return;
            connected = status === 'SUBSCRIBED';
            void sync();
          });
      })
      .catch(() => {
        /* The scheduled refresh still runs. */
      });
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
      cleanup();
    };
  }, [topic, admin]);
  return state;
}

type Alerts = 'off' | 'pending' | 'on';
function EmailAlerts({ receipt, initial }: { receipt: string; initial: Alerts }) {
  const [state, setState] = useState(initial);
  const [address, setAddress] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function change(action: string) {
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch<{ alerts: Alerts }>('/api/support/alerts', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ receipt, action, email: address.trim(), code: code.trim() }),
      });
      setState(data.alerts);
      setCode('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change alerts.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="fh-alerts">
      <summary>
        Email alerts · {state === 'on' ? 'On' : state === 'pending' ? 'Confirm email' : 'Off'}
      </summary>
      {state === 'on' ? (
        <button disabled={busy} onClick={() => void change('off')}>
          Turn off alerts
        </button>
      ) : (
        <>
          {state === 'off' ? (
            <p>Get an email when support replies or updates this ticket.</p>
          ) : (
            <p>Check your inbox. Enter the 12-character confirmation code within 15 minutes.</p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void change(state === 'off' ? 'request' : 'verify');
            }}
          >
            {state === 'off' ? (
              <input
                type="email"
                required
                placeholder="Your email"
                aria-label="Alert email"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            ) : (
              <input
                autoComplete="off"
                required
                aria-label="Confirmation code"
                placeholder="Confirmation code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
            <button className="fh-chip" disabled={busy}>
              {busy ? 'Sending…' : state === 'off' ? 'Send code' : 'Confirm'}
            </button>
          </form>
          {state === 'pending' && (
            <button
              disabled={busy}
              onClick={() => {
                setState('off');
                setError('');
              }}
            >
              Change email or resend
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

type Message = { from: string; text: string; at?: number };
type Ticket = {
  id: string;
  audience: string;
  status: string;
  thread: Message[];
  version: number;
  assignee?: string;
  updated_at: number;
};
type Result = { ticket: Ticket; receipt?: string; channel?: string; alerts?: Alerts; notice?: string };
const statuses = ['Open', 'In progress', 'Resolved'];
const suggestions = {
  Visitor: ['How does FlexHire work?', 'Pricing and credits', 'Sign-in help'],
  Recruiter: ['Create a role', 'Invite candidates', 'Billing and credits'],
  Candidate: ['Join my interview', 'Find my report', 'Microphone help'],
  Interview: ['No sound', 'Microphone help', 'Submit an answer'],
};
type Audience = keyof typeof suggestions;
function Thread({ items, staff = false }: { items: Message[]; staff?: boolean }) {
  return (
    <div className="grid gap-3" aria-live="polite">
      {items.map((item, i) => {
        const mine = staff ? item.from === 'Support' : item.from === 'You';
        return (
          <div className={mine ? 'fh-bubble mine' : 'fh-bubble'} key={i}>
            <small>
              {staff && item.from === 'You' ? 'Customer' : item.from}
              {item.at ? ' · ' + new Date(item.at).toLocaleString() : ''}
            </small>
            <p>{item.text}</p>
          </div>
        );
      })}
    </div>
  );
}

export function Assistant({ audience }: { audience: Audience }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'chat' | 'create' | 'lookup' | 'ticket'>('chat');
  const [items, setItems] = useState<Message[]>([]);
  const [previous, setPrevious] = useState('');
  const [input, setInput] = useState('');
  const [receipt, setReceipt] = useState('');
  const [ticket, setTicket] = useState<Ticket>();
  const [topic, setTopic] = useState<string>();
  const [alerts, setAlerts] = useState<Alerts>('off');
  const [notice, setNotice] = useState('');
  const liveStatus = useLive(open && mode === 'ticket' ? topic : undefined, false, async () => {
    const data = await apiFetch<Result>('/api/support/ticket', {
      skipAuth: true,
      method: 'POST',
      body: JSON.stringify({ receipt }),
      signal: AbortSignal.timeout(12000),
    });
    setTicket((old) => (old?.id === data.ticket.id && old.version < data.ticket.version ? data.ticket : old));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const live = audience === 'Interview';
  const chat = mode === 'chat';
  const lookup = mode === 'lookup';
  useEffect(() => {
    if (open) {
      restoreFocus.current = true;
      field.current?.focus({ preventScroll: true });
    } else if (restoreFocus.current) launcher.current?.focus({ preventScroll: true });
  }, [open, mode]);
  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: 'nearest' });
  }, [items, ticket, open, busy, mode]);
  function go(next: typeof mode, value = '') {
    setMode(next);
    setInput(value);
    setError('');
    setCopied(false);
  }
  async function send(value: string, refresh = false) {
    const message = value.trim();
    if (busy || (!message && !refresh)) return;
    setBusy(true);
    setError('');
    const post = (data: object) => ({
      skipAuth: true,
      method: 'POST',
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(22000),
    });
    try {
      if (chat) {
        const result = await apiFetch<{ reply: string; topic?: string; source: string }>(
          '/api/support/ask',
          post({ message, audience, previous }),
        );
        setItems((old) => [
          ...old.slice(-18),
          { from: 'You', text: message },
          { from: result.source === 'Gemini' ? 'FlexHire AI' : 'Help guide', text: result.reply },
        ]);
        setPrevious(result.topic || '');
        setInput('');
      } else {
        const creating = mode === 'create';
        const data = await apiFetch<Result>(
          creating ? '/api/support/tickets' : '/api/support/ticket',
          post(
            creating
              ? { audience, message }
              : {
                  receipt: lookup ? message : receipt,
                  ...(!lookup && !refresh ? { message, version: ticket?.version } : {}),
                },
          ),
        );
        setTicket((old) =>
          old?.id === data.ticket.id && old.version > data.ticket.version ? old : data.ticket,
        );
        setTopic(data.channel || 'local-' + data.ticket.id);
        if (creating || lookup) setAlerts(data.alerts || 'off');
        if (!refresh)
          setNotice(data.notice === 'failed' ? 'Message saved. The team email alert could not be sent.' : '');
        if (creating || lookup) setReceipt(data.receipt || message);
        if (!refresh) go('ticket');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const prompt = lookup
    ? 'Private ticket code'
    : chat
      ? 'Ask about FlexHire'
      : mode === 'create'
        ? 'Describe the issue'
        : 'Reply to support';
  return (
    <div
      className="fh-support fh-float"
      onKeyDown={(e) => {
        if (open && !live && e.key === 'Escape') setOpen(false);
      }}
    >
      {!open ? (
        <button
          className="fh-launch"
          aria-label="Open FlexHire Assistant"
          ref={launcher}
          onClick={() => setOpen(true)}
        >
          <LifeBuoy size={21} />
          <span className={live ? 'hidden' : 'hidden sm:inline'}>Help</span>
        </button>
      ) : (
        <section role="dialog" aria-label="FlexHire Assistant" className="fh-dialog">
          <header>
            {!chat && (
              <button aria-label="Back to assistant" disabled={busy} onClick={() => go('chat')}>
                <ArrowLeft size={18} />
              </button>
            )}
            {chat ? <Sparkles size={19} /> : <MessagesSquare size={19} />}
            <strong className="grow">
              {chat
                ? 'FlexHire Assistant'
                : lookup
                  ? 'Check ticket'
                  : mode === 'create'
                    ? 'Contact support'
                    : liveStatus}
            </strong>
            <button aria-label="Close assistant" onClick={() => setOpen(false)}>
              <X size={19} />
            </button>
          </header>
          <div className="fh-scroll">
            {chat && (
              <>
                <h2>{live ? 'Interview tech support' : 'How can I help?'}</h2>
                <p className="fh-hint">
                  {live
                    ? 'Get help with your device or controls. Interview answers are off limits.'
                    : 'Choose a topic or describe the issue in your own words.'}
                </p>
                <div className="my-3 flex flex-wrap gap-2">
                  {suggestions[audience].map((s) => (
                    <button disabled={busy} className="fh-chip" key={s} onClick={() => void send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <Thread items={items} />
              </>
            )}
            {mode === 'create' && (
              <>
                <h2>Send a ticket</h2>
                <p>
                  Only the message below goes to our team. You’ll get a private code to return and read
                  replies.
                </p>
              </>
            )}
            {lookup && <p>Paste the private code you saved when you created your ticket.</p>}
            {mode === 'ticket' && ticket && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <strong>
                    #{ticket.id.slice(0, 8)} · {ticket.status}
                  </strong>
                  <button aria-label="Refresh ticket" disabled={busy} onClick={() => void send('', true)}>
                    <RefreshCw size={16} />
                  </button>
                </div>
                {notice && <p role="status">{notice}</p>}
                <EmailAlerts key={receipt} receipt={receipt} initial={alerts} />
                <div className="fh-secret">
                  <p>Save this code to check replies later. Anyone with it can access your ticket.</p>
                  <code className="select-all break-all">{receipt}</code>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(receipt);
                        setCopied(true);
                      } catch {
                        setError('Select the code above to copy it.');
                      }
                    }}
                  >
                    <Copy size={14} />
                    {copied ? 'Copied' : 'Copy code'}
                  </button>
                </div>
                <Thread items={ticket.thread} />
                {ticket.status === 'Resolved' && <p className="fh-hint">Reply to reopen this ticket.</p>}
              </>
            )}
            {busy && (
              <p role="status" className="fh-hint">
                {chat ? 'Finding an answer…' : 'Updating…'}
              </p>
            )}
            <div ref={end} />
          </div>
          {error && (
            <p className="px-4 text-sm" role="alert">
              {error}
            </p>
          )}
          <footer>
            {chat && (
              <div className="flex flex-wrap gap-3">
                <button disabled={busy} onClick={() => go('create', input || items.at(-2)?.text)}>
                  Contact support
                </button>
                <button disabled={busy} onClick={() => go(ticket ? 'ticket' : 'lookup')}>
                  {ticket ? 'My ticket' : 'Check ticket'}
                </button>
                {ticket && (
                  <button disabled={busy} onClick={() => go('lookup')}>
                    Enter code
                  </button>
                )}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
            >
              <input
                aria-label={prompt}
                ref={field}
                placeholder={prompt}
                maxLength={1000}
                value={input}
                autoComplete="off"
                disabled={busy}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                className="fh-launch"
                aria-label={lookup ? 'Find ticket' : mode === 'create' ? 'Send ticket' : 'Send message'}
                disabled={busy || !input.trim()}
              >
                <Send size={17} />
              </button>
            </form>
            <small>{chat ? 'AI help uses Gemini. ' : ''}Never send passwords, codes or private links.</small>
          </footer>
        </section>
      )}
    </div>
  );
}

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
  const listUrl = '/api/admin/support?' + new URLSearchParams({ status: filter, offset: String(offset) });
  const liveStatus = useLive(loading || saving ? undefined : topic, true, async () => {
    const data = await apiFetch<{ tickets: Ticket[]; more: boolean }>(listUrl, {
      tokenOverride: token,
      signal: AbortSignal.timeout(12000),
    });
    setTickets((old) => (JSON.stringify(old) === JSON.stringify(data.tickets) ? old : data.tickets));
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
        if (!Array.isArray(data.tickets)) throw new Error('Could not load tickets. Refresh the inbox.');
        setTopic(data.channel || 'local-inbox');
        setSelected((old) => (data.tickets.some((t) => t.id === old) ? old : data.tickets[0]?.id || ''));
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
        body: JSON.stringify({ status, version: current.version, message: reply ? draft.trim() : '' }),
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
              <button key={t.id} aria-pressed={t.id === current.id} onClick={() => setSelected(t.id)}>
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
                  <button className="fh-chip" key={s} disabled={saving} onClick={() => void update(s)}>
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
