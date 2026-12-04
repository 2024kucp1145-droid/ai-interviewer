'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronUp, ChevronRight, Check } from 'lucide-react';

export interface ChecklistStep {
  id: number;
  title: string;
  detail: string;
  isCompleted: boolean;
}

interface OnboardingChecklistProps {
  steps?: ChecklistStep[];
  title?: string;
}

const DEFAULT_STEPS: ChecklistStep[] = [
  { id: 1, title: 'Match JD to 4,111+ DSA & System Rubrics', detail: 'Zero prompt tuning', isCompleted: true },
  { id: 2, title: 'Conduct 380ms AI Voice Follow-Up Probe', detail: 'Adaptive depth', isCompleted: true },
  { id: 3, title: 'Grade Runtime & Hidden Edge Cases Live', detail: 'Multi-language IDE', isCompleted: true },
  { id: 4, title: 'Deliver 30s Quote-Backed Hiring Dossier', detail: 'PDF + HMAC Webhook', isCompleted: false },
];

export const OnboardingChecklist: React.FC<OnboardingChecklistProps> = ({
  steps: initialSteps = DEFAULT_STEPS,
  title = 'Autonomous Pipeline',
}) => {
  const [steps, setSteps] = useState<ChecklistStep[]>(initialSteps);
  const [isExpanded, setIsExpanded] = useState(true);

  const completedCount = steps.filter((s) => s.isCompleted).length;
  const totalSteps = steps.length;
  const springConfig = { type: 'spring', stiffness: 320, damping: 28 } as const;

  const toggleStep = (id: number) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, isCompleted: !s.isCompleted } : s)));
  };

  return (
    <div className="tw-reset-scope w-full text-left">
      <motion.div
        layout
        transition={springConfig}
        className="w-full overflow-hidden rounded-2xl border border-[#3a1306]/12 bg-[#fdf4eb] shadow-[inset_0_0_2px_2px_rgba(255,255,255,0.9),0_2px_10px_-4px_rgba(36,16,8,0.08)] dark:border-[#ffe8d6]/12 dark:bg-[#1a0d07] dark:shadow-[inset_0_0_2px_2px_rgba(255,248,241,0.03),0_10px_28px_-10px_rgba(0,0,0,0.5)]"
      >
        <div
          onClick={() => setIsExpanded(!isExpanded)}
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsExpanded(!isExpanded);
            }
          }}
          className="flex cursor-pointer items-center justify-between px-4 py-3.5 select-none"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <motion.div
              animate={{ rotate: isExpanded ? 0 : 180 }}
              transition={springConfig}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8c6352] dark:text-[#b99687]"
            >
              <ChevronUp size={18} />
            </motion.div>
            <span className="truncate pr-1 text-sm font-bold text-[#241008] dark:text-[#fff8f1]">
              {title}
            </span>
          </div>

          <div className="ml-2 flex shrink-0 items-center gap-2.5">
            <div className="flex gap-[3px]" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-3.5 w-[3px] rounded-full transition-colors duration-300 ${
                    i < Math.round((completedCount / totalSteps) * 12)
                      ? 'bg-[#e8551a] dark:bg-[#ff6a2b]'
                      : 'bg-[#e4cabd] dark:bg-[#3a1d12]'
                  }`}
                />
              ))}
            </div>
            <span className="min-w-[28px] text-right font-mono text-xs font-bold text-[#6c4637] dark:text-[#dec5b8]">
              {completedCount}/{totalSteps}
            </span>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={springConfig}
              className="overflow-hidden rounded-t-[20px] border-t border-[#3a1306]/10 bg-white dark:border-[#ffe8d6]/10 dark:bg-[#211009]"
            >
              <div className="space-y-1 p-2">
                {steps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="group flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all hover:bg-[#fdf4eb] active:scale-[0.99] dark:hover:bg-[#2a150d]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {step.isCompleted ? (
                        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8551a] shadow-xs dark:bg-[#ff6a2b]">
                          <Check size={11} strokeWidth={3.5} className="text-[#fff8f1] dark:text-[#1a0a04]" />
                        </div>
                      ) : (
                        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[#3a1306]/25 font-mono text-[10px] font-bold text-[#6c4637] dark:border-[#ff6a2b]/50 dark:text-[#ff834f]">
                          {step.id}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div
                          className={`truncate text-xs sm:text-[13px] font-semibold transition-colors ${
                            step.isCompleted
                              ? 'text-[#6c4637] dark:text-[#b99687]'
                              : 'text-[#241008] dark:text-[#fff8f1]'
                          }`}
                        >
                          {step.title}
                        </div>
                      </div>
                    </div>

                    <div className="ml-2 flex shrink-0 items-center gap-1.5">
                      <span className="hidden sm:inline-block font-mono text-[10px] text-[#8c6352] dark:text-[#9c796b]">
                        {step.detail}
                      </span>
                      {!step.isCompleted && (
                        <ChevronRight size={14} className="text-[#8c6352] dark:text-[#a68476]" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
