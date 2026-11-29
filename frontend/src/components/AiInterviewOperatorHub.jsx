import React, { useState } from 'react';

const ROLE_PRESETS = [
  {
    id: 'backend',
    label: 'Backend Node.js',
    duration: '15 min',
    mode: 'Voice + Blind IDE',
    prompt: 'Senior Backend Engineer — Node.js, PostgreSQL & Distributed Caching',
    topics: ['Rate Limiter', 'SQL Indexing', 'Event Loop'],
    probe: 'How would you avoid hot-key contention when enforcing a distributed token bucket at 50k RPS?'
  },
  {
    id: 'frontend',
    label: 'React & UI',
    duration: '15 min',
    mode: 'Voice + Live DOM',
    prompt: 'Senior Frontend Engineer — React 19, Tailwind CSS & State Perf',
    topics: ['React Fiber', 'Core Web Vitals', 'Accessibility'],
    probe: 'Explain how you isolate frequent state updates so sibling components never re-render needlessly.'
  },
  {
    id: 'dsa',
    label: 'Python & DSA',
    duration: '20 min',
    mode: '4,111+ LeetCode Bank',
    prompt: 'Software Engineer — Python Algorithms, Graphs & Complexity Analysis',
    topics: ['Sliding Window', 'Dijkstra', 'O(n) Hash'],
    probe: 'Walk through the memory-versus-latency tradeoff if the stream can no longer fit in RAM.'
  },
  {
    id: 'sysdesign',
    label: 'System Design',
    duration: '25 min',
    mode: 'Architecture Voice Screen',
    prompt: 'Staff Engineer — Multi-Region WebSocket & Webhook Ingestion',
    topics: ['Backpressure', 'Idempotency', 'DLQ Replay'],
    probe: 'How do you guarantee ordered delivery per tenant when downstream webhooks start timing out?'
  },
  {
    id: 'sql',
    label: 'SQL & Data',
    duration: '15 min',
    mode: 'PostgreSQL Query Judge',
    prompt: 'Data & Analytics Engineer — Postgres Window Functions & Partitioning',
    topics: ['CTEs', 'EXPLAIN ANALYZE', 'BRIN Index'],
    probe: 'When does a partial index outperform a composite B-tree on append-only telemetry tables?'
  }
];

export default function AiInterviewOperatorHub() {
  const [selectedId, setSelectedId] = useState('dsa');
  const active = ROLE_PRESETS.find((r) => r.id === selectedId) || ROLE_PRESETS[0];

  const applyPreset = (preset) => {
    setSelectedId(preset.id);
    const input = document.getElementById('bolt-prompt-input');
    if (input) {
      input.value = preset.prompt;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  const launchPresetStudio = () => {
    applyPreset(active);
    if (typeof window.switchSimTab === 'function') {
      window.switchSimTab('code');
    }
    const sandbox = document.getElementById('sandbox-code-editor');
    if (sandbox) sandbox.focus();
  };

  const openTrialWithPreset = () => {
    applyPreset(active);
    if (typeof window.handleStartTrialClick === 'function') {
      window.handleStartTrialClick();
    } else if (typeof window.openAuthModal === 'function') {
      window.openAuthModal('signup');
    }
  };

  return (
    <div className="tw-reset-scope w-full border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-zinc-900/60 px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-600 text-white shadow-xs">
            <i className="bi bi-stars text-xs" />
          </span>
          <span className="text-xs font-bold tracking-tight text-zinc-950 dark:text-zinc-100">
            Role Blueprint
          </span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25">
            Gemini 3 Flash
          </span>
        </div>
        <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-zinc-400">
          {active.duration} &middot; {active.mode}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="AI interview role templates">
        {ROLE_PRESETS.map((preset) => {
          const isActive = preset.id === active.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => applyPreset(preset)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-zinc-950'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-emerald-500/50 hover:text-emerald-700 dark:bg-zinc-900 dark:text-zinc-300 dark:border-white/10 dark:hover:border-emerald-400/50 dark:hover:text-emerald-300'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex flex-col gap-2 border-t border-slate-200/80 dark:border-white/10 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {active.topics.map((topic) => (
              <span
                key={topic}
                className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 border border-slate-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-white/10"
              >
                {topic}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={launchPresetStudio}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-500/50 hover:text-emerald-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:text-emerald-300 transition cursor-pointer"
            >
              <i className="bi bi-play-fill text-emerald-600 dark:text-emerald-400" /> Test Judge
            </button>
            <button
              type="button"
              onClick={openTrialWithPreset}
              className="rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 transition cursor-pointer"
            >
              Use Blueprint &rarr;
            </button>
          </div>
        </div>
        <p className="m-0 text-[11.5px] leading-relaxed text-slate-600 dark:text-zinc-400">
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">AI Probe:</span> &ldquo;{active.probe}&rdquo;
        </p>
      </div>
    </div>
  );
}
