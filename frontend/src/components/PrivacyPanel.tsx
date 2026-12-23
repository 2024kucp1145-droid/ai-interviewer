import { useEffect, useState } from 'react';
import { CookieSettings, PrivacyLink, TermsLink } from '@/components/layout/PrivacyLink';
import { deviceRequest, preferenceKey, type DeviceInfo } from '@/lib/devices';
import { apiFetch } from '@/lib/api';

export function PrivacyPanel({
  token,
  email,
  candidate = false,
  profile,
  onExit,
}: {
  token: string;
  email: string;
  candidate?: boolean;
  profile: unknown;
  onExit: () => void;
}) {
  const [info, setInfo] = useState<DeviceInfo>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [open, setOpen] = useState(false);
  const trust = candidate ? 'fh.candidateTrust' : 'fh.trust';
  const [remember, setRemember] = useState(localStorage.getItem(trust) === 'yes');
  useEffect(() => {
    if (!open) return;
    let current = true;
    deviceRequest(token)
      .then((data) => {
        if (current) {
          setInfo(data);
          setRemember(!!data.sessions.find((s) => s.id === data.current)?.persistent);
        }
      })
      .catch(() => {
        if (current) setMessage('Could not load devices. Reopen this panel to retry.');
      });
    return () => {
      current = false;
    };
  }, [token, open]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Try again later.');
    } finally {
      setBusy(false);
    }
  }
  async function trustDevice(value: boolean) {
    setRemember(value);
    try {
      const { expires } = await deviceRequest<{ expires: number }>(
        token,
        'PUT',
        { remember: value },
        '/trust',
      );
      localStorage.setItem(trust, value ? 'yes' : 'no');
      setInfo(
        (prev) =>
          prev && {
            ...prev,
            sessions: prev.sessions.map((s) =>
              s.id === prev.current ? { ...s, persistent: Number(value), expires } : s,
            ),
          },
      );
      setMessage('Device preference saved.');
    } catch (err) {
      setRemember(remember);
      throw err;
    }
  }
  async function save(preferences: DeviceInfo['preferences']) {
    if (info) setInfo({ ...info, preferences });
    try {
      await deviceRequest(token, 'PUT', preferences);
    } catch (error) {
      setInfo(info);
      throw error;
    }
    localStorage.setItem(preferenceKey(token), preferences.suggestions ? 'yes' : 'no');
    if (!preferences.suggestions) {
      localStorage.removeItem('fh.last.' + token);
      sessionStorage.removeItem('fh.draft.' + token);
    }
    setMessage('Preferences saved.');
  }
  function download() {
    if (!info) return;
    const { sessions, preferences } = info;
    const file = new Blob(
      [
        JSON.stringify(
          {
            profile,
            devices: sessions.map(({ device, created, expires }) => ({ device, created, expires })),
            preferences,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const link = document.createElement('a');
    link.download = 'flexhire-profile.json';
    link.href = URL.createObjectURL(file);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <details
      className="r1-card my-5 min-w-0 p-5 text-sm"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer text-base font-semibold">Privacy &amp; security</summary>
      <div className="mt-4 grid gap-5">
        <div className="flex flex-wrap gap-4">
          <PrivacyLink />
          <TermsLink />
          <CookieSettings />
        </div>
        <p className="text-[var(--muted)]">
          Manage optional cookies in Cookie settings. Sign-in cookies are required while you use
          your account.
        </p>
        {info && (
          <fieldset disabled={busy} className="grid min-w-0 gap-4">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={remember}
                onChange={(e) => {
                  void run(() => trustDevice(e.target.checked));
                }}
              />
              Remember this device for {candidate ? 7 : 30} days from sign-in
            </label>
            {!candidate && (
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={!!info.preferences.suggestions}
                  onChange={(e) =>
                    void run(() => save({ ...info.preferences, suggestions: e.target.checked }))
                  }
                />
                Suggest my last workspace page and restore unfinished interview setup in this tab
              </label>
            )}
            <div>
              <h3 className="font-semibold">Signed-in devices</h3>
              {info.sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] py-3"
                >
                  <div>
                    {s.device}
                    {s.id === info.current ? ' · This device' : ''}
                    <p className="text-xs text-[var(--muted)]">
                      Signed in {new Date(s.created).toLocaleString()} · Expires by{' '}
                      {new Date(s.expires).toLocaleString()}
                    </p>
                  </div>
                  {s.id !== info.current && (
                    <button
                      type="button"
                      className="underline"
                      onClick={() =>
                        void run(async () => {
                          await deviceRequest(token, 'DELETE', undefined, '/' + s.id);
                          setInfo(await deviceRequest(token));
                        })
                      }
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="r1-btn-secondary"
                onClick={() =>
                  void run(async () => {
                    await deviceRequest(token, 'DELETE', undefined, '?all=1');
                    onExit();
                  })
                }
              >
                Sign out everywhere
              </button>
              <button type="button" className="r1-btn-secondary" onClick={download}>
                Download my {candidate ? 'profile and reports' : 'profile and preferences'}
              </button>
              <button
                type="button"
                className="underline"
                onClick={() =>
                  void run(async () => {
                    await save({});
                    if (remember) await trustDevice(false);
                    setRemember(false);
                    for (const key of [
                      trust,
                      ...(candidate
                        ? []
                        : [
                            'fh.rememberEmail',
                            'fh.email',
                            'flexhire_theme_pref',
                            'flexhire_language',
                            'roundone_theme',
                            'ai_interviewer_theme',
                            'r1_workspace_sidebar_open',
                          ]),
                    ])
                      localStorage.removeItem(key);
                    setMessage('Saved preferences cleared. Your current session stays open.');
                  })
                }
              >
                Clear saved preferences
              </button>
            </div>
            <div className="border-t border-[var(--border)] pt-4">
              <h3 className="font-semibold">Account and data deletion</h3>
              <p className="my-2 text-[var(--muted)]">
                Support will verify your identity and review which records can be deleted. Hiring
                teams may need to retain shared interview records. See the Privacy Policy for
                retention details.
              </p>
              {receipt ? (
                <p role="status" className="break-all">
                  Request received. Save this ticket code privately to follow up in support:{' '}
                  {receipt}
                </p>
              ) : confirm ? (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="r1-btn-secondary"
                    onClick={() =>
                      void run(async () => {
                        const result = await apiFetch<{ receipt: string }>('/api/support/tickets', {
                          method: 'POST',
                          skipAuth: true,
                          body: JSON.stringify({
                            audience: candidate ? 'Candidate' : 'Recruiter',
                            message:
                              'Account deletion request for ' +
                              email +
                              '. Please verify ownership before deleting personal data.',
                          }),
                        });
                        setReceipt(result.receipt);
                      })
                    }
                  >
                    Send deletion request
                  </button>
                  <button type="button" className="underline" onClick={() => setConfirm(false)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" className="underline" onClick={() => setConfirm(true)}>
                  Request account deletion
                </button>
              )}
            </div>
          </fieldset>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </details>
  );
}
