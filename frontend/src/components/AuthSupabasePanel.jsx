import React, { useEffect, useState } from 'react';

const PROVIDER_META = [
  { key: 'google', label: 'Google', iconClass: 'bi bi-google text-[#EA4335]' },
  { key: 'github', label: 'GitHub', iconClass: 'bi bi-github text-[#111111] dark:text-white' },
  { key: 'linkedin_oidc', label: 'LinkedIn', iconClass: 'bi bi-linkedin text-[#0A66C2]' },
  { key: 'discord', label: 'Discord', iconClass: 'bi bi-discord text-[#5865F2]' },
  { key: 'facebook', label: 'Facebook', iconClass: 'bi bi-facebook text-[#1877F2]' },
  { key: 'zoom', label: 'Zoom', iconClass: 'bi bi-camera-video-fill text-[#2D8CFF]' }
];

export default function AuthSupabasePanel() {
  const [mode, setMode] = useState('login');
  const [providers, setProviders] = useState({ google: true, github: true, linkedin_oidc: true, email: true });
  const [passkeysEnabled, setPasskeysEnabled] = useState(true);
  const [busyProvider, setBusyProvider] = useState(null);

  useEffect(() => {
    const onModeChange = (e) => {
      if (e?.detail?.mode) setMode(e.detail.mode);
    };
    const onSupabaseConfig = (e) => {
      const cfg = e?.detail;
      if (cfg?.enabledProviders) setProviders(cfg.enabledProviders);
      if (typeof cfg?.passkeysEnabled === 'boolean') setPasskeysEnabled(cfg.passkeysEnabled);
    };
    window.addEventListener('roundone:auth-mode', onModeChange);
    window.addEventListener('roundone:supabase-config', onSupabaseConfig);

    if (window.__ROUNDONE_SUPABASE_CFG__?.enabledProviders) {
      setProviders(window.__ROUNDONE_SUPABASE_CFG__.enabledProviders);
      setPasskeysEnabled(Boolean(window.__ROUNDONE_SUPABASE_CFG__.passkeysEnabled));
    }
    return () => {
      window.removeEventListener('roundone:auth-mode', onModeChange);
      window.removeEventListener('roundone:supabase-config', onSupabaseConfig);
    };
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    if (typeof window.toggleAuthMode === 'function') {
      window.toggleAuthMode(nextMode);
    }
  };

  const handleOAuth = async (providerKey) => {
    setBusyProvider(providerKey);
    try {
      if (typeof window.loginWithSupabaseProvider === 'function') {
        await window.loginWithSupabaseProvider(providerKey);
      }
    } finally {
      setTimeout(() => setBusyProvider(null), 3500);
    }
  };

  const handlePasskey = async () => {
    setBusyProvider('passkey');
    try {
      if (typeof window.loginWithSupabasePasskey === 'function') {
        await window.loginWithSupabasePasskey();
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const activeOAuth = PROVIDER_META.filter((p) => Boolean(providers?.[p.key]));

  return (
    <div className="space-y-3">
      {/* Cool Segmented Tabs for Sign In / Sign Up / Magic Link */}
      <div
        className="grid grid-cols-3 gap-1 rounded-full border border-[#E5E7DF] bg-[#F6F4EE] p-1 dark:border-white/10 dark:bg-[#191E14]"
        role="tablist"
        aria-label="Authentication mode switcher"
      >
        {[
          { id: 'login', label: 'Sign In', icon: 'bi-box-arrow-in-right' },
          { id: 'signup', label: 'Sign Up', icon: 'bi-person-plus' },
          { id: 'magic', label: 'Magic Link', icon: 'bi-stars' }
        ].map((tab) => {
          const isActive = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => switchMode(tab.id)}
              className={
                isActive
                  ? 'cursor-pointer flex items-center justify-center gap-1.5 rounded-full bg-[#485C11] px-3 py-2 font-sans text-xs font-bold text-white shadow-xs transition dark:bg-[#8EA84F] dark:text-[#0C0F0A]'
                  : 'cursor-pointer flex items-center justify-center gap-1.5 rounded-full px-3 py-2 font-sans text-xs font-semibold text-[#5A6052] transition hover:text-[#111111] dark:text-[#A4B09A] dark:hover:text-white'
              }
            >
              <i className={`bi ${tab.icon}`}></i>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Unified Supabase OAuth & Passkey Strip synced cleanly in Botanical theme */}
      {activeOAuth.length > 0 && (
        <div className="rounded-2xl border border-[#E5E7DF] bg-[#FAFBF7] p-3 dark:border-white/10 dark:bg-[#161B12]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#485C11] dark:text-[#B5CC82]">
              {mode === 'signup' ? 'Instant Sign Up via Supabase' : 'Instant Sign In via Supabase'}
            </span>
            <span className="rounded-full bg-[#DFECC6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#485C11] dark:bg-[#232B1C] dark:text-[#CBE097]">
              10 Free Rounds
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-3">
            {activeOAuth.map((p) => (
              <button
                key={p.key}
                type="button"
                disabled={busyProvider !== null}
                onClick={() => handleOAuth(p.key)}
                className="cursor-pointer inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#DCE1D3] bg-white px-2.5 font-sans text-xs font-semibold text-[#111111] transition hover:border-[#485C11] hover:bg-[#DFECC6]/40 disabled:opacity-60 dark:border-white/15 dark:bg-[#1E2419] dark:text-[#F2F4EC] dark:hover:border-[#8EA84F]"
              >
                {busyProvider === p.key ? (
                  <span className="font-mono text-[10px] text-[#485C11] dark:text-[#CBE097]">Connecting...</span>
                ) : (
                  <>
                    <i className={p.iconClass}></i>
                    <span>{p.label}</span>
                  </>
                )}
              </button>
            ))}
          </div>

          {passkeysEnabled && (
            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={handlePasskey}
              className="mt-2 flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#485C11]/25 bg-[#DFECC6]/60 px-3 font-sans text-xs font-bold text-[#485C11] transition hover:bg-[#DFECC6] dark:border-[#8EA84F]/30 dark:bg-[#222B1B] dark:text-[#CBE097]"
            >
              <i className="bi bi-fingerprint text-sm"></i>
              <span>{busyProvider === 'passkey' ? 'Verifying Passkey...' : 'Continue with Passkey (Biometric)'}</span>
            </button>
          )}

          <div className="mt-2.5 flex items-center gap-2">
            <div className="h-px flex-1 bg-[#E5E7DF] dark:bg-white/10"></div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#6F6F6F] dark:text-[#98A48F]">
              or email &amp; password
            </span>
            <div className="h-px flex-1 bg-[#E5E7DF] dark:bg-white/10"></div>
          </div>
        </div>
      )}
    </div>
  );
}
