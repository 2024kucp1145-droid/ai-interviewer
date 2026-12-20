import { MailPlus, ShieldCheck, RefreshCw } from 'lucide-react';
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
  const [mfa, setMfa] = useState<MfaStep>();
  const [seconds, setSeconds] = useState(0);
  const [restart, setRestart] = useState(false);
  useEffect(() => {
    if (!mfa) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((mfa.expiresAt - Date.now()) / 1000)));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [mfa]);
  const ended = !!mfa && (restart || seconds === 0);
  const [reference, setReference] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <main className="fh-admin-login grid min-h-screen place-items-center px-5 py-16">
      <MagicBentoPanel className="r1-entry-sheet w-full max-w-lg" bodyClassName="p-6 sm:p-8">
        <h1 className="font-display text-3xl">
          {mfa
            ? mfa.secret
              ? 'Set up your authenticator'
              : 'Enter authenticator code'
            : 'Verify admin access'}
        </h1>
        {mfa ? (
          <div className="my-4 grid gap-3 text-sm">
            {mfa.secret && (
              <>
                <p>
                  Scan this QR code with Google Authenticator, Microsoft Authenticator or another
                  TOTP app.
                </p>
                <img
                  className="mx-auto w-48 max-w-full"
                  src={mfa.qr}
                  alt="Authenticator setup QR code"
                />
                <details>
                  <summary>Manual setup key</summary>
                  <code className="block break-all py-2">{mfa.secret}</code>
                </details>
                <p>
                  Keep a private backup of the key in a password manager. You’ll need your
                  authenticator each time you sign in.
                </p>
              </>
            )}
            <p className="break-all">FlexHire · {mfa.email}</p>
            <p>
              Use the current six digits from your authenticator app. The email code was for the
              previous step.
            </p>
            {!ended && (
              <p className="tabular-nums">
                Sign-in time left {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}{' '}
                · App codes change every 30 seconds.
              </p>
            )}
          </div>
        ) : (
          <>
            <p className="my-4 text-sm text-[var(--muted)]">
              {owner
                ? 'Request a one-time code at your configured owner email.'
                : 'Request a one-time sign-in code from your team owner.'}{' '}
              Sign-in expires after 10 minutes.
            </p>
          </>
        )}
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
                signal: AbortSignal.timeout(20000),
              };
              if (mfa) {
                const result = await apiFetch<{ token: string }>('/api/admin/auth/mfa', {
                  ...options,
                  tokenOverride: mfa.ticket,
                  body: JSON.stringify({ code }),
                });
                onVerified(result.token);
              } else if (reference) {
                const result = await apiFetch<MfaStep>('/api/admin/auth/verify-code', {
                  ...options,
                  body: JSON.stringify({ code }),
                });
                setCode('');
                const remaining = Math.max(0, result.expiresAt - result.serverTime);
                setSeconds(Math.ceil(remaining / 1000));
                setMfa({ ...result, expiresAt: Date.now() + remaining });
              } else {
                const result = await apiFetch<{ reference: string }>(
                  '/api/admin/auth/request-code',
                  options,
                );
                setReference(result.reference);
              }
            } catch (err) {
              if (mfa) {
                setCode('');
                if (err instanceof ApiError && (err.payload.restart || err.status === 401))
                  setRestart(true);
              }
              setError(err instanceof Error ? err.message : 'Verification failed.');
            } finally {
              setBusy(false);
            }
          }}
        >
          {mfa ? (
            <label>
              Authenticator code
              <input
                className="r1-input min-h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3"
                disabled={ended || busy}
                autoComplete="off"
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))}
              />
            </label>
          ) : (
            reference && (
              <>
                <p role="status">
                  {owner
                    ? 'Check your email.'
                    : 'Share this request ID with the owner: ' + reference}
                </p>
                <label>
                  One-time code
                  <input
                    className="r1-input min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 block w-full"
                    autoComplete="one-time-code"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </label>
              </>
            )
          )}
          {mfa && !seconds ? (
            <p role="alert">Verification expired. Go back to sign in to start again.</p>
          ) : (
            error && <p role="alert">{error}</p>
          )}
          <button className="r1-btn-primary" disabled={busy || ended}>
            {busy
              ? 'Please wait…'
              : reference
                ? 'Verify code'
                : owner
                  ? 'Email my code'
                  : 'Request access'}
          </button>
          <button type="button" className="r1-btn-secondary" onClick={onCancel}>
            Back to sign in
          </button>
        </form>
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
              'Mail server accepted the invitation for ' +
                email.trim() +
                '. Delivery may still fail. Check for a bounce. The code expires in 48 hours.',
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
        <p className={muted}>
          Developers manage site content. Administrators can also view users, orders and coupons.
          Only the owner manages access.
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
          {notice} {issued && <strong className="select-all font-mono">{issued}</strong>}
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
                              ' · ',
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
