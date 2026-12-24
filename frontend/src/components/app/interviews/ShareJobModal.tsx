import { PrivacyLink } from '@/components/layout/PrivacyLink';
import { ModalDialog } from '@/components/shared/ModalDialog';
import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import PillNav from '@/components/reactbits/PillNav';
import { apiFetch } from '@/lib/api';
import { candidateLink, interviewChannels } from '@/lib/interviewLinks';
import type { JobRecord } from '@/types/app';

interface DispatchCandidateItem {
  id: string;
  name: string;
  email: string;
  phone: string;
}

interface DispatchResultRow {
  candidate_name?: string;
  email?: string;
  phone?: string;
  inviteUrl?: string;
  token?: string;
  whatsappUrl?: string;
  wa_direct_link?: string;
  email_method?: string;
  mailto_url?: string;
}

interface ShareJobModalProps {
  job: JobRecord;
  onClose: () => void;
  onDispatched?: () => void;
}

export function ShareJobModal({ job, onClose, onDispatched }: ShareJobModalProps) {
  const [tab, setTab] = useState<'direct' | 'dispatch'>('direct');
  const [manualLink, setManualLink] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  // Dispatch queue state
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [queue, setQueue] = useState<DispatchCandidateItem[]>([]);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendWhatsapp, setSendWhatsapp] = useState(true);
  const [expiryMinutes, setExpiryMinutes] = useState(1440);
  const [dispatching, setDispatching] = useState(false);
  const [results, setResults] = useState<DispatchResultRow[]>([]);

  const baseDirectUrl = candidateLink(job.id);

  const copyUrl = async (url: string, label: string) => {
    setManualLink('');
    setError('');
    setToast('');
    try {
      await navigator.clipboard.writeText(url);
      setToast(`${label} copied.`);
      setTimeout(() => setToast(''), 3500);
    } catch {
      setError('Clipboard unavailable. Select and copy the link below.');
      setManualLink(url);
    }
  };

  const addToQueue = () => {
    const name = nameInput.trim();
    const email = emailInput.trim();
    const phone = phoneInput.trim();
    if (!email && !phone) {
      setError('Enter at least an email or WhatsApp phone number.');
      return;
    }
    setError('');
    setQueue((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${prev.length}`,
        name: name || (email ? email.split('@')[0] : 'Candidate'),
        email,
        phone,
      },
    ]);
    setNameInput('');
    setEmailInput('');
    setPhoneInput('');
  };

  const submitBatch = async () => {
    if (queue.length === 0) return;
    const channel =
      sendEmail && sendWhatsapp ? 'both' : sendEmail ? 'email' : sendWhatsapp ? 'whatsapp' : '';
    if (!channel) {
      setError('Select Email or WhatsApp.');
      return;
    }
    setDispatching(true);
    setError('');
    try {
      const res = await apiFetch<{
        results?: DispatchResultRow[];
        candidates?: DispatchResultRow[];
      }>(`/jobs/${encodeURIComponent(job.id)}/dispatch-batch`, {
        method: 'POST',
        body: JSON.stringify({
          candidates: queue,
          channel,
          link_timer_minutes: expiryMinutes,
          expiresInMinutes: expiryMinutes,
        }),
      });
      setResults(res.results || res.candidates || []);
      setQueue([]);
      setToast('Invitations processed. Check the delivery results below.');
      onDispatched?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send invitations. Try again.');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <ModalDialog
      onCloseRequest={onClose}
      aria-label="Share interview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-[740px] overflow-y-auto rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--accent)]">Invite candidates</p>
            <h2 className="mt-1 break-words font-display text-[28px] leading-tight text-[var(--text)]">
              {job.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 border-b border-[var(--border)] pb-3">
          <PillNav
            tabs
            layout="joined"
            size="sm"
            surface="solid"
            itemStyle="text"
            hoverEffect="none"
            indicator="pill"
            accent
            intro={false}
            collapse="auto"
            ariaLabel="Invitation method"
            activeValue={tab}
            items={[
              { value: 'direct', label: 'Share a link' },
              {
                value: 'dispatch',
                label: `Email or WhatsApp (${queue.length})`,
              },
            ]}
            onValueChange={(nextTab) => setTab(nextTab as typeof tab)}
          />
        </div>

        {toast && (
          <div
            className="mt-3 flex items-center gap-1.5 rounded-[8px] px-3 py-2 font-mono text-[12px]"
            style={{ color: 'var(--status-green-text)', backgroundColor: 'var(--status-green-bg)' }}
          >
            <Check className="h-3.5 w-3.5" /> <span role="status">{toast}</span>
          </div>
        )}
        {error && (
          <div
            className="mt-3 rounded-[8px] px-3 py-2 font-mono text-[12px]"
            style={{ color: 'var(--status-red-text)', backgroundColor: 'var(--status-red-bg)' }}
          >
            <span role="alert">{error}</span>
            {manualLink && (
              <input
                className="mt-2 w-full rounded-md bg-[var(--bg)] p-2 text-[var(--text)]"
                aria-label="Copy this link manually"
                readOnly
                value={manualLink}
                onFocus={(event) => event.target.select()}
              />
            )}
          </div>
        )}

        {tab === 'direct' ? (
          <div className="mt-5 space-y-5">
            <div>
              <label htmlFor="role-invite" className="block text-sm font-semibold">
                Public interview link
              </label>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Anyone with this link can register. To resume an interview, candidates need their
                original personal link.
              </p>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  id="role-invite"
                  value={baseDirectUrl}
                  className="min-h-10 min-w-0 flex-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[12px]"
                />
                <button
                  type="button"
                  onClick={() => copyUrl(baseDirectUrl, 'Interview link')}
                  className="r1-btn-primary h-[40px] px-4 text-[13px]"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <a
                  href={baseDirectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="r1-btn-secondary h-[40px] px-3 text-[13px] no-underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </a>
              </div>
            </div>

            <div>
              <p className="font-mono text-xs text-[var(--muted)]">
                Copy a link to track where candidates applied
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {interviewChannels.map((ch) => (
                  <button
                    key={ch.source}
                    type="button"
                    onClick={() => copyUrl(candidateLink(job.id, ch.source), ch.label)}
                    className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[13px] hover:border-[var(--border-strong)]"
                  >
                    <span>{ch.label}</span>
                    <Copy className="h-3.5 w-3.5 text-[var(--accent)]" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <p className="text-sm text-[var(--muted)] sm:col-span-12">
                Add each candidate with an email or WhatsApp number. Review your list before
                sending.
              </p>
              <input
                type="text"
                aria-label="Candidate name"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Name (optional)"
                className="h-[38px] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px] sm:col-span-3"
              />
              <input
                type="email"
                aria-label="Candidate email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="candidate@email.com"
                className="h-[38px] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px] sm:col-span-4"
              />
              <input
                type="tel"
                aria-label="WhatsApp number"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+919876543210"
                className="h-[38px] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px] sm:col-span-3"
              />
              <button
                type="button"
                onClick={addToQueue}
                className="r1-btn-secondary h-[38px] px-3 text-[12px] sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            <PrivacyLink />
            {queue.length > 0 && (
              <div className="divide-y divide-[var(--border)] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-[13px]">
                {queue.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0">
                      <strong>{c.name}</strong>{' '}
                      <span className="font-mono text-xs text-[var(--muted)]">
                        {[c.email, c.phone].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQueue((prev) => prev.filter((x) => x.id !== c.id))}
                      aria-label={`Remove ${c.name}`}
                      className="text-[var(--muted)] hover:text-[var(--status-red-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[13px]">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                  />
                  <Mail className="h-3.5 w-3.5 text-[var(--accent)]" /> Email
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={sendWhatsapp}
                    onChange={(e) => setSendWhatsapp(e.target.checked)}
                  />
                  <MessageSquare className="h-3.5 w-3.5 text-[var(--status-green-text)]" /> WhatsApp
                </label>
                <select
                  value={expiryMinutes}
                  onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                  aria-label="Invite expiry window"
                  className="h-[32px] rounded border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs"
                >
                  <option value={60}>Expires in 60 min</option>
                  <option value={1440}>Expires in 24 hrs</option>
                  <option value={4320}>Expires in 3 days</option>
                  <option value={10080}>Expires in 7 days</option>
                </select>
              </div>
              <button
                type="button"
                disabled={queue.length === 0 || dispatching}
                onClick={submitBatch}
                className="r1-btn-primary h-[36px] px-4 text-[13px] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {dispatching ? 'Sending…' : `Send invitations (${queue.length})`}
              </button>
            </div>

            {results.length > 0 && (
              <div className="space-y-2 border-t border-[var(--border)] pt-3">
                <p className="font-mono text-xs text-[var(--muted)]">Invitation results</p>
                {results.map((r, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[12px]"
                  >
                    <div>
                      <strong>{r.candidate_name || 'Candidate'}</strong>
                      <p className="font-mono text-xs text-[var(--muted)]">
                        {[r.email, r.phone].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(r.whatsappUrl || r.wa_direct_link) && (
                        <a
                          href={r.whatsappUrl || r.wa_direct_link}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded border px-2.5 py-1 font-mono text-xs no-underline"
                          style={{
                            color: 'var(--status-green-text)',
                            borderColor: 'var(--status-green-text)',
                          }}
                        >
                          WhatsApp Web
                        </a>
                      )}
                      {r.mailto_url && (
                        <a
                          href={r.mailto_url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded border border-[var(--border)] px-2.5 py-1 font-mono text-xs no-underline"
                        >
                          Open Mail
                        </a>
                      )}
                      {r.token && (
                        <button
                          type="button"
                          onClick={() =>
                            copyUrl(
                              `${window.location.origin}/interview/${encodeURIComponent(r.token || '')}`,
                              'Invite URL',
                            )
                          }
                          className="rounded border border-[var(--border)] px-2.5 py-1 font-mono text-xs"
                        >
                          Copy URL
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
