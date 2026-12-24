import { registerDevice } from '@/lib/devices';
import { PrivacyLink, PrivacyFooter } from '@/components/layout/PrivacyLink';
import { AdminProgress } from './AdminProgress';
import { Copy, MailPlus, ShieldCheck, RefreshCw } from 'lucide-react';
import { useState, useEffect } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';

type MfaStep = {
  ticket: string;
  secret?: string;
  qr?: string;
  email: string;
  expiresAt: number;
  serverTime: number;
};

function CopyReference({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState('');
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <code className="select-all font-mono text-sm font-semibold [overflow-wrap:anywhere]">
        {value}
      </code>
      <button
        type="button"
        className="fh-admin-link inline-flex items-center gap-1"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setStatus('Copied');
          } catch {
            setStatus('Select the text to copy it.');
          }
        }}
      >
        <Copy size={14} aria-hidden="true" />
        Copy {label}
      </button>
      <span role="status" className="text-xs">
        {status}
      </span>
    </div>
  );
}

export function AdminCode({
  token,
  owner,
  onCancel,
  onVerified,
}: {
  token: string;
  owner: boolean;
  onCancel: () => void;
  onVerified: (token: string) => void;
}) {
  const [mfa, setMfa] = useState<MfaStep & { validFor: number }>();
  const [seconds, setSeconds] = useState(0);
  const [refreshIn, setRefreshIn] = useState(0);
  const [restart, setRestart] = useState(false);
  useEffect(() => {
    if (!mfa) return;
    const tick = () => {
      const remaining = Math.max(0, mfa.expiresAt - Date.now());
      setSeconds(Math.ceil(remaining / 1000));
      const serverNow = mfa.serverTime + (mfa.validFor - remaining);
      setRefreshIn(Math.ceil((30000 - (serverNow % 30000)) / 1000));
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [mfa]);
  const ended = restart || (!!mfa && seconds === 0);
  const [reference, setReference] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <main className="fh-admin-login grid min-h-screen place-items-center px-5 py-16">
      <MagicBentoPanel
        className="r1-entry-sheet min-w-0 w-full max-w-lg"
        bodyClassName="p-6 sm:p-8"
      >
        <AdminProgress step={mfa ? 3 : 2} />
        <h1 className="font-display text-3xl" aria-live="polite">
          {ended
            ? 'Start a new sign-in'
            : mfa
              ? mfa.secret
                ? 'Set up your authenticator'
                : 'Enter authenticator code'
              : reference
                ? owner
                  ? 'Check your inbox'
                  : 'Get your access code'
                : 'Verify admin access'}
        </h1>
        <div className="my-4 grid min-w-0 gap-3 text-sm text-[var(--muted)]">
          {ended ? (
            <p role="alert">
              {restart
                ? error
                : 'Your verification time ran out. Sign in again to get a fresh code.'}
            </p>
          ) : mfa ? (
            <>
              <p className="font-medium text-[var(--text)] [overflow-wrap:anywhere]">
                FlexHire · {mfa.email}
              </p>
              {mfa.secret ? (
                <>
                  <p>
                    In your authenticator app, add an account and scan this QR code. Save a private
                    backup before continuing.
                  </p>
                  <img
                    className="mx-auto w-44 max-w-full rounded-xl"
                    src={mfa.qr}
                    alt="Authenticator setup QR code"
                  />
                  <details>
                    <summary className="cursor-pointer py-2 font-medium text-[var(--accent)]">
                      On this phone? Use a setup key
                    </summary>
                    <p>Choose manual entry and a time-based code. Keep this key private.</p>
                    <code className="block select-all break-all py-2 text-[var(--text)]">
                      {mfa.secret}
                    </code>
                  </details>
                </>
              ) : (
                <p>
                  Use the six digits from the FlexHire entry for this email in your authenticator
                  app. If a code fails, check automatic date and time on your phone and wait for the
                  next code.
                </p>
              )}
              <p>Signing in will sign out other devices using this admin account.</p>
              <p className="tabular-nums text-xs">
                Next code in about {refreshIn}s · Time left to sign in · {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, '0')}
              </p>
            </>
          ) : !reference ? (
            <p>
              {owner
                ? 'We’ll send a one-time access code to your owner email.'
                : 'Request a code from the FlexHire owner. You’ll get a request ID to share with them.'}{' '}
              You have 10 minutes from sign-in.
            </p>
          ) : owner ? (
            <p role="status">
              Copy the 20-character code from the email titled “FlexHire owner sign-in code” to open
              the admin console.
            </p>
          ) : (
            <div className="min-w-0 rounded-xl bg-[var(--surface-subtle)] p-4">
              <p>
                Share this request ID privately with the FlexHire owner. They can approve it under
                Team → Sign-in requests.
              </p>
              <CopyReference value={reference} label="request ID" />
            </div>
          )}
        </div>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || ended) return;
            setBusy(true);
            setError('');
            try {
              const options = {
                method: 'POST',
                tokenOverride: token,
                signal: AbortSignal.timeout(60000),
              };
              if (mfa) {
                const result = await apiFetch<{ token: string }>('/api/admin/auth/mfa', {
                  ...options,
                  tokenOverride: mfa.ticket,
                  body: JSON.stringify({ code }),
                });
                onVerified(await registerDevice('admin', result.token));
              } else if (reference) {
                const result = await apiFetch<MfaStep & { token?: string }>(
                  '/api/admin/auth/verify-code',
                  {
                    ...options,
                    body: JSON.stringify({ code }),
                  },
                );
                if (result.token) {
                  onVerified(await registerDevice('admin', result.token));
                  return;
                }
                setCode('');
                const remaining = Math.max(0, result.expiresAt - result.serverTime);
                setSeconds(Math.ceil(remaining / 1000));
                setMfa({ ...result, validFor: remaining, expiresAt: Date.now() + remaining });
              } else {
                const result = await apiFetch<{ reference: string }>(
                  '/api/admin/auth/request-code',
                  { ...options, body: JSON.stringify({}) },
                );
                setReference(result.reference);
              }
            } catch (err) {
              if (mfa) setCode('');
              if (
                err instanceof ApiError &&
                (err.payload.restart || err.status === 401 || err.status === 409)
              )
                setRestart(true);
              setError(err instanceof Error ? err.message : 'Verification failed.');
            } finally {
              setBusy(false);
            }
          }}
        >
          {!ended && (
            <>
              {reference && (
                <label className="grid min-w-0 gap-2 font-medium">
                  {mfa
                    ? 'Authenticator code'
                    : owner
                      ? 'Email access code'
                      : 'Access code from owner'}
                  <input
                    key={mfa ? 'app' : 'access'}
                    className={
                      'r1-input min-h-12 w-full min-w-0 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 ' +
                      (mfa ? 'text-center tracking-[0.4em]' : '')
                    }
                    autoFocus={!mfa?.secret}
                    disabled={busy}
                    autoComplete={mfa ? 'off' : 'one-time-code'}
                    inputMode={mfa ? 'numeric' : 'text'}
                    pattern={mfa ? '[0-9]{6}' : '[A-F0-9]{20}'}
                    title={
                      mfa
                        ? 'Enter the six digits from your authenticator app.'
                        : 'Paste all 20 characters of your access code.'
                    }
                    placeholder={mfa ? '000000' : 'Paste the 20-character code'}
                    spellCheck={false}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\s/g, '').toUpperCase())}
                  />
                </label>
              )}
              {error && (
                <p role="alert" className="text-sm text-[var(--status-red-text)]">
                  {error}
                </p>
              )}
              <button className="r1-btn-primary" disabled={busy}>
                {busy
                  ? 'Please wait…'
                  : mfa
                    ? 'Verify and open dashboard'
                    : reference
                      ? 'Verify access code'
                      : owner
                        ? 'Email my code'
                        : 'Request access'}
              </button>
            </>
          )}
          {mfa && !mfa.secret && (
            <details className="rounded-xl border border-[var(--border)] px-3.5 text-sm">
              <summary className="cursor-pointer py-3 font-medium text-[var(--accent)]">
                Can’t find your authenticator?
              </summary>
              <div className="space-y-2 pb-4 text-[var(--muted)]">
                <p>
                  Check your old phone or restore your authenticator backup. Look for FlexHire under
                  the email you used to sign in.
                </p>
                <p>
                  {owner
                    ? 'If the entry is lost, ask your database operator to verify your identity and reset your FlexHire authenticator enrollment.'
                    : 'If the entry is lost, contact your FlexHire owner for help with a verified reset.'}{' '}
                  An email code or password reset won’t replace this step.
                </p>
              </div>
            </details>
          )}
          <button
            type="button"
            className={ended ? 'r1-btn-primary' : 'fh-admin-link'}
            onClick={onCancel}
            disabled={busy}
          >
            Back to sign in
          </button>
        </form>
        <PrivacyFooter />
      </MagicBentoPanel>
    </main>
  );
}

type Role = 'developer' | 'administrator';
interface Member {
  id: string;
  email: string;
  full_name: string;
  permission: Role | 'owner' | 'revoked' | null;
  approval_status: string;
  is_verified: number;
}
interface RequestRow {
  id: string;
  email: string;
  permission: Role | null;
  assigned: Role | null;
  active: boolean;
  expires: number;
}
interface Team {
  events: {
    id: string;
    action: string;
    actor_email: string;
    target: string;
    created_at: string;
    details: { permission?: string; previous?: string };
  }[];
  admins: Member[];
  invites: Pick<Member, 'id' | 'email' | 'permission'>[];
  requests: RequestRow[];
}

const labels = {
  developer: 'Developer',
  administrator: 'Administrator',
  owner: 'Owner',
  revoked: 'Revoked',
};
const row = 'flex flex-wrap items-center gap-3 border-t border-[var(--border)] py-4';
const muted = 'text-sm text-[var(--muted)]';
function RoleSelect({
  label,
  value,
  change,
}: {
  label: string;
  value: Role;
  change: (role: Role) => void;
}) {
  return (
    <select
      aria-label={label}
      className="r1-input min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 min-w-0 max-w-full"
      value={value}
      onChange={(e) => change(e.target.value === 'administrator' ? 'administrator' : 'developer')}
    >
      <option value="developer">Developer</option>
      <option value="administrator">Administrator</option>
    </select>
  );
}

export function AdminTeam({ token, revision }: { token: string; revision: number }) {
  const [team, setTeam] = useState<Team>();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('developer');
  const [editing, setEditing] = useState<{ id: string; role: Role }>();
  const [issued, setIssued] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const options = {
      tokenOverride: token,
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    };
    setError('');
    Promise.all([
      apiFetch<Pick<Team, 'admins' | 'invites'>>('/api/admin/team', options),
      apiFetch<Pick<Team, 'events'>>('/api/admin/security-events', options),
      apiFetch<Pick<Team, 'requests'>>('/api/admin/access', options),
    ])
      .then(([roster, history, access]) => {
        if (!controller.signal.aborted) setTeam({ ...roster, ...history, ...access });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not refresh the team. Try again.');
      });
    return () => controller.abort();
  }, [token, revision, version]);

  async function update(path: string, method: string, body: object, message: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    setIssued('');
    try {
      const result = await apiFetch<{ code?: string }>('/api/admin/' + path, {
        tokenOverride: token,
        method,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25000),
      });
      setIssued(result.code || '');
      setNotice(message);
      setEditing(undefined);
      if (path === 'invites') setEmail('');
      refresh((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update access.');
    } finally {
      setBusy(false);
    }
  }

  function change(member: Member, permission: Role | 'revoked') {
    const action =
      permission === 'revoked'
        ? 'Revoke access for ' + member.email
        : 'Set ' + member.email + ' to ' + labels[permission];
    if (!window.confirm(action + '? This ends all current sessions and invalidates pending codes.'))
      return;
    void update(
      'team/' + encodeURIComponent(member.id),
      'PATCH',
      { permission },
      member.email + ' · ' + labels[permission],
    );
  }

  return (
    <div className="grid min-w-0 gap-5">
      <MagicBentoPanel bodyClassName="grid gap-4 p-5">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <MailPlus size={20} />
          Invite a teammate
        </h2>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              !window.confirm(
                'Invite ' +
                  email.trim() +
                  ' as ' +
                  labels[role] +
                  '? Check the address before sending.',
              )
            )
              return;
            void update(
              'invites',
              'POST',
              { email: email.trim(), permission: role, delivery: 'email' },
              'Invitation sent to ' +
                email.trim() +
                '. They have 48 hours to choose “Join with a code” on the admin sign-in page.',
            );
          }}
        >
          <label className="grid min-w-0 flex-[2_1_16rem] gap-2 text-sm">
            Teammate email
            <input
              type="email"
              required
              className="r1-input min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 w-full min-w-0"
              placeholder="name@company.com"
              disabled={busy}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="grid min-w-0 flex-[1_1_12rem] gap-2 text-sm">
            Role
            <RoleSelect label="Invitation role" value={role} change={setRole} />
          </label>
          <button disabled={busy} className="r1-btn-primary">
            Send invitation
          </button>
        </form>
        <PrivacyLink />
        <p className={muted}>
          Developers manage site content. Administrators can also reply to support tickets and view
          accounts, orders and coupons. Only the owner manages access.
        </p>
      </MagicBentoPanel>
      {error && (
        <div role="alert" className="break-words text-[var(--status-red-text)]">
          {error}{' '}
          <button className="underline" onClick={() => refresh((n) => n + 1)}>
            Refresh team
          </button>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="[overflow-wrap:anywhere] rounded-xl border border-[var(--border)] p-4"
        >
          {notice} {issued && <CopyReference key={issued} value={issued} label="access code" />}
          <button
            className="ml-3 underline"
            onClick={() => {
              setNotice('');
              setIssued('');
            }}
          >
            Dismiss
          </button>
        </div>
      )}
      {!team && !error && <p role="status">Loading team…</p>}
      {team && (
        <>
          <MagicBentoPanel bodyClassName="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <ShieldCheck size={19} />
                Sign-in requests
              </h2>
              <button
                className="r1-btn-secondary"
                disabled={busy}
                onClick={() => refresh((n) => n + 1)}
              >
                <RefreshCw size={15} />
                Refresh requests
              </button>
            </div>
            {!team.requests.length && (
              <p className={muted}>No pending requests or active team sessions.</p>
            )}
            {team.requests.some((request) => !request.permission) && (
              <p className={muted}>
                Match the request ID with your teammate before sharing an access code.
              </p>
            )}
            {team.requests.map((r) => (
              <div key={r.id} className={row}>
                <div className="mr-auto min-w-0 [overflow-wrap:anywhere]">
                  {r.email} ·{' '}
                  <span className="font-mono whitespace-nowrap">{r.id.slice(0, 8)}</span>
                  <p className={muted}>
                    {r.permission ? labels[r.permission] : 'Awaiting approval'} ·{' '}
                    {r.active ? 'Active until' : 'Expires'}{' '}
                    {new Date(Number(r.expires)).toLocaleTimeString()}
                  </p>
                </div>
                {!r.permission &&
                  (r.assigned ? [r.assigned] : (['developer', 'administrator'] as const)).map(
                    (permission) => (
                      <button
                        key={permission}
                        className="r1-btn-primary"
                        disabled={busy}
                        onClick={() =>
                          update(
                            'access/' + r.id,
                            'POST',
                            { permission },
                            'Share this one-time ' +
                              labels[permission] +
                              ' code privately with ' +
                              r.email +
                              '.',
                          )
                        }
                      >
                        Issue {permission} code
                      </button>
                    ),
                  )}
                <button
                  className="r1-btn-secondary"
                  disabled={busy}
                  onClick={() =>
                    update('access/' + r.id, 'DELETE', {}, 'Session or request ended.')
                  }
                >
                  {r.active ? 'End session' : r.permission ? 'Cancel code' : 'Deny'}
                </button>
              </div>
            ))}
          </MagicBentoPanel>
          <MagicBentoPanel bodyClassName="p-5">
            <h2 className="mb-3 text-xl font-semibold">Team members ({team.admins.length})</h2>
            {team.admins.map((m) => {
              const owner = m.permission === 'owner';
              const revoked = m.permission === 'revoked';
              const blocked = !owner && (!m.is_verified || m.approval_status !== 'approved');
              return (
                <div key={m.id} className={row}>
                  <div className="mr-auto min-w-0 break-all">
                    <strong>{m.full_name || m.email}</strong>
                    {m.full_name && <p className={muted}>{m.email}</p>}
                  </div>
                  {editing?.id === m.id ? (
                    <>
                      <RoleSelect
                        label={'Role for ' + m.email}
                        value={editing.role}
                        change={(value) => setEditing({ id: m.id, role: value })}
                      />
                      <button
                        className="r1-btn-primary"
                        disabled={busy || editing.role === m.permission}
                        onClick={() => change(m, editing.role)}
                      >
                        Save role
                      </button>
                      <button className="r1-btn-secondary" onClick={() => setEditing(undefined)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-sm font-medium">
                        {m.permission ? labels[m.permission] : 'Per-session approval'}
                        {blocked && ' · Inactive'}
                      </span>
                      {!owner && !blocked && (
                        <button
                          className="r1-btn-secondary"
                          disabled={busy}
                          onClick={() =>
                            setEditing({
                              id: m.id,
                              role:
                                m.permission === 'administrator' ? 'administrator' : 'developer',
                            })
                          }
                        >
                          {revoked
                            ? 'Restore access'
                            : m.permission
                              ? 'Change role'
                              : 'Assign role'}
                        </button>
                      )}
                      {!owner && !revoked && (
                        <button
                          className="r1-btn-secondary text-[var(--status-red-text)]"
                          disabled={busy}
                          onClick={() => change(m, 'revoked')}
                        >
                          Revoke access
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </MagicBentoPanel>
          {team.invites.length > 0 && (
            <MagicBentoPanel bodyClassName="p-5">
              <h2 className="mb-3 text-lg font-semibold">
                Pending invitations ({team.invites.length})
              </h2>
              {team.invites.map((i) => (
                <div key={i.id} className={row}>
                  <span className="mr-auto break-all">{i.email}</span>
                  <span className={muted}>
                    {i.permission ? labels[i.permission] : 'Per-session approval'}
                  </span>
                  {(i.permission === 'administrator' || i.permission === 'developer') && (
                    <button
                      className="r1-btn-secondary"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            'Send a new invitation to ' +
                              i.email +
                              '? This invalidates the previous code.',
                          )
                        )
                          void update(
                            'invites',
                            'POST',
                            { email: i.email, permission: i.permission, delivery: 'email' },
                            'Mail server accepted a new invitation for ' +
                              i.email +
                              '. Only the newest code works.',
                          );
                      }}
                    >
                      Resend
                    </button>
                  )}
                  <button
                    className="r1-btn-secondary"
                    disabled={busy}
                    onClick={() => update('invites/' + i.id, 'DELETE', {}, 'Invitation canceled.')}
                  >
                    Cancel invitation
                  </button>
                </div>
              ))}
            </MagicBentoPanel>
          )}
          <MagicBentoPanel bodyClassName="p-5">
            <h2 className="text-lg font-semibold">Security history</h2>
            <p className={muted}>Latest 100 events · Times shown in your time zone</p>
            {!team.events.length && <p>No security events yet.</p>}
            {team.events.map((event) => (
              <div key={event.id} className={row}>
                <div className="mr-auto min-w-0 break-all">
                  <strong className="capitalize">
                    {event.action.toLowerCase().replaceAll('_', ' ')}
                  </strong>
                  {event.details.permission && (
                    <span>
                      {' '}
                      · {event.details.previous && event.details.previous + ' → '}
                      {event.details.permission}
                    </span>
                  )}
                  <p className={muted}>
                    {event.actor_email} → {event.target}
                  </p>
                </div>
                <time className={muted}>{new Date(event.created_at).toLocaleString()}</time>
              </div>
            ))}
          </MagicBentoPanel>
        </>
      )}
    </div>
  );
}
