import { PrivacyLink } from '@/components/layout/PrivacyLink';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';

export type Alerts = 'off' | 'pending' | 'on';

export function EmailAlerts({ receipt, initial }: { receipt: string; initial: Alerts }) {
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
          <PrivacyLink />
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
