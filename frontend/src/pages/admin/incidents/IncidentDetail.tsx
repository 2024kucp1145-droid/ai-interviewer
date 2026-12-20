import { useState } from 'react';
import { apiFetch } from '@/lib/api';
export type Channels = { email: boolean; whatsapp: boolean };
export interface Incident {
  id: string;
  kind: string;
  org_name: string | null;
  org_id: string | null;
  opened: string;
  updated: string;
  state: string;
  title: string;
  severity: string;
  reason: string;
  solution: string;
  area: string;
  http: number | null;
  route: string;
  action: string | null;
  email: string;
  whatsapp: string;
  release_id: string | null;
  actor: string | null;
  location: {
    file: string;
    line: number;
    column: number;
    origin: string;
    summary?: string;
    context: { text: string; line: number }[];
  } | null;
}
export function IncidentDetail({
  item,
  token,
  channels,
  onChange,
}: {
  item: Incident;
  token: string;
  channels: Channels;
  onChange: () => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const loc = item.location;
  const canRetry = (['email', 'whatsapp'] as const).some(
    (c) => channels[c] && ['failed', 'unconfigured', 'pending'].includes(item[c]),
  );
  async function update(state: string) {
    setBusy(true);
    setError('');
    const retry = state === 'notify';
    try {
      await apiFetch('/api/admin/incidents/' + item.id + (retry ? '/notify' : ''), {
        method: retry ? 'POST' : 'PATCH',
        tokenOverride: token,
        body: retry ? undefined : JSON.stringify({ state, note }),
      });
      await onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update incident.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ic-detail">
      <div className="ic-why">
        <div>
          <h3>Likely cause</h3>
          <p>{item.reason}</p>
        </div>
        <div>
          <h3>Recommended action</h3>
          <p>{item.solution}</p>
        </div>
      </div>
      {loc ? (
        <figure>
          <figcaption>
            <b>
              {loc.file}:{loc.line}:{loc.column}
            </b>
            <span>{[loc.summary, loc.origin].filter(Boolean).join(' · ')}</span>
          </figcaption>
          {loc.context.length ? (
            <pre>
              {loc.context.map((l) => (
                <span key={l.line} data-error={l.line === loc.line}>
                  <i>
                    {l.line === loc.line ? '› ' : ''}
                    {l.line}
                  </i>
                  {l.text}
                </span>
              ))}
            </pre>
          ) : (
            <p>Source text was unavailable for this build.</p>
          )}
        </figure>
      ) : (
        <p>Source location unavailable. Use the incident ID to check deployment logs.</p>
      )}
      <p className="ic-meta">
        ID {item.id} · Build {item.release_id || 'local / unknown'} · Org{' '}
        {item.org_id || 'unidentified'}
      </p>
      <p>
        {' '}
        Email · {item.email} &nbsp; WhatsApp · {item.whatsapp}{' '}
        {canRetry && (
          <button disabled={busy} onClick={() => void update('notify')}>
            Retry unsent alerts
          </button>
        )}
      </p>
      {item.action && (
        <div className="ic-action">
          <b>
            {item.state === 'auto'
              ? 'Automatic recovery'
              : item.state === 'resolved'
                ? 'Resolution'
                : 'Investigation'}
          </b>
          <p>{item.action}</p>
          <small>
            {new Date(item.updated).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST{' '}
            {item.actor ? ' · ' + item.actor : ''}
          </small>
        </div>
      )}
      {['open', 'investigating'].includes(item.state) && (
        <div>
          <label>
            Investigation or resolution note
            <textarea
              value={note}
              rows={2}
              maxLength={500}
              placeholder="What did you check or fix? Leave out credentials and personal information."
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="ic-buttons">
            <button disabled={busy} onClick={() => void update('investigating')}>
              {item.state === 'open' ? 'Start investigation' : 'Save note'}
            </button>
            <button disabled={busy || !note.trim()} onClick={() => void update('resolved')}>
              Mark resolved
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="ic-error">
          {error}
        </p>
      )}
    </div>
  );
}
