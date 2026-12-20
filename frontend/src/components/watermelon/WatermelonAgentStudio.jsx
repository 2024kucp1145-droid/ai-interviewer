import React, { useState } from 'react';
import { motion } from 'motion/react';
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
    window.dispatchEvent(
      new CustomEvent('roundone:voice-probe', {
        detail: {
          q: `Using ${agentId}, walk through key edge cases and scaling choices for: ${promptText}`,
        },
      }),
    );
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
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-[#3a1306]/10 bg-[#fffdf9] p-5 shadow-[inset_0_0_2px_2px_rgba(255,255,255,1),inset_0_0_0_1px_rgba(58,19,6,0.06),0_4px_12px_-4px_rgba(36,16,8,0.06)] dark:border-[#ffe8d6]/10 dark:bg-[#1e0e08] dark:shadow-[inset_0_0_2px_2px_rgba(255,248,241,0.03),0_10px_24px_-8px_rgba(0,0,0,0.45)]"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-wider text-[#c94410] dark:text-[#ff834f] uppercase">
              AI Interviewer Engine Selector
            </div>
            <h3 className="mt-0.5 mb-0 text-base font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
              Choose Free Gemini Model &amp; Mode
            </h3>
          </div>
          <span className="rounded-full bg-[#ffefe5] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#8a2a06] border border-[#e8551a]/25 dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] dark:border-[#ff6a2b]/25">
            Live Cascade
          </span>
        </div>

        <SelectAIAgent
          placeholder="Senior Go + Redis Distributed Queue..."
          onSendMessage={handleAgentSend}
        />

        {lastLaunch && (
          <div className="mt-2.5 rounded-lg border border-[#e8551a]/25 bg-[#ffefe5]/80 px-3 py-1.5 font-mono text-[11px] font-medium text-[#8a2a06] dark:border-[#ff6a2b]/25 dark:bg-[#ff6a2b]/12 dark:text-[#ffb088]">
            <i className="bi bi-check-circle-fill mr-1.5 text-[#e8551a] dark:text-[#ff6a2b]" />
            {lastLaunch}
          </div>
        )}
      </motion.div>

      {/* Right Pod: Watermelon VoiceChatDisclosure Multi-Agent Interview Panel */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col justify-between rounded-2xl border border-[#3a1306]/10 bg-[#fffdf9] p-5 shadow-[inset_0_0_2px_2px_rgba(255,255,255,1),inset_0_0_0_1px_rgba(58,19,6,0.06),0_4px_12px_-4px_rgba(36,16,8,0.06)] dark:border-[#ffe8d6]/10 dark:bg-[#1e0e08] dark:shadow-[inset_0_0_2px_2px_rgba(255,248,241,0.03),0_10px_24px_-8px_rgba(0,0,0,0.45)]"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-wider text-[#c94410] dark:text-[#ff834f] uppercase">
              Autonomous Panel Roster
            </div>
            <h3 className="mt-0.5 mb-0 text-base font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
              Interactive Voice &amp; Proctoring Swarm
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#7c5343] dark:text-[#a68476]">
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
      </motion.div>
    </div>
  );
}
