import React, { useState } from 'react';
import { SelectAIAgent } from '@/components/watermelon/select-ai-agent';
import { VoiceChatDisclosure } from '@/components/watermelon/voice-chat-disclosure';

export default function WatermelonAgentStudio() {
  const [lastLaunch, setLastLaunch] = useState('');

  const handleAgentSend = (promptText, agentId, modeType) => {
    const input = document.getElementById('bolt-prompt-input');
    if (input) {
      input.value = `${promptText} (${modeType} • ${agentId})`;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    setLastLaunch(`Configured ${agentId} for "${promptText.slice(0, 56)}"`);
    window.dispatchEvent(new CustomEvent('roundone:voice-probe', {
      detail: { q: `Using ${agentId}, walk through key edge cases and scaling choices for: ${promptText}` }
    }));
    if (typeof window.switchSimTab === 'function') {
      window.switchSimTab('voice');
    }
  };

  const handleStartRound = () => {
    if (typeof window.handleStartTrialClick === 'function') {
      window.handleStartTrialClick();
    } else if (typeof window.openAuthModal === 'function') {
      window.openAuthModal('signup');
    }
  };

  return (
    <div className="tw-reset-scope mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Left Pod: Watermelon SelectAIAgent wired to Gemini 3 / 3.5 / 2.5 Flash */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-zinc-900/70">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-wider text-emerald-700 dark:text-emerald-400 uppercase">
              AI Interviewer Engine Selector
            </div>
            <h3 className="mt-0.5 mb-0 text-base font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              Choose Free Gemini Model &amp; Mode
            </h3>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25">
            Live Cascade
          </span>
        </div>

        <SelectAIAgent
          placeholder="Senior Go + Redis Distributed Queue..."
          onSendMessage={handleAgentSend}
        />

        {lastLaunch && (
          <div className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 font-mono text-[11px] font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
            <i className="bi bi-check-circle-fill mr-1.5" />
            {lastLaunch}
          </div>
        )}
      </div>

      {/* Right Pod: Watermelon VoiceChatDisclosure Multi-Agent Interview Panel */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-zinc-900/70">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-wider text-emerald-700 dark:text-emerald-400 uppercase">
              Autonomous Panel Roster
            </div>
            <h3 className="mt-0.5 mb-0 text-base font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              Interactive Voice &amp; Proctoring Swarm
            </h3>
          </div>
          <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
            Click pill to inspect
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center py-2">
          <VoiceChatDisclosure
            title="AI Interview Swarm"
            ctaText="Start 10 Free Interviews"
            helperText="Alex leads voice probes while DSA Judge & Proctor run silently."
            onCtaClick={handleStartRound}
          />
        </div>
      </div>
    </div>
  );
}
