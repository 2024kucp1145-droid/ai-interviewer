import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Code2, Mic, Award } from 'lucide-react';

const ROLE_PRESETS = [
  {
    id: 'backend',
    label: 'Backend Node.js',
    duration: '15 min',
    mode: 'Voice + Blind IDE',
    prompt: 'Senior Backend Engineer — Node.js, PostgreSQL & Distributed Caching',
    topics: ['Rate Limiter', 'SQL Indexing', 'Event Loop'],
    probe:
      'How would you avoid hot-key contention when enforcing a distributed token bucket at 50k RPS?',
  },
  {
    id: 'frontend',
    label: 'React & UI',
    duration: '15 min',
    mode: 'Voice + Live DOM',
    prompt: 'Senior Frontend Engineer — React 19, Tailwind CSS & State Perf',
    topics: ['React Fiber', 'Core Web Vitals', 'Accessibility'],
    probe:
      'Explain how you isolate frequent state updates so sibling components never re-render needlessly.',
  },
  {
    id: 'dsa',
    label: 'Python & DSA',
    duration: '20 min',
    mode: '4,111+ LeetCode Bank',
    prompt: 'Software Engineer — Python Algorithms, Graphs & Complexity Analysis',
    topics: ['Sliding Window', 'Dijkstra', 'O(n) Hash'],
    probe:
      'Walk through the memory-versus-latency tradeoff if the stream can no longer fit in RAM.',
  },
  {
    id: 'sysdesign',
    label: 'System Design',
    duration: '25 min',
    mode: 'Architecture Voice Screen',
    prompt: 'Staff Engineer — Multi-Region WebSocket & Webhook Ingestion',
    topics: ['Backpressure', 'Idempotency', 'DLQ Replay'],
    probe:
      'How do you guarantee ordered delivery per tenant when downstream webhooks start timing out?',
  },
  {
    id: 'sql',
    label: 'SQL & Data',
    duration: '15 min',
    mode: 'PostgreSQL Query Judge',
    prompt: 'Data & Analytics Engineer — Postgres Window Functions & Partitioning',
    topics: ['CTEs', 'EXPLAIN ANALYZE', 'BRIN Index'],
    probe:
      'When does a partial index outperform a composite B-tree on append-only telemetry tables?',
  },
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
    window.dispatchEvent(
      new CustomEvent('roundone:voice-probe', {
        detail: { q: preset.probe, role: preset.label },
      }),
    );
  };

  const launchTab = (tabName) => {
    if (typeof window.switchSimTab === 'function') {
      window.switchSimTab(tabName);
    }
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
    <div className="tw-reset-scope w-full border-b border-[#3a1306]/10 dark:border-[#ffe8d6]/10 bg-[#fdf4eb]/85 dark:bg-[#1a0d07]/90 px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#e8551a] text-[#fff8f1] shadow-xs dark:bg-[#ff6a2b] dark:text-[#1a0a04]">
            <i className="bi bi-stars text-xs" />
          </span>
          <span className="text-xs font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
            Role Blueprint
          </span>
          <span className="rounded-full bg-[#ffefe5] px-2 py-0.5 text-[10px] font-semibold text-[#8a2a06] border border-[#e8551a]/25 dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] dark:border-[#ff6a2b]/25">
            {active.duration} &middot; {active.mode}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-full border border-[#3a1306]/12 bg-white p-0.5 dark:border-[#ffe8d6]/12 dark:bg-[#120804]">
          <button
            type="button"
            onClick={() => launchTab('code')}
            className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#4e2b1e] hover:bg-[#fdf1e4] dark:text-[#fff8f1] dark:hover:bg-[#2a150d] cursor-pointer"
          >
            <Code2 size={12} className="text-[#e8551a] dark:text-[#ff834f]" />
            <span>Code</span>
          </button>
          <button
            type="button"
            onClick={() => launchTab('voice')}
            className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#4e2b1e] hover:bg-[#fdf1e4] dark:text-[#fff8f1] dark:hover:bg-[#2a150d] cursor-pointer"
          >
            <Mic size={12} className="text-[#e8551a] dark:text-[#ff834f]" />
            <span>Voice</span>
          </button>
          <button
            type="button"
            onClick={() => launchTab('scorecard')}
            className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#4e2b1e] hover:bg-[#fdf1e4] dark:text-[#fff8f1] dark:hover:bg-[#2a150d] cursor-pointer"
          >
            <Award size={12} className="text-[#e8551a] dark:text-[#ff834f]" />
            <span>Rubric</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="AI interview role templates"
        >
          {ROLE_PRESETS.map((preset) => {
            const isActive = preset.id === active.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => applyPreset(preset)}
                className={`relative rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'text-[#fff8f1] dark:text-[#1a0a04]'
                    : 'bg-white text-[#4e2b1e] border border-[#3a1306]/12 hover:border-[#ff6a2b]/50 hover:text-[#c94410] dark:bg-[#2a150d] dark:text-[#dec5b8] dark:border-[#ffe8d6]/12 dark:hover:border-[#ff6a2b]/50 dark:hover:text-[#ff834f]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="operator-role-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="absolute inset-0 rounded-lg bg-[#e8551a] shadow-xs dark:bg-[#ff6a2b]"
                  />
                )}
                <span className="relative z-10">{preset.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openTrialWithPreset}
          className="rounded-full bg-[#241008] px-3 py-1.5 text-xs font-semibold text-[#fff8f1] hover:bg-[#3a1a0d] dark:bg-[#ff6a2b] dark:text-[#1a0a04] dark:hover:bg-[#ff834f] transition cursor-pointer whitespace-nowrap"
        >
          Use Blueprint &rarr;
        </button>
      </div>
    </div>
  );
}
