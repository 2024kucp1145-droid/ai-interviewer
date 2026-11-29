import React, { useEffect, useState } from 'react';

const PROVIDERS = [
  { id: 'google', label: 'Google', iconClass: 'bi bi-google text-rose-500' },
  { id: 'github', label: 'GitHub', iconClass: 'bi bi-github text-zinc-900 dark:text-white' },
  { id: 'linkedin_oidc', label: 'LinkedIn', iconClass: 'bi bi-linkedin text-sky-600' },
  { id: 'discord', label: 'Discord', iconClass: 'bi bi-discord text-indigo-500' },
  { id: 'facebook', label: 'Facebook', iconClass: 'bi bi-facebook text-blue-600' },
  { id: 'zoom', label: 'Zoom', iconClass: 'bi bi-camera-video-fill text-sky-500' }
];

const TAB_ITEMS = [
  { id: 'login', label: 'Sign In', icon: 'bi-box-arrow-in-right' },
  { id: 'signup', label: 'Sign Up', icon: 'bi-person-plus' },
  { id: 'magic', label: 'Magic Link', icon: 'bi-magic' }
];

function resolveVisibleProviders(cfg) {
  if (!cfg || !cfg.isConfigured) {
    return PROVIDERS.slice(0, 2);
  }
  const enabled = cfg.enabledProviders || {};
  const verified = cfg.verifiedOAuthProviders || null;
  const filtered = PROVIDERS.filter((p) => {
    if (!enabled[p.id]) return false;
    if (verified && Object.prototype.hasOwnProperty.call(verified, p.id)) {
      return Boolean(verified[p.id]);
    }
    return true;
  });
  return filtered.length > 0 ? filtered : PROVIDERS.slice(0, 2);
}

export default function AuthSupabasePanel() {
  const [activeTab, setActiveTab] = useState(
    () => (typeof window !== 'undefined' && window.__activeAuthTab) || 'login'
  );
  const [busyProvider, setBusyProvider] = useState('');
  const [supabaseCfg, setSupabaseCfg] = useState(
    () => (typeof window !== 'undefined' && window.__ROUNDONE_SUPABASE_CFG__) || null
  );

  useEffect(() => {
    const syncFromDom = (ev) => {
      const next = ev?.detail?.mode || ev?.detail?.tab;
      if (next) {
        setActiveTab(next);
      }
    };
    const syncCfg = (ev) => {
      if (ev?.detail) {
        setSupabaseCfg(ev.detail);
      }
    };
    window.addEventListener('roundone:auth-mode', syncFromDom);
    window.addEventListener('roundone:auth-tab-changed', syncFromDom);
    window.addEventListener('roundone:supabase-config', syncCfg);
    if (window.__ROUNDONE_SUPABASE_CFG__) {
      setSupabaseCfg(window.__ROUNDONE_SUPABASE_CFG__);
    }
    return () => {
      window.removeEventListener('roundone:auth-mode', syncFromDom);
      window.removeEventListener('roundone:auth-tab-changed', syncFromDom);
      window.removeEventListener('roundone:supabase-config', syncCfg);
    };
  }, []);

  const visibleProviders = resolveVisibleProviders(supabaseCfg);
  const gridColsClass = visibleProviders.length === 1
    ? 'grid-cols-1'
    : visibleProviders.length === 2
      ? 'grid-cols-2'
      : 'grid-cols-3';

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    window.__activeAuthTab = tab;
    if (typeof window.toggleAuthMode === 'function') {
      window.toggleAuthMode(tab);
    } else if (typeof window.switchAuthTab === 'function') {
      window.switchAuthTab(tab);
    }
  };

  const triggerOAuth = async (providerId) => {
    setBusyProvider(providerId);
    try {
      if (typeof window.loginWithSupabaseProvider === 'function') {
        await window.loginWithSupabaseProvider(providerId);
      } else if (window.RoundOneSupabase && typeof window.RoundOneSupabase.signInWithOAuth === 'function') {
        await window.RoundOneSupabase.signInWithOAuth(providerId);
      }
    } finally {
      setTimeout(() => setBusyProvider(''), 1500);
    }
  };

  const triggerPasskey = async () => {
    setBusyProvider('passkey');
    try {
      if (typeof window.loginWithSupabasePasskey === 'function') {
        await window.loginWithSupabasePasskey();
      } else if (window.RoundOneSupabase && typeof window.RoundOneSupabase.signInWithPasskey === 'function') {
        await window.RoundOneSupabase.signInWithPasskey();
      }
    } finally {
      setTimeout(() => setBusyProvider(''), 1500);
    }
  };

  return (
    <div className="tw-reset-scope mb-3.5">
      {/* Cool Pill Tabs */}
      <div
        className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-white/10 dark:bg-zinc-900"
        role="tablist"
        aria-label="Authentication methods"
      >
        {TAB_ITEMS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabSwitch(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-zinc-950'
                  : 'text-slate-600 hover:bg-white/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white'
              }`}
            >
              <i className={`bi ${tab.icon}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Supabase OAuth + Passkey Panel */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-white/10 dark:bg-zinc-900/70">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-500 dark:text-zinc-400 uppercase">
            {activeTab === 'signup' ? 'Instant Sign Up via Supabase' : 'Instant Sign In via Supabase'}
          </span>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            10 Free Rounds
          </span>
        </div>

        <div className={`grid ${gridColsClass} gap-1.5`}>
          {visibleProviders.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={Boolean(busyProvider)}
              onClick={() => triggerOAuth(p.id)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-zinc-800 shadow-2xs transition hover:border-emerald-500/60 hover:bg-emerald-50/40 disabled:opacity-60 dark:border-white/10 dark:bg-zinc-800/90 dark:text-zinc-100 dark:hover:border-emerald-400/50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <i className={p.iconClass} />
              <span>{busyProvider === p.id ? '...' : p.label}</span>
            </button>
          ))}
        </div>

        {(supabaseCfg?.passkeysEnabled !== false) && (
          <button
            type="button"
            disabled={Boolean(busyProvider)}
            onClick={triggerPasskey}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-300/70 bg-emerald-50/90 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100/80 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25 cursor-pointer"
          >
            <i className="bi bi-fingerprint text-sm" />
            <span>{busyProvider === 'passkey' ? 'Verifying Passkey...' : 'Continue with Passkey (Biometric)'}</span>
          </button>
        )}

        <div className="mt-2.5 flex items-center gap-2 text-center font-mono text-[10px] tracking-wider text-slate-400 dark:text-zinc-500 uppercase">
          <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          <span>{activeTab === 'magic' ? 'OR PASSWORDLESS LINK' : 'OR WORK EMAIL & PASSWORD'}</span>
          <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
        </div>
      </div>
    </div>
  );
}
