'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight } from 'lucide-react';

export interface ContextualAIBarProps {
  defaultExpanded?: boolean;
  placeholder?: string;
  tools?: React.ReactNode[];
  musicIcon: React.ReactNode;
  sparkleIcon: React.ReactNode;
  onSubmitPrompt?: (value: string) => void;
}

export const ContextualAIBar: React.FC<ContextualAIBarProps> = ({
  defaultExpanded = false,
  placeholder = 'Refine interview prompt with AI...',
  tools = [],
  musicIcon,
  sparkleIcon,
  onSubmitPrompt,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [query, setQuery] = useState('');

  const spring = {
    type: 'spring',
    stiffness: 240,
    damping: 20,
    mass: 1.0,
  } as const;

  const submitQuery = () => {
    const trimmed = query.trim();
    if (trimmed) {
      onSubmitPrompt?.(trimmed);
    }
  };

  return (
    <motion.div
      layout
      transition={spring}
      className="relative flex w-full items-center justify-between overflow-hidden rounded-full border border-[#3a1306]/15 bg-[#fffdf9] p-1 shadow-2xs dark:border-[#ffe8d6]/15 dark:bg-[#1a0d07]"
    >
      <motion.div
        layout
        className="flex shrink-0 items-center gap-1 rounded-full bg-[#fdf1e4] p-0.5 dark:bg-[#2a150d]"
      >
        <motion.button
          type="button"
          title="Quick sandbox tools"
          onClick={() => setIsExpanded(false)}
          whileTap={{ scale: 0.92 }}
          className="relative rounded-full p-2 outline-none cursor-pointer"
        >
          {!isExpanded && (
            <motion.div
              layoutId="ctx-active-pill"
              transition={spring}
              className="absolute inset-0 rounded-full bg-white shadow-2xs dark:bg-[#3a1d12]"
            />
          )}
          <div className="relative z-10 text-[#241008] dark:text-[#fff8f1]">{musicIcon}</div>
        </motion.button>

        <motion.button
          type="button"
          title="Custom AI rubric prompt"
          onClick={() => setIsExpanded(true)}
          whileTap={{ scale: 0.92 }}
          className="relative rounded-full p-2 outline-none cursor-pointer"
        >
          {isExpanded && (
            <motion.div
              layoutId="ctx-active-pill"
              transition={spring}
              className="absolute inset-0 rounded-full bg-[#e8551a] shadow-2xs dark:bg-[#ff6a2b]"
            />
          )}
          <div
            className={`relative z-10 ${
              isExpanded
                ? 'text-[#fff8f1] dark:text-[#1a0a04]'
                : 'text-[#c94410] dark:text-[#ff834f]'
            }`}
          >
            {sparkleIcon}
          </div>
        </motion.button>
      </motion.div>

      <AnimatePresence mode="popLayout" initial={false}>
        {!isExpanded ? (
          <motion.div
            key="tools"
            initial={{ opacity: 0, filter: 'blur(4px)', x: 16 }}
            animate={{ opacity: 1, filter: 'blur(0px)', x: 0 }}
            exit={{ opacity: 0, filter: 'blur(4px)', x: 20 }}
            transition={spring}
            className="flex flex-1 items-center justify-end gap-2 px-3"
          >
            {tools.map((tool, index) => (
              <ToolIcon key={index}>{tool}</ToolIcon>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="input"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={spring}
            className="flex flex-1 items-center gap-1.5 pl-3 pr-1"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitQuery();
              }}
              placeholder={placeholder}
              className="w-full flex-1 border-none bg-transparent text-xs font-medium text-[#241008] placeholder:text-[#8c6352] outline-none dark:text-[#fff8f1] dark:placeholder:text-[#9c796b]"
            />

            <motion.button
              type="button"
              aria-label="Apply AI prompt"
              onClick={submitQuery}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={spring}
              className="shrink-0 rounded-full bg-[#e8551a] p-1.5 text-[#fff8f1] shadow-2xs hover:bg-[#c94410] dark:bg-[#ff6a2b] dark:text-[#1a0a04] dark:hover:bg-[#ff834f] cursor-pointer"
            >
              <ArrowRight size={15} strokeWidth={2.5} />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const ToolIcon = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    whileHover={{ scale: 1.04 }}
    whileTap={{ scale: 0.94 }}
    transition={{
      type: 'spring',
      stiffness: 300,
      damping: 26,
      mass: 1.1,
    }}
    className="cursor-pointer text-[#241008] dark:text-[#fff8f1]"
  >
    {children}
  </motion.div>
);
