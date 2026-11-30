'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'motion/react';
import { ArrowRight, ChevronUp, ChevronDown } from 'lucide-react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ChatGptIcon,
  ClaudeIcon,
  GoogleGeminiIcon,
} from '@hugeicons/core-free-icons';

export interface AIAgent {
  id: string;
  name: string;
  icon: React.ReactNode;
}

interface SelectAIAgentProps {
  agents?: AIAgent[];
  onSendMessage?: (message: string, agentId: string, modeType?: string) => void;
  className?: string;
  placeholder?: string;
  modeOptions?: [string, string];
}

const AGENTS: AIAgent[] = [
  {
    id: 'gemini-3-flash-preview',
    name: 'Gemini 3 Flash',
    icon: (
      <HugeiconsIcon
        icon={GoogleGeminiIcon}
        size={22}
        color="currentColor"
        strokeWidth={1.6}
      />
    ),
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Lite',
    icon: (
      <HugeiconsIcon
        icon={ChatGptIcon}
        size={22}
        color="currentColor"
        strokeWidth={1.6}
      />
    ),
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    icon: (
      <HugeiconsIcon
        icon={ClaudeIcon}
        size={22}
        color="currentColor"
        strokeWidth={1.6}
      />
    ),
  },
];

export const SelectAIAgent: React.FC<SelectAIAgentProps> = ({
  agents = AGENTS,
  onSendMessage,
  className = '',
  placeholder = 'Describe role, stack, or LeetCode track...',
  modeOptions = ['Voice + Blind IDE', 'System Design'],
}) => {
  const [selectedAgent, setSelectedAgent] = useState<AIAgent>(agents[0]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [appType, setAppType] = useState<string>(modeOptions[0]);

  const handleSubmit = () => {
    const text = message.trim() || placeholder;
    onSendMessage?.(text, selectedAgent.id, appType);
  };

  return (
    <div
      className={`flex w-full flex-col items-stretch justify-center antialiased select-none ${className}`}
    >
      <div className="relative z-20 w-full">
        <LayoutGroup>
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
                transition={{
                  type: 'spring',
                  stiffness: 400,
                  damping: 30,
                  mass: 0.8,
                }}
                className="mb-2.5 flex w-fit gap-1.5 rounded-full border border-slate-200 bg-white/95 p-1.5 shadow-md backdrop-blur-xl dark:border-white/15 dark:bg-zinc-900"
              >
                {agents.map((agent) => (
                  <button
                    key={agent.id}
                    type="button"
                    title={agent.name}
                    onClick={() => {
                      setSelectedAgent(agent);
                      setIsMenuOpen(false);
                    }}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                      selectedAgent.id === agent.id
                        ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-zinc-950'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="shrink-0">{agent.icon}</span>
                    <span>{agent.name}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            layout
            className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 shadow-2xs transition-all dark:border-white/10 dark:bg-zinc-900/90"
          >
            <div className="flex items-center gap-3">
              <motion.button
                type="button"
                layoutId={`agent-${selectedAgent.id}`}
                title={`Switch AI Interview Model (${selectedAgent.name})`}
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                {selectedAgent.icon}
              </motion.button>

              <div className="flex-1 min-w-0">
                <div className="mb-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  MODEL: {selectedAgent.name.toUpperCase()} &middot; CLICK ICON TO SWITCH
                </div>
                <input
                  type="text"
                  placeholder={placeholder}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit();
                  }}
                  className="w-full border-none bg-transparent text-sm font-medium text-zinc-900 outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-zinc-500"
                />
              </div>
            </div>

            <div className="mt-4 flex w-full items-center justify-between gap-2">
              <motion.button
                type="button"
                onClick={() =>
                  setAppType((t) => (t === modeOptions[0] ? modeOptions[1] : modeOptions[0]))
                }
                className="flex items-center gap-2 overflow-hidden rounded-full border border-slate-200 bg-white px-3.5 py-1.5 shadow-2xs transition-all hover:border-emerald-500/40 active:scale-95 dark:border-white/10 dark:bg-zinc-800 cursor-pointer"
              >
                <div className="relative h-5 overflow-hidden">
                  <AnimatedText
                    text={appType}
                    className="text-xs font-semibold whitespace-nowrap text-slate-700 dark:text-zinc-200"
                  />
                </div>

                <motion.div
                  layout
                  transition={{
                    type: 'spring',
                    stiffness: 260,
                    damping: 26,
                  }}
                  className="flex flex-col -space-y-1 text-slate-400 dark:text-zinc-500"
                >
                  <ChevronUp size={12} strokeWidth={3} />
                  <ChevronDown size={12} strokeWidth={3} />
                </motion.div>
              </motion.button>

              <button
                type="button"
                title="Generate AI Interview Rubric"
                onClick={handleSubmit}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all hover:scale-105 hover:bg-emerald-700 active:scale-90 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 cursor-pointer"
              >
                <ArrowRight size={17} strokeWidth={2.5} />
              </button>
            </div>
          </motion.div>
        </LayoutGroup>
      </div>
    </div>
  );
};

function AnimatedText({
  text,
  className,
  delayStep = 0.014,
}: {
  text: string;
  className?: string;
  delayStep?: number;
}) {
  const chars = text.split('');

  return (
    <span className={className} style={{ display: 'inline-flex' }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={text} style={{ display: 'inline-flex' }}>
          {chars.map((char, i) => (
            <motion.span
              key={i}
              initial={{
                y: 8,
                opacity: 0,
                scale: 0.7,
                filter: 'blur(2px)',
              }}
              animate={{
                y: 0,
                opacity: 1,
                scale: 1,
                filter: 'blur(0px)',
              }}
              exit={{
                y: -8,
                opacity: 0,
                scale: 0.7,
                filter: 'blur(2px)',
              }}
              transition={{
                type: 'spring',
                stiffness: 240,
                damping: 16,
                mass: 1.2,
                delay: i * delayStep,
              }}
              style={{
                display: 'inline-block',
                whiteSpace: char === ' ' ? 'pre' : undefined,
                willChange: 'transform',
              }}
            >
              {char}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
