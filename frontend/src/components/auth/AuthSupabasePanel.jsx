import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

const PROVIDERS = [
  { id: 'google', label: 'Google', iconClass: 'bi bi-google text-rose-500 text-base' },
  {
    id: 'github',
    label: 'GitHub',
    iconClass: 'bi bi-github text-zinc-900 dark:text-white text-base',
  },
];

const TAB_ITEMS = [
  { id: 'login', label: 'Sign In', icon: 'bi-box-arrow-in-right' },
  { id: 'signup', label: 'Create Account', icon: 'bi-person-plus' },
];

function resolveVisibleProviders(cfg) {
  if (!cfg || !cfg.isConfigured) {
    return PROVIDERS;
  }
  const enabled = cfg.enabledProviders || {};
  const verified = cfg.verifiedOAuthProviders || null;
  const filtered = PROVIDERS.filter((p) => {
    if (enabled[p.id] === false) return false;
    if (verified && Object.prototype.hasOwnProperty.call(verified, p.id)) {
      return Boolean(verified[p.id]);
    }
    return true;
  });
  return filtered.length > 0 ? filtered : PROVIDERS;
}

export default function AuthSupabasePanel() {
  const [activeTab, setActiveTab] = useState(
    () => (typeof window !== 'undefined' && window.__activeAuthTab) || 'login',
  );
  const [busyProvider, setBusyProvider] = useState('');
  const [supabaseCfg, setSupabaseCfg] = useState(
    () => (typeof window !== 'undefined' && window.__ROUNDONE_SUPABASE_CFG__) || null,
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
  const gridColsClass = visibleProviders.length === 1 ? 'grid-cols-1' : 'grid-cols-2';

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
      } else if (
        window.RoundOneSupabase &&
        typeof window.RoundOneSupabase.signInWithOAuth === 'function'
      ) {
        await window.RoundOneSupabase.signInWithOAuth(providerId);
      }
    } finally {
      setTimeout(() => setBusyProvider(''), 1500);
    }
  };

  return (
    <div className="tw-reset-scope mb-4">
      {/* Watermelon Spring Pill Tabs (Sign In & Create Account) */}
      <div
        className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[#3a1306]/12 bg-[#fdf4eb] p-1.5 dark:border-[#ffe8d6]/14 dark:bg-[#1a0d07]"
        role="tablist"
        aria-label="Authentication mode"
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
              className={`relative flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition cursor-pointer ${
                isActive
                  ? 'text-[#fff8f1] dark:text-[#1a0a04]'
                  : 'text-[#6c4637] hover:bg-white/80 hover:text-[#241008] dark:text-[#b99687] dark:hover:bg-[#2a150d] dark:hover:text-[#fff8f1]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="auth-mode-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-lg bg-[#e8551a] shadow-xs dark:bg-[#ff6a2b]"
                />
              )}
              <i className={`relative z-10 bi ${tab.icon} text-base`} />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Google & GitHub Social Auth Panel */}
      <div className="rounded-xl border border-[#3a1306]/12 bg-[#fdf4eb]/90 p-3.5 dark:border-[#ffe8d6]/14 dark:bg-[#1a0d07]/85">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold tracking-wider text-[#7c5343] dark:text-[#a68476] uppercase">
            {activeTab === 'signup' ? 'Quick Sign Up' : 'Quick Sign In'}
          </span>
          <span className="rounded-full bg-[#ffefe5] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#8a2a06] border border-[#e8551a]/25 dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] dark:border-[#ff6a2b]/25">
            10 Free Rounds
          </span>
        </div>

        <div className={`grid ${gridColsClass} gap-2.5`}>
          {visibleProviders.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={Boolean(busyProvider)}
              onClick={() => triggerOAuth(p.id)}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#3a1306]/14 bg-white px-4 py-2.5 text-sm font-semibold text-[#241008] shadow-2xs transition hover:border-[#ff6a2b]/65 hover:bg-[#ffefe5]/55 disabled:opacity-60 dark:border-[#ffe8d6]/14 dark:bg-[#2a150d] dark:text-[#fff8f1] dark:hover:border-[#ff6a2b]/65 dark:hover:bg-[#361b11] cursor-pointer"
            >
              <i className={p.iconClass} />
              <span>{busyProvider === p.id ? 'Connecting...' : p.label}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2.5 text-center font-mono text-xs tracking-wider text-[#8c6352] dark:text-[#9c796b] uppercase">
          <span className="h-px flex-1 bg-[#3a1306]/12 dark:bg-[#ffe8d6]/12" />
          <span>or use email &amp; password</span>
          <span className="h-px flex-1 bg-[#3a1306]/12 dark:bg-[#ffe8d6]/12" />
        </div>
      </div>
    </div>
  );
}
