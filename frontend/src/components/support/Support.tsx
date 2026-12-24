import { PrivacyLink } from '@/components/layout/PrivacyLink';
import { useEffect, useRef, useState } from 'react';
import { LifeBuoy, MessagesSquare, RefreshCw, Send, X, Copy, ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import '../../styles/components/support.css';
import {
  type Audience,
  type Message,
  type Ticket,
  type Result,
  suggestions,
  Thread,
} from './conversations';
import { type Alerts, EmailAlerts } from './EmailAlerts';
import { useLive } from './useLive';
export { SupportInbox } from './Inbox';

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
    setTicket((old) =>
      old?.id === data.ticket.id && old.version < data.ticket.version ? data.ticket : old,
    );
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
          setNotice(
            data.notice === 'failed'
              ? 'Message saved. The team email alert could not be sent.'
              : '',
          );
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
            {chat ? <LifeBuoy size={19} /> : <MessagesSquare size={19} />}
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
                    <button
                      disabled={busy}
                      className="fh-chip"
                      key={s}
                      onClick={() => void send(s)}
                    >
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
                  Only the message below goes to our team. You’ll get a private code to return and
                  read replies.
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
                  <button
                    aria-label="Refresh ticket"
                    disabled={busy}
                    onClick={() => void send('', true)}
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
                {notice && <p role="status">{notice}</p>}
                <EmailAlerts key={receipt} receipt={receipt} initial={alerts} />
                <div className="fh-secret">
                  <p>
                    Save this code to check replies later. Anyone with it can access your ticket.
                  </p>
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
                {ticket.status === 'Resolved' && (
                  <p className="fh-hint">Reply to reopen this ticket.</p>
                )}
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
                aria-label={
                  lookup ? 'Find ticket' : mode === 'create' ? 'Send ticket' : 'Send message'
                }
                disabled={busy || !input.trim()}
              >
                <Send size={17} />
              </button>
            </form>
            <small>
              {chat ? 'AI help uses Gemini. ' : ''}Never send passwords, codes or private links.{' '}
              <PrivacyLink />
            </small>
          </footer>
        </section>
      )}
    </div>
  );
}
