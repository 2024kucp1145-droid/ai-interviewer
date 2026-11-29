import React, { useState } from 'react';

const ROLE_PRESETS = [
  {
    id: 'backend',
    label: 'Backend Node.js',
    prompt: 'Senior Backend Engineer — Node.js, Distributed Systems & DSA',
    duration: '15 min',
    aiProbe: '"How would your Map lookup handle memory pressure at 50k RPS, and when would you switch to an LRU cache?"',
    focus: ['Concurrency', 'O(n) Lookup', 'PostgreSQL']
  },
  {
    id: 'frontend',
    label: 'React & UI',
    prompt: 'Senior Frontend Engineer — React 19, Tailwind CSS & State Perf',
    duration: '15 min',
    aiProbe: '"Explain how you isolate frequent state updates so sibling components never re-render needlessly."',
    focus: ['React Fiber', 'Core Web Vitals', 'Accessibility']
  },
  {
    id: 'python',
    label: 'Python & DSA',
    prompt: 'AI / Python Engineer — Algorithms, AsyncIO & Data Structures',
    duration: '18 min',
    aiProbe: '"Compare time-space tradeoffs between sorting vs. hash indexing for streaming logs."',
    focus: ['AsyncIO', 'LeetCode DSA', 'Memory Trace']
  },
  {
    id: 'sysdesign',
    label: 'System Design',
    prompt: 'Staff Architect — Distributed Rate Limiter & Multi-Region Queues',
    duration: '20 min',
    aiProbe: '"Walk through sliding-window Redis counters vs. token buckets under regional failover."',
    focus: ['Consistency', 'Backpressure', 'Webhooks']
  },
  {
    id: 'sql',
    label: 'SQL & Data',
    prompt: 'Data & Analytics Engineer — Window Functions & Query Tuning',
    duration: '15 min',
    aiProbe: '"Why did that composite index miss the sort step, and how would you rewrite it with DENSE_RANK?"',
    focus: ['SQL Sandbox', 'Indexing', 'Query Plans']
  }
];

export default function AiInterviewOperatorHub() {
  const [selectedId, setSelectedId] = useState('backend');
  const active = ROLE_PRESETS.find((r) => r.id === selectedId) || ROLE_PRESETS[0];

  const handleSelectRole = (role) => {
    setSelectedId(role.id);
    const promptInput = document.getElementById('bolt-prompt-input');
    if (promptInput) {
      promptInput.value = role.prompt;
    }
  };

  const handleLaunchRound = () => {
    const promptInput = document.getElementById('bolt-prompt-input');
    if (promptInput && !promptInput.value.trim()) {
      promptInput.value = active.prompt;
    }
    if (typeof window.handleBoltPromptSubmit === 'function') {
      window.handleBoltPromptSubmit();
    } else if (typeof window.handleStartTrialClick === 'function') {
      window.handleStartTrialClick();
    }
  };

  const handleQuickRunSandbox = () => {
    if (typeof window.switchSimTab === 'function') window.switchSimTab('code');
    if (typeof window.runDemoSandboxCode === 'function') window.runDemoSandboxCode();
  };

  return (
    <div className="mb-4 rounded-2xl border border-[#E5E7DF] bg-white p-3.5 shadow-sm transition-colors dark:border-white/15 dark:bg-[#131710]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEE6] dark:border-white/10">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#485C11] text-white text-xs dark:bg-[#8EA84F] dark:text-[#0C0F0A]">
            <i className="bi bi-stars"></i>
          </span>
          <span className="font-sans text-xs font-bold tracking-tight text-[#111111] dark:text-[#F2F4EC]">
            Quick AI Interview Blueprint
          </span>
          <span className="rounded-full bg-[#DFECC6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#485C11] dark:bg-[#232B1C] dark:text-[#CBE097]">
            Gemini 2.5 Flash
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#6F6F6F] dark:text-[#A4B09A]">
          {active.duration} · Voice + Blind IDE
        </span>
      </div>

      {/* Quick Role Switcher Pills */}
      <div className="mt-2.5 flex flex-wrap gap-1.5" role="tablist" aria-label="AI interview role presets">
        {ROLE_PRESETS.map((role) => {
          const isSelected = role.id === active.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => handleSelectRole(role)}
              className={
                isSelected
                  ? 'cursor-pointer rounded-full bg-[#485C11] px-3 py-1.5 font-sans text-xs font-bold text-white shadow-xs transition dark:bg-[#8EA84F] dark:text-[#0C0F0A]'
                  : 'cursor-pointer rounded-full border border-[#DDE2D5] bg-[#F6F4EE] px-3 py-1.5 font-sans text-xs font-semibold text-[#3C4236] transition hover:border-[#485C11] hover:bg-[#DFECC6]/60 dark:border-white/10 dark:bg-[#1B2017] dark:text-[#CBD4C1] dark:hover:border-[#8EA84F]'
              }
            >
              {role.label}
            </button>
          );
        })}
      </div>

      {/* Live AI Follow-up Probe Preview & Quick Action Strip */}
      <div className="mt-3 rounded-xl border border-[#E5E7DF] bg-[#F6F4EE] p-2.5 dark:border-white/10 dark:bg-[#191E14]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {active.focus.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#485C11] border border-[#E2E6DA] dark:bg-[#131710] dark:text-[#B5CC82] dark:border-white/10"
              >
                {tag}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleQuickRunSandbox}
              className="cursor-pointer rounded-full border border-[#D4DCC6] bg-white px-2.5 py-1 font-sans text-[11px] font-bold text-[#485C11] transition hover:bg-[#DFECC6] dark:border-white/15 dark:bg-[#131710] dark:text-[#CBE097]"
            >
              <i className="bi bi-play-fill"></i> Test Code Judge
            </button>
            <button
              type="button"
              onClick={handleLaunchRound}
              className="cursor-pointer rounded-full bg-[#485C11] px-3 py-1 font-sans text-[11px] font-bold text-white transition hover:bg-[#37470c] dark:bg-[#8EA84F] dark:text-[#0C0F0A]"
            >
              Use Blueprint <i className="bi bi-arrow-right"></i>
            </button>
          </div>
        </div>
        <p className="mt-2 mb-0 font-sans text-xs leading-relaxed text-[#4E5447] dark:text-[#B8C2AD]">
          <strong className="text-[#485C11] dark:text-[#CBE097]">AI Probe:</strong> {active.aiProbe}
        </p>
      </div>
    </div>
  );
}
