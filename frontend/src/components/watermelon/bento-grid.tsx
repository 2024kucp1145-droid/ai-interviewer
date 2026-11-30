'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Shield01Icon, LockKeyIcon } from '@hugeicons/core-free-icons';
import { Code2, Mic, FileCheck2, Sparkles } from 'lucide-react';

const specularCardClass = [
  'group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 lg:p-6 duration-300 antialiased',
  'bg-[#fffdf9] border border-[#3a1306]/10',
  'shadow-[inset_0_0_2px_2px_rgba(255,255,255,1),inset_0_0_0_1px_rgba(58,19,6,0.06),0px_1px_2px_-1px_rgba(36,16,8,0.06),0px_4px_12px_-4px_rgba(36,16,8,0.06)]',
  'dark:bg-[#1e0e08] dark:border-[#ffe8d6]/10',
  'dark:shadow-[inset_0_0_2px_2px_rgba(255,248,241,0.03),inset_0_0_0_1px_rgba(255,232,214,0.06),0px_1px_2px_-1px_rgba(0,0,0,0.5),0px_8px_20px_-6px_rgba(0,0,0,0.45)]',
].join(' ');

const waveBars = [10, 22, 16, 28, 14, 24, 18, 26, 12, 20, 15, 25];

export const WatermelonBentoGrid: React.FC = () => {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <div className="tw-reset-scope mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3 text-left">
      {/* Card 1 (Wide): Live Voice AI */}
      <motion.div
        onMouseEnter={() => setHovered(1)}
        onMouseLeave={() => setHovered(null)}
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className={`${specularCardClass} lg:col-span-2`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-md">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#ffefe5] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#c94410] dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] uppercase">
              <Mic size={11} /> Live Voice AI &middot; 380ms
            </div>
            <h3 className="m-0 text-lg font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
              Natural follow-ups tuned to every line written
            </h3>
            <p className="mt-1.5 mb-0 text-xs sm:text-sm leading-relaxed text-[#5b3829] dark:text-[#c9aba0]">
              Alex hears explanations aloud, reads live AST diffs in real time, and asks adaptive complexity &amp; sharding probes instead of static scripted questions.
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#3a1306]/10 bg-[#fdf4eb] px-2.5 py-1 font-mono text-[11px] font-bold text-[#241008] dark:border-[#ffe8d6]/12 dark:bg-[#140905] dark:text-[#fff8f1]">
            <Sparkles size={12} className="text-[#e8551a] dark:text-[#ff6a2b]" /> Gemini 3
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#3a1306]/10 bg-[#fdf4eb]/85 px-4 py-3 dark:border-[#ffe8d6]/10 dark:bg-[#140905]/90">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {waveBars.map((h, i) => (
              <motion.span
                key={i}
                animate={{
                  height: hovered === 1 ? [h * 0.65, h, h * 0.7] : h * 0.75,
                }}
                transition={{
                  duration: 0.7,
                  repeat: hovered === 1 ? Infinity : 0,
                  repeatType: 'reverse',
                  delay: i * 0.05,
                }}
                className="block w-1 rounded-full bg-[#e8551a] dark:bg-[#ff6a2b]"
                style={{ height: h * 0.75 }}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] font-medium text-[#4e2b1e] dark:text-[#dec5b8]">
            &ldquo;How would you shard hot keys under 50k RPS?&rdquo;
          </span>
        </div>
      </motion.div>

      {/* Card 2 (Compact): Vision Anti-Cheat */}
      <motion.div
        onMouseEnter={() => setHovered(2)}
        onMouseLeave={() => setHovered(null)}
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className={specularCardClass}
      >
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#ffefe5] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#c94410] dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] uppercase">
            Vision Lock &middot; 99.8%
          </div>
          <h3 className="m-0 text-lg font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
            Zero-Paste Proctoring
          </h3>
          <p className="mt-1.5 mb-0 text-xs sm:text-sm leading-relaxed text-[#5b3829] dark:text-[#c9aba0]">
            Continuous gaze lock, multi-face detection, tab tracking, and clipboard guard protect round integrity.
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl border border-[#3a1306]/10 bg-[#fdf4eb]/85 px-4 py-3 dark:border-[#ffe8d6]/10 dark:bg-[#140905]/90">
          <div className="flex items-center gap-2.5 text-[#e8551a] dark:text-[#ff6a2b]">
            <HugeiconsIcon icon={Shield01Icon} size={22} strokeWidth={1.8} />
            <HugeiconsIcon icon={LockKeyIcon} size={20} strokeWidth={1.8} />
          </div>
          <span className="font-mono text-xs font-bold text-[#241008] dark:text-[#fff8f1]">
            0 Pastes &middot; Clean
          </span>
        </div>
      </motion.div>

      {/* Card 3 (Compact): Blind Code Judge */}
      <motion.div
        onMouseEnter={() => setHovered(3)}
        onMouseLeave={() => setHovered(null)}
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className={specularCardClass}
      >
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#ffefe5] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#c94410] dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] uppercase">
            <Code2 size={11} /> Blind Judge
          </div>
          <h3 className="m-0 text-lg font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
            Real Multi-Lang Execution
          </h3>
          <p className="mt-1.5 mb-0 text-xs sm:text-sm leading-relaxed text-[#5b3829] dark:text-[#c9aba0]">
            Compile &amp; score solutions across public + hidden edge suites across 4,111+ LeetCode problems.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-1.5">
          {['Node.js', 'Python 3', 'C++20', 'Java', 'SQL'].map((lang) => (
            <span
              key={lang}
              className="rounded-lg border border-[#3a1306]/10 bg-[#fdf4eb] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#4e2b1e] dark:border-[#ffe8d6]/12 dark:bg-[#140905] dark:text-[#dec5b8]"
            >
              {lang}
            </span>
          ))}
        </div>
      </motion.div>

      {/* Card 4 (Wide): Verified Scorecards */}
      <motion.div
        onMouseEnter={() => setHovered(4)}
        onMouseLeave={() => setHovered(null)}
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className={`${specularCardClass} lg:col-span-2`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-md">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#ffefe5] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#c94410] dark:bg-[#ff6a2b]/15 dark:text-[#ffb088] uppercase">
              <FileCheck2 size={11} /> 30-Sec Scorecard
            </div>
            <h3 className="m-0 text-lg font-bold tracking-tight text-[#241008] dark:text-[#fff8f1]">
              Quote-backed hiring dossiers with zero hallucination
            </h3>
            <p className="mt-1.5 mb-0 text-xs sm:text-sm leading-relaxed text-[#5b3829] dark:text-[#c9aba0]">
              Every rubric point cites verbatim audio quotes &amp; actual execution traces, exported as clean PDF or signed HMAC webhooks.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#e8551a]/25 bg-[#ffefe5] px-3 py-1.5 font-mono text-xs font-bold text-[#8a2a06] dark:border-[#ff6a2b]/30 dark:bg-[#ff6a2b]/15 dark:text-[#ffb088]">
            94 / 100 &middot; Strong Hire
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-xl border border-[#3a1306]/10 bg-[#fdf4eb]/85 p-3 dark:border-[#ffe8d6]/10 dark:bg-[#140905]/90">
          <div>
            <div className="font-mono text-[10px] text-[#7c5343] dark:text-[#a68476]">HIDDEN SUITES</div>
            <div className="font-mono text-sm font-extrabold text-[#e8551a] dark:text-[#ff6a2b]">12 / 12</div>
          </div>
          <div>
            <div className="font-mono text-[10px] text-[#7c5343] dark:text-[#a68476]">AUDIO QUOTES</div>
            <div className="font-mono text-sm font-extrabold text-[#241008] dark:text-[#fff8f1]">100% Verified</div>
          </div>
          <div>
            <div className="font-mono text-[10px] text-[#7c5343] dark:text-[#a68476]">TURNAROUND</div>
            <div className="font-mono text-sm font-extrabold text-[#241008] dark:text-[#fff8f1]">28 Seconds</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
