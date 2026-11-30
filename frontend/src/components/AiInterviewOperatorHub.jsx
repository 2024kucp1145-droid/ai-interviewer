import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Wrench, Code2, Mic, Award } from 'lucide-react';
import { ContextualAIBar } from '@/components/watermelon/contextual-ai-bar';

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
    window.dispatchEvent(new CustomEvent('roundone:voice-probe', {
      detail: { q: preset.probe, role: preset.label }
    }));
  };

  const launchTab = (tabName) => {
    if (typeof window.switchSimTab === 'function') {
      window.switchSimTab(tabName);
    }
  };

  const handleContextualSubmit = (customText) => {
    const input = document.getElementById('bolt-prompt-input');
    if (input) {
      input.value = customText;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    window.dispatchEvent(new CustomEvent('roundone:voice-probe', {
      detail: { q: `Walk through core architecture trade-offs for: ${customText}`, role: 'Custom Role' }
    }));
    launchTab('voice');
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
    <div className="tw-reset-scope w-full border-b border-[#3a1306]/12 dark:border-[#ffe8d6]/12 bg-[#fdf4eb]/85 dark:bg-[#1a0d07]/90 px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#e8551a] text-[#fff8f1] shadow-xs dark:bg-[#ff6a2b] dark:text-[#1a0a04]">
            <i className="bi bi-stars text-xs" />
          </span>
          <span className="text-xs font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
            Role Blueprint
          </span>
          <span className="rounded-full bg-[#ffefe5] px-2 py-0.5 text-[10px] font-semibold text-[#8a2a06] border border-[#e8551a]/25 dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] dark:border-[#ff6a2b]/25">
            Gemini 3 Flash
          </span>
        </div>
        <span className="font-mono text-[11px] font-medium text-[#7c5343] dark:text-[#a68476]">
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
              className={`relative rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? 'text-[#fff8f1] dark:text-[#1a0a04]'
                  : 'bg-white text-[#4e2b1e] border border-[#3a1306]/15 hover:border-[#ff6a2b]/50 hover:text-[#c94410] dark:bg-[#2a150d] dark:text-[#dec5b8] dark:border-[#ffe8d6]/12 dark:hover:border-[#ff6a2b]/50 dark:hover:text-[#ff834f]'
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

      {/* Watermelon Contextual AI Bar + Quick Sandbox Controls */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <ContextualAIBar
          placeholder="Refine rubric with AI (e.g. Go + Kafka)..."
          musicIcon={<Wrench size={14} />}
          sparkleIcon={<Sparkles size={14} />}
          onSubmitPrompt={handleContextualSubmit}
          tools={[
            <button
              key="code"
              type="button"
              onClick={() => launchTab('code')}
              className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#4e2b1e] hover:bg-[#fdf1e4] dark:text-[#fff8f1] dark:hover:bg-[#361b11] cursor-pointer"
            >
              <Code2 size={13} className="text-[#e8551a] dark:text-[#ff834f]" />
              <span>Code</span>
            </button>,
            <button
              key="voice"
              type="button"
              onClick={() => launchTab('voice')}
              className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#4e2b1e] hover:bg-[#fdf1e4] dark:text-[#fff8f1] dark:hover:bg-[#361b11] cursor-pointer"
            >
              <Mic size={13} className="text-[#e8551a] dark:text-[#ff834f]" />
              <span>Voice</span>
            </button>,
            <button
              key="score"
              type="button"
              onClick={() => launchTab('scorecard')}
              className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#4e2b1e] hover:bg-[#fdf1e4] dark:text-[#fff8f1] dark:hover:bg-[#361b11] cursor-pointer"
            >
              <Award size={13} className="text-[#e8551a] dark:text-[#ff834f]" />
              <span>Rubric</span>
            </button>
          ]}
        />
        <button
          type="button"
          onClick={openTrialWithPreset}
          className="rounded-full bg-[#241008] px-3.5 py-2 text-xs font-semibold text-[#fff8f1] hover:bg-[#3a1a0d] dark:bg-[#ff6a2b] dark:text-[#1a0a04] dark:hover:bg-[#ff834f] transition cursor-pointer whitespace-nowrap"
        >
          Use Blueprint &rarr;
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#3a1306]/10 dark:border-[#ffe8d6]/10 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {active.topics.map((topic) => (
            <span
              key={topic}
              className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#5b3829] border border-[#3a1306]/12 dark:bg-[#2a150d] dark:text-[#dec5b8] dark:border-[#ffe8d6]/12"
            >
              {topic}
            </span>
          ))}
        </div>
        <p className="m-0 text-[11px] leading-snug text-[#5b3829] dark:text-[#b99687]">
          <span className="font-semibold text-[#c94410] dark:text-[#ff834f]">AI Probe:</span> &ldquo;{active.probe}&rdquo;
        </p>
      </div>
    </div>
  );
}
