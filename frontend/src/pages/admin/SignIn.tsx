import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Loader2, Mail, Moon, Sun, ShieldCheck } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import { AUTH_MODE_LABELS } from './session';
import type { AuthMode } from './types';
import { GoogleMark, GitHubMark } from '@/components/auth/ProviderMarks';
import type { AdminConsoleModel } from './useAdminConsole';
export function SignIn({ model }: { model: AdminConsoleModel }) {
  const {
    toggleTheme,
    isDark,

    authMode,
    setAuthMode,
    setAuthStep,
    setAuthError,
    setAuthHint,
    setProviderError,
    setProviderNotice,
    authHint,
    authError,
    providerNotice,
    providerError,
    supabaseRuntime,
    googleEnabled,
    githubEnabled,
    handleProviderOAuth,
    providerBusy,
    handleProviderPasswordLogin,
    providerEmail,
    setProviderEmail,
    providerPassword,
    setProviderPassword,
    handleProviderMagicLink,
    authStep,
    handleLoginRequest,
    authName,
    setAuthName,
    authAdminId,
    setAuthAdminId,
    authBusy,
    handleLoginVerify,
    authOtp,
    setAuthOtp,
    handleRegisterRequest,
    inviteToken,
    setInviteToken,
    authEmail,
    setAuthEmail,
    authPassword,
    setAuthPassword,
    handleRegisterVerify,
    handleResetRequest,
    handleResetVerify,
  } = model;
  const switchMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setAuthStep('request');
    setAuthError('');
    setAuthHint('');
    setProviderError('');
    setProviderNotice('');
    setProviderPassword('');
    setAuthOtp('');
  };
  return (
    <>
      <div className="fh-admin-login flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
        <header
          className="border-b"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <div className="r1-container flex h-16 items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-[14px] text-[var(--muted)] no-underline hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to FlexHire
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="r1-container flex flex-1 items-center justify-center py-12">
          <MagicBentoPanel
            radius={20}
            className="r1-entry-sheet w-full max-w-lg"
            bodyClassName="p-7 sm:p-8"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
                <ShieldCheck size={18} aria-hidden="true" /> FlexHire team access
              </span>
            </div>
            <h1 className="mt-2 font-display text-[36px] leading-[1.08] tracking-[-0.02em]">
              {authMode === 'register'
                ? 'Join the admin team'
                : authMode === 'reset'
                  ? 'Reset admin password'
                  : 'Admin sign in'}
            </h1>
            <p className="mt-2 text-[14px] text-[var(--muted)]">
              {authMode === 'provider'
                ? 'Use your team account. We’ll verify your access before opening the admin panel.'
                : authMode === 'login'
                  ? 'Verify your email, then enter your access code and authenticator code.'
                  : authMode === 'register'
                    ? 'Use your invitation and verify the email address it was issued to.'
                    : 'Reset an administrator password with an email OTP.'}
            </p>

            {/* Mode Switch */}
            <div className="fh-admin-modes mt-5 grid grid-cols-2 gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-1 sm:grid-cols-4">
              {(['provider', 'login', 'register', 'reset'] as const)
                .filter((m) => m !== 'provider' || supabaseRuntime?.isConfigured !== false)
                .map((m) => (
                  <button
                    key={m}
                    aria-pressed={authMode === m}
                    type="button"
                    onClick={() => switchMode(m)}
                    className="rounded-[6px] py-2 font-sans text-[13px] uppercase tracking-[0.06em] transition-colors"
                    style={{
                      backgroundColor: authMode === m ? 'var(--surface)' : 'transparent',
                      color: authMode === m ? 'var(--text)' : 'var(--muted)',
                    }}
                  >
                    {AUTH_MODE_LABELS[m]}
                  </button>
                ))}
            </div>

            {authHint && (
              <div
                role="status"
                className="mt-4 rounded-[8px] border px-3.5 py-2.5 text-[13px]"
                style={{
                  borderColor: 'var(--status-green-text)',
                  backgroundColor: 'var(--status-green-bg)',
                  color: 'var(--status-green-text)',
                }}
              >
                {authHint}
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mt-4 rounded-[8px] border px-3.5 py-2.5 text-[13px]"
                style={{
                  borderColor: 'var(--status-red-text)',
                  backgroundColor: 'var(--status-red-bg)',
                  color: 'var(--status-red-text)',
                }}
              >
                {authError}
              </div>
            )}

            {authMode === 'provider' && (
              <div className="mt-5 space-y-4">
                {providerNotice && (
                  <div
                    role="status"
                    className="rounded-[8px] border px-3.5 py-2.5 text-[13px]"
                    style={{
                      borderColor: 'var(--status-green-text)',
                      backgroundColor: 'var(--status-green-bg)',
                      color: 'var(--status-green-text)',
                    }}
                  >
                    {providerNotice}
                  </div>
                )}

                {providerError && (
                  <div
                    role="alert"
                    className="rounded-[8px] border px-3.5 py-2.5 text-[13px]"
                    style={{
                      borderColor: 'var(--status-red-text)',
                      backgroundColor: 'var(--status-red-bg)',
                      color: 'var(--status-red-text)',
                    }}
                  >
                    <p>{providerError}</p>
                    <button
                      type="button"
                      className="mt-1 min-h-10 font-semibold underline underline-offset-4"
                      onClick={() => switchMode('login')}
                    >
                      Use Admin ID instead
                    </button>
                  </div>
                )}

                {supabaseRuntime && !supabaseRuntime.isConfigured && (
                  <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[13px] text-[var(--muted)]">
                    Provider sign-in is not configured on this server. Choose Admin ID to sign in by
                    email.
                  </div>
                )}

                {(googleEnabled || githubEnabled) && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {googleEnabled && (
                      <button
                        type="button"
                        onClick={() => void handleProviderOAuth('google')}
                        disabled={providerBusy}
                        className="r1-btn-secondary h-11 w-full justify-center"
                      >
                        <GoogleMark />
                        Continue with Google
                      </button>
                    )}
                    {githubEnabled && (
                      <button
                        type="button"
                        onClick={() => void handleProviderOAuth('github')}
                        disabled={providerBusy}
                        className="r1-btn-secondary h-11 w-full justify-center"
                      >
                        <GitHubMark />
                        Continue with GitHub
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={handleProviderPasswordLogin} className="space-y-3">
                  <div>
                    <label
                      htmlFor="admin-providerEmail"
                      className="mb-1.5 block text-[13px] font-medium"
                    >
                      Admin email
                    </label>
                    <input
                      id="admin-providerEmail"
                      type="email"
                      autoComplete="email"
                      required
                      value={providerEmail}
                      onChange={(e) => setProviderEmail(e.target.value)}
                      placeholder="admin@company.com"
                      className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-providerPassword"
                      className="mb-1.5 block text-[13px] font-medium"
                    >
                      Password
                    </label>
                    <input
                      id="admin-providerPassword"
                      type="password"
                      autoComplete="current-password"
                      value={providerPassword}
                      onChange={(e) => setProviderPassword(e.target.value)}
                      placeholder="Your password"
                      className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" disabled={providerBusy} className="r1-btn-primary flex-1">
                      {providerBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        if (event.currentTarget.form?.reportValidity()) {
                          void handleProviderMagicLink(event);
                        }
                      }}
                      disabled={providerBusy}
                      className="r1-btn-secondary flex-1"
                    >
                      <Mail className="h-4 w-4" />
                      Email link
                    </button>
                  </div>
                </form>
              </div>
            )}

            {authMode === 'login' && authStep === 'request' && (
              <form onSubmit={handleLoginRequest} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-authName" className="mb-1.5 block text-[13px] font-medium">
                    Admin full name
                  </label>
                  <input
                    id="admin-authName"
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Your full name"
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-authAdminId"
                    className="mb-1.5 block text-[13px] font-medium"
                  >
                    Unique Admin ID
                  </label>
                  <input
                    id="admin-authAdminId"
                    type="text"
                    required
                    value={authAdminId}
                    onChange={(e) => setAuthAdminId(e.target.value)}
                    placeholder="ADM-ADI-4910"
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-[14px] uppercase"
                  />
                </div>
                <button type="submit" disabled={authBusy} className="r1-btn-primary w-full">
                  {authBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  Email my sign-in code
                </button>
              </form>
            )}

            {authMode === 'login' && authStep === 'verify' && (
              <form onSubmit={handleLoginVerify} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-authOtp" className="mb-1.5 block text-[13px] font-medium">
                    6-digit email OTP
                  </label>
                  <input
                    id="admin-authOtp"
                    autoComplete="one-time-code"
                    type="text"
                    required
                    value={authOtp}
                    onChange={(e) => setAuthOtp(e.target.value)}
                    placeholder="000000"
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-[16px] tracking-[0.2em]"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthStep('request')}
                    className="r1-btn-secondary flex-1"
                  >
                    Back
                  </button>
                  <button type="submit" disabled={authBusy} className="r1-btn-primary flex-1">
                    {authBusy ? 'Verifying…' : 'Continue to verification'}
                  </button>
                </div>
              </form>
            )}

            {authMode === 'register' && authStep === 'request' && (
              <form onSubmit={handleRegisterRequest} className="mt-5 space-y-4">
                <p className="text-sm text-[var(--muted)]">
                  Enter the code and exact email from your invitation. We’ll email you a
                  verification code.
                </p>
                <label className="block">
                  Invitation code
                  <input
                    className="r1-input w-full"
                    required
                    type="password"
                    autoComplete="off"
                    value={inviteToken}
                    onChange={(e) =>
                      setInviteToken(
                        e.target.value.includes('-')
                          ? e.target.value.trim().toUpperCase()
                          : e.target.value.trim(),
                      )
                    }
                  />
                </label>
                <div>
                  <label htmlFor="admin-authName" className="mb-1.5 block text-[13px] font-medium">
                    Full name
                  </label>
                  <input
                    id="admin-authName"
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-authEmail" className="mb-1.5 block text-[13px] font-medium">
                    Admin email
                  </label>
                  <input
                    id="admin-authEmail"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-authPassword"
                    className="mb-1.5 block text-[13px] font-medium"
                  >
                    Password (min 8 chars)
                  </label>
                  <input
                    id="admin-authPassword"
                    type="password"
                    required
                    minLength={8}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                  />
                </div>
                <button type="submit" disabled={authBusy} className="r1-btn-primary w-full">
                  {authBusy ? 'Sending OTP…' : 'Send verification OTP'}
                </button>
              </form>
            )}

            {authMode === 'register' && authStep === 'verify' && (
              <form onSubmit={handleRegisterVerify} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-authOtp" className="mb-1.5 block text-[13px] font-medium">
                    6-digit email OTP
                  </label>
                  <input
                    id="admin-authOtp"
                    autoComplete="one-time-code"
                    type="text"
                    required
                    value={authOtp}
                    onChange={(e) => setAuthOtp(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-[16px]"
                  />
                </div>
                <button type="submit" disabled={authBusy} className="r1-btn-primary w-full">
                  {authBusy ? 'Creating account…' : 'Verify & create admin'}
                </button>
              </form>
            )}

            {authMode === 'reset' && authStep === 'request' && (
              <form onSubmit={handleResetRequest} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-authEmail" className="mb-1.5 block text-[13px] font-medium">
                    Admin email
                  </label>
                  <input
                    id="admin-authEmail"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                  />
                </div>
                <button type="submit" disabled={authBusy} className="r1-btn-primary w-full">
                  {authBusy ? 'Sending reset OTP…' : 'Send reset OTP'}
                </button>
              </form>
            )}

            {authMode === 'reset' && authStep === 'verify' && (
              <form onSubmit={handleResetVerify} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-authOtp" className="mb-1.5 block text-[13px] font-medium">
                    6-digit reset OTP
                  </label>
                  <input
                    id="admin-authOtp"
                    autoComplete="one-time-code"
                    type="text"
                    required
                    value={authOtp}
                    onChange={(e) => setAuthOtp(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-[15px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-authPassword"
                    className="mb-1.5 block text-[13px] font-medium"
                  >
                    New password
                  </label>
                  <input
                    id="admin-authPassword"
                    type="password"
                    required
                    minLength={8}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[15px]"
                  />
                </div>
                <button type="submit" disabled={authBusy} className="r1-btn-primary w-full">
                  {authBusy ? 'Resetting…' : 'Save new password'}
                </button>
              </form>
            )}
          </MagicBentoPanel>
        </main>
      </div>
    </>
  );
}
