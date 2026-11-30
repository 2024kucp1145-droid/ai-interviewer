'use client';

import React, { useState, type FC } from 'react';
import { motion, AnimatePresence, MotionConfig, type Transition } from 'motion/react';
import { ChevronDown, Sparkles, ShieldCheck, Cpu, Webhook } from 'lucide-react';

export interface SplitFaqItem {
  id: number;
  title: string;
  icon: React.ReactNode;
  content: string;
}

const DEFAULT_FAQ_ITEMS: SplitFaqItem[] = [
  {
    id: 1,
    title: 'How quickly can our team launch live interviews?',
    icon: <Sparkles size={17} className="text-[#e8551a] dark:text-[#ff6a2b]" />,
    content:
      'Pick any of our 4,111+ LeetCode tracks or paste your job description to generate a voice + IDE interview link in under 60 seconds. Every workspace starts with 10 free rounds and no credit card required.',
  },
  {
    id: 2,
    title: 'How does RoundOne prevent AI score hallucinations?',
    icon: <ShieldCheck size={17} className="text-[#e8551a] dark:text-[#ff6a2b]" />,
    content:
      'Our anti-hallucination verifier cross-checks every scorecard claim against exact candidate transcript turns and real code execution output before generating the final 0–100 dossier.',
  },
  {
    id: 3,
    title: 'Do credits expire on Pay-As-You-Go?',
    icon: <Cpu size={17} className="text-[#e8551a] dark:text-[#ff6a2b]" />,
    content:
      'Never. Pay-As-You-Go credits ($0.50 / round) roll over indefinitely with zero monthly commitment or auto-renewal traps.',
  },
  {
    id: 4,
    title: 'Can we integrate custom JDs and ATS webhooks?',
    icon: <Webhook size={17} className="text-[#e8551a] dark:text-[#ff6a2b]" />,
    content:
      'Yes — define custom hidden edge-case suites in JS, Python, C++, Java, or SQL, host a branded careers portal, and stream HMAC-SHA256 signed webhook events directly into your ATS.',
  },
];

const springTransition: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 42,
  mass: 0.9,
};

const AccordionRow: FC<{
  item: SplitFaqItem;
  index: number;
  total: number;
  openIndex: number;
  setOpenId: (id: number | null) => void;
}> = ({ item, index, total, openIndex, setOpenId }) => {
  const isOpen = index === openIndex;
  const isFirst = index === 0;
  const isLast = index === total - 1;
  const isBeforeOpen = index === openIndex - 1;
  const isAfterOpen = index === openIndex + 1;
  const isAlone = (isAfterOpen && isLast) || (isBeforeOpen && isFirst);

  let topRadius = 0;
  let bottomRadius = 0;

  if (isOpen || isAlone) {
    topRadius = 18;
    bottomRadius = 18;
  } else if (isBeforeOpen) {
    bottomRadius = 18;
    if (isFirst) topRadius = 18;
  } else if (isAfterOpen) {
    topRadius = 18;
    if (isLast) bottomRadius = 18;
  } else {
    if (isFirst) topRadius = 18;
    if (isLast) bottomRadius = 18;
  }

  return (
    <MotionConfig transition={springTransition}>
      <motion.li layout className="list-none">
        <motion.div
          animate={{
            borderTopLeftRadius: topRadius,
            borderTopRightRadius: topRadius,
            borderBottomLeftRadius: bottomRadius,
            borderBottomRightRadius: bottomRadius,
          }}
          className="overflow-hidden border border-[#3a1306]/12 bg-[#fffdf9] will-change-transform shadow-[inset_0_0_2px_2px_rgba(255,255,255,0.9)] dark:border-[#ffe8d6]/12 dark:bg-[#1e0e08] dark:shadow-none"
          style={{
            borderTopWidth: isFirst || isAfterOpen || isOpen ? '1px' : '0px',
            borderBottomWidth: isLast || isBeforeOpen || isOpen ? '1px' : '0px',
            marginBlock: isOpen ? '10px' : '0px',
          }}
        >
          <button
            type="button"
            onClick={() => setOpenId(isOpen ? null : item.id)}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-[#fdf4eb]/70 dark:hover:bg-[#2a150d]/60"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e8551a]/20 bg-[#ffefe5] dark:border-[#ff6a2b]/25 dark:bg-[#ff6a2b]/12">
                {item.icon}
              </span>
              <span className="text-sm font-bold text-[#241008] md:text-[15px] dark:text-[#fff8f1]">
                {item.title}
              </span>
            </div>
            <motion.div animate={{ rotate: isOpen ? 180 : 0 }} className="shrink-0 pl-2">
              <ChevronDown className="size-4 text-[#7c5343] dark:text-[#b99687]" />
            </motion.div>
          </button>

          <AnimatePresence initial={false}>
            {isOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                className="overflow-hidden"
              >
                <div className="border-t border-[#3a1306]/08 px-4 pt-2.5 pb-4 text-xs sm:text-sm leading-relaxed text-[#4e2b1e] dark:border-[#ffe8d6]/08 dark:text-[#dec5b8]">
                  {item.content}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.li>
    </MotionConfig>
  );
};

export const CardSplitAccordion: React.FC<{ items?: SplitFaqItem[] }> = ({
  items = DEFAULT_FAQ_ITEMS,
}) => {
  const [openId, setOpenId] = useState<number | null>(1);
  const openIndex = items.findIndex((item) => item.id === openId);

  return (
    <div className="tw-reset-scope mx-auto mt-10 w-full max-w-2xl text-left">
      <div className="mb-4 text-center">
        <span className="font-mono text-[10px] font-bold tracking-widest text-[#e8551a] dark:text-[#ff834f] uppercase">
          Common Questions
        </span>
      </div>
      <ul className="m-0 flex flex-col p-0">
        {items.map((item, idx) => (
          <AccordionRow
            key={item.id}
            item={item}
            index={idx}
            total={items.length}
            openIndex={openIndex}
            setOpenId={setOpenId}
          />
        ))}
      </ul>
    </div>
  );
};
