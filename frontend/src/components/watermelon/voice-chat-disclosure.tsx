'use client';

import React, { useState, type ReactNode } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { IoChevronDown } from 'react-icons/io5';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';

export interface User {
  id: number;
  name: string;
  img: string;
  active?: boolean;
}

type IconRenderer = (props?: any) => ReactNode;

interface VoiceChatDisclosureProps {
  users?: User[];
  title?: string;
  ctaText?: string;
  helperText?: string;
  closeIcon?: IconRenderer;
  onCtaClick?: () => void;
}

function makeAvatarSvg(initials: string, bg: string, fg: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="32" font-weight="700" fill="${fg}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const DEFAULT_USERS: User[] = [
  { id: 1, name: 'Alex AI', img: makeAvatarSvg('AX', '#059669', '#FFFFFF'), active: true },
  { id: 2, name: 'DSA Judge', img: makeAvatarSvg('DJ', '#0F172A', '#34D399') },
  { id: 3, name: 'Sys Arch', img: makeAvatarSvg('SA', '#047857', '#ECFDF5') },
  { id: 4, name: 'Proctor', img: makeAvatarSvg('PG', '#18181B', '#10B981') },
  { id: 5, name: 'Rubric', img: makeAvatarSvg('RB', '#065F46', '#FFFFFF') },
  { id: 6, name: 'Live STT', img: makeAvatarSvg('ST', '#10B981', '#031B14'), active: true },
];

export const VoiceChatDisclosure: React.FC<VoiceChatDisclosureProps> = ({
  users = DEFAULT_USERS,
  title = 'AI Voice Panel',
  ctaText = 'Start Live Screen',
  helperText = 'Mic streams at 380ms latency.',
  closeIcon = (props) => (
    <HugeiconsIcon icon={Cancel01Icon} size={20} strokeWidth={2} {...props} />
  ),
  onCtaClick,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const bars = [0, 1, 2, 3];

  return (
    <MotionConfig transition={{ type: 'spring', bounce: 0, visualDuration: 0.32 }}>
      <motion.div layout className="relative inline-block max-w-full">
        <AnimatePresence mode="popLayout">
          {!isOpen && (
            <motion.div
              layout="position"
              className="absolute -top-3 -left-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 shadow-lg dark:bg-emerald-500"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex items-center gap-[3px]">
                {bars.map((i) => (
                  <motion.div
                    key={i}
                    className="w-[2.5px] rounded-full bg-white dark:bg-zinc-950"
                    initial={{ height: 6 }}
                    animate={{ height: [3, 14, 6] }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: i * 0.15,
                    }}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          layout
          role="button"
          tabIndex={0}
          aria-expanded={isOpen}
          onClick={() => !isOpen && setIsOpen(true)}
          onKeyDown={(e) => {
            if (!isOpen && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              setIsOpen(true);
            }
          }}
          className="max-w-full cursor-pointer overflow-hidden border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900"
          style={{
            width: isOpen ? 'min(320px, 100%)' : 264,
            height: isOpen ? 'auto' : 84,
            borderRadius: isOpen ? 24 : 42,
          }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {!isOpen ? (
              <div className="flex h-[84px] items-center justify-between px-5">
                <div className="flex -space-x-3">
                  {users.slice(0, 4).map((user, idx) => (
                    <motion.div
                      key={user.id}
                      layoutId={`avatar-${user.id}`}
                      style={{ zIndex: 10 - idx }}
                    >
                      <motion.img
                        layoutId={`avatar-img-${user.id}`}
                        src={user.img}
                        alt={user.name}
                        className="h-12 w-12 rounded-full border-3 border-white object-cover shadow-sm dark:border-zinc-900"
                      />
                    </motion.div>
                  ))}
                </div>

                <div className="ml-3 flex items-center gap-1 text-base font-semibold text-slate-600 dark:text-zinc-300">
                  <span>+{Math.max(0, users.length - 4)}</span>
                  <IoChevronDown />
                </div>
              </div>
            ) : (
              <motion.div layout className="flex flex-col">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-white/10 dark:bg-zinc-800/80">
                  <div className="w-7" />
                  <h3 className="m-0 text-sm font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1">
                    {title}
                  </h3>
                  <button
                    type="button"
                    aria-label="Collapse voice panel"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsOpen(false);
                    }}
                    className="rounded-full bg-slate-200/80 p-1.5 hover:bg-slate-300/70 dark:bg-zinc-700 dark:hover:bg-zinc-600 cursor-pointer"
                  >
                    {closeIcon({
                      className: 'text-slate-700 size-4 dark:text-zinc-200',
                    })}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-y-5 px-4 py-5">
                  {users.map((user) => (
                    <motion.div
                      key={user.id}
                      layoutId={`avatar-${user.id}`}
                      className="relative flex flex-col items-center gap-1.5"
                    >
                      <div className="relative">
                        <motion.img
                          layoutId={`avatar-img-${user.id}`}
                          src={user.img}
                          alt={user.name}
                          className="h-12 w-12 rounded-full border border-slate-200 object-cover shadow-xs dark:border-white/10"
                        />

                        {user.active && (
                          <motion.div className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-md dark:bg-zinc-800">
                            <div className="flex items-center gap-[2px]">
                              {bars.map((i) => (
                                <motion.div
                                  key={i}
                                  className="w-[2px] rounded-full bg-emerald-600 dark:bg-emerald-400"
                                  animate={{ height: [2, 10, 5] }}
                                  transition={{
                                    duration: 1,
                                    repeat: Infinity,
                                    delay: i * 0.2,
                                  }}
                                />
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </div>

                      <span className="w-full truncate px-1 text-center text-xs font-semibold text-slate-700 dark:text-zinc-300">
                        {user.name}
                      </span>
                    </motion.div>
                  ))}
                </div>

                <div className="px-4 pb-5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCtaClick?.();
                    }}
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 active:scale-[0.98] dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 cursor-pointer"
                  >
                    {ctaText}
                  </button>
                  <p className="mt-2.5 mb-0 text-center text-xs text-slate-500 dark:text-zinc-400">
                    {helperText}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
};
