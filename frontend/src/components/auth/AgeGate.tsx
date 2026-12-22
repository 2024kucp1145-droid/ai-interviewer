import { useEffect, useState, useRef, type ReactNode } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { PaperTurn } from '@/components/shared/PaperTurn';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

type State =
  | 'required'
  | 'allowed'
  | 'pending'
  | 'minor'
  | 'unconfigured'
  | 'declined'
  | 'failed'
  | 'starting'
  | 'verifying';
type Response = { state: State; reference?: string };
type Props = {
  kind: 'workspace' | 'candidate' | 'registration';
  invitation?: string;
  jobId?: string;
  onAllowed: (email: string, nonce: string) => void;
  onExit?: () => void;
};
const field =
  'mt-2 w-full rounded-xl border border-[#8ab8ee] bg-white px-4 py-3 text-base text-[#132f57] focus:outline-2 focus:outline-blue-600';
const button =
  'w-full rounded-xl bg-[#1455c5] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1042a0] disabled:opacity-60';

export function WorkspaceAgeGate({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(false);
  const { signOut } = useAuth();
  if (ok) return children;
  return (
    <div className="flex min-h-screen items-center bg-[#f2f8ff] p-4">
      <AgeGate kind="workspace" onAllowed={() => setOk(true)} onExit={() => void signOut()} />
    </div>
  );
}

function applicationNonce(key: string) {
  try {
    const previous = sessionStorage.getItem(key);
    if (previous) return previous;
    const value = crypto.randomUUID();
    sessionStorage.setItem(key, value);
    return value;
  } catch {
    return crypto.randomUUID();
  }
}

export function AgeGate({ kind, jobId, invitation, onAllowed, onExit }: Props) {
  const registration = kind === 'registration';
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [result, setResult] = useState<Response | null>(
    registration ? { state: 'required' } : null,
  );
  const [busy, setBusy] = useState(!registration);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [nonce] = useState(() =>
    registration ? applicationNonce('fh-registration-' + jobId) : '',
  );
  const onSuccess = useRef(onAllowed);
  onSuccess.current = onAllowed;
  const state = result?.state;
  const waiting = state === 'pending' || state === 'verifying' || state === 'starting';
  const requestForm = state === 'failed' || state === 'minor' || (editing && state === 'pending');
  const url = '/api/privacy/' + kind;

  useEffect(() => {
    if (registration) return;
    const abort = new AbortController();
    apiFetch<Response>(url, {
      method: 'POST',
      signal: abort.signal,
      skipAuth: kind !== 'workspace',
      body: JSON.stringify({ action: 'status', invitation }),
    })
      .then((data) => {
        if (abort.signal.aborted) return;
        if (data.state === 'allowed') onSuccess.current('', '');
        else setResult(data);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError('Could not load your age check. Please retry.');
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [invitation, kind, registration, url]);

  async function submit(action: 'declare' | 'check' | 'request') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch<Response>(url, {
        method: 'POST',
        skipAuth: kind !== 'workspace',
        body: JSON.stringify({
          invitation,
          jobId,
          nonce,
          email: email.trim().toLowerCase(),
          action,
          age: action === 'declare' ? Number(age) : undefined,
          parentEmail: action === 'request' ? parentEmail.trim() : undefined,
        }),
      });
      if (data.state === 'allowed') {
        onAllowed(email.trim().toLowerCase(), nonce);
        return;
      }
      setResult(data);
      setEditing(false);
      setAge('');
      setParentEmail('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to connect. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="relative mx-auto w-full max-w-md rounded-3xl border border-[#b4d3fa] bg-white p-6 text-[#132f57] shadow-sm sm:p-8"
      aria-labelledby="age-title"
      aria-busy={busy}
    >
      <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-[#1455c5]">
        <ShieldCheck size={21} aria-hidden />
        FlexHire · {kind === 'workspace' ? 'Recruiter workspace' : 'Candidate interview'}
      </div>
      <h1 id="age-title" className="mb-3 text-2xl font-semibold tracking-tight">
        {!state
          ? 'Checking your access'
          : state === 'required'
            ? 'How old are you?'
            : waiting && !editing
              ? 'Waiting for approval'
              : 'Parent or guardian consent'}
      </h1>
      <div className="space-y-4 text-sm leading-6 text-[#455d7c]">
        {state === 'required' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit('declare');
            }}
          >
            <p>
              If you’re under 18, a parent or legal guardian must approve before you continue. We
              save your eligibility, not your exact age.
            </p>
            {registration && (
              <label className="block font-medium">
                Your application email
                <input
                  className={field}
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )}
            <label className="block font-medium">
              Age in completed years
              <input
                className={field}
                type="number"
                inputMode="numeric"
                min={1}
                max={120}
                step={1}
                required
                placeholder="Enter your age"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </label>
            <button className={button} disabled={busy}>
              Confirm age
            </button>
          </form>
        )}
        {requestForm && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit('request');
            }}
          >
            {state === 'failed' && (
              <p>Verification did not pass. Request a new check with your parent or guardian.</p>
            )}
            <p>
              We’ll send your parent a private link. They must confirm their relationship, approve
              this request and verify their adult identity through Didit using an ID and selfie.
            </p>
            <label className="block font-medium">
              Parent or guardian email
              <input
                className={field}
                type="email"
                required
                autoComplete="off"
                maxLength={254}
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
              />
            </label>
            <button disabled={busy} className={button}>
              Send approval request
            </button>
            {editing && (
              <button type="button" onClick={() => setEditing(false)}>
                Back to status
              </button>
            )}
          </form>
        )}
        {waiting && !requestForm && (
          <>
            <p>
              Ask your parent to open the email and complete verification. The link expires in 24
              hours. Keep this tab open and check again when they’re done.
            </p>
            {result?.reference && (
              <p>
                Share this reference with your parent{' '}
                <strong className="font-mono">{result.reference}</strong>
              </p>
            )}
            <button disabled={busy} className={button} onClick={() => void submit('check')}>
              Check approval
            </button>
            {state === 'pending' && (
              <button disabled={busy} className="underline" onClick={() => setEditing(true)}>
                Resend or correct the email
              </button>
            )}
          </>
        )}
        {state === 'declined' && (
          <p>
            Permission was declined. Access is paused. Please contact support if this was a mistake.
          </p>
        )}
        {state === 'unconfigured' && (
          <p>
            Parent identity verification is temporarily unavailable. Access stays paused until
            verification is available. Please contact the hiring team or FlexHire support.
          </p>
        )}
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {busy && (
          <p role="status" className="flex items-center gap-2">
            <Loader2 className="animate-spin" size={16} />
            Please wait…
          </p>
        )}
        {(!state || state === 'unconfigured') && !busy && (
          <button className={button} onClick={() => void submit('check')}>
            Try again
          </button>
        )}
        <div className="flex justify-between text-xs text-[#1455c5]">
          <a href="/privacy" target="_blank" rel="noreferrer" className="underline">
            Privacy policy
          </a>
          {onExit && <button onClick={onExit}>Sign out</button>}
        </div>
      </div>
      {state === 'required' && <PaperTurn />}
    </section>
  );
}
