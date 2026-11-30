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
  { id: 1, name: 'Alex AI', img: makeAvatarSvg('AX', '#FF6A2B', '#FFF8F1'), active: true },
  { id: 2, name: 'DSA Judge', img: makeAvatarSvg('DJ', '#241008', '#FFB088') },
  { id: 3, name: 'Sys Arch', img: makeAvatarSvg('SA', '#C94410', '#FFF8F1') },
  { id: 4, name: 'Proctor', img: makeAvatarSvg('PG', '#3A1306', '#FF6A2B') },
  { id: 5, name: 'Rubric', img: makeAvatarSvg('RB', '#8A2A06', '#FFF8F1') },
  { id: 6, name: 'Live STT', img: makeAvatarSvg('ST', '#FF834F', '#241008'), active: true },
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
              className="absolute -top-3 -left-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#e8551a] shadow-lg dark:bg-[#ff6a2b]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex items-center gap-[3px]">
                {bars.map((i) => (
                  <motion.div
                    key={i}
                    className="w-[2.5px] rounded-full bg-[#fff8f1] dark:bg-[#1a0a04]"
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
          className="max-w-full cursor-pointer overflow-hidden border border-[#3a1306]/15 bg-[#fffdf9] shadow-sm dark:border-[#ffe8d6]/15 dark:bg-[#1e0e08]"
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
                        className="h-12 w-12 rounded-full border-3 border-[#fff8f1] object-cover shadow-sm dark:border-[#1e0e08]"
                      />
                    </motion.div>
                  ))}
                </div>

                <div className="ml-3 flex items-center gap-1 text-base font-semibold text-[#5b3829] dark:text-[#dec5b8]">
                  <span>+{Math.max(0, users.length - 4)}</span>
                  <IoChevronDown />
                </div>
              </div>
            ) : (
              <motion.div layout className="flex flex-col">
                <div className="flex items-center justify-between border-b border-[#3a1306]/12 bg-[#fdf4eb] px-5 py-3 dark:border-[#ffe8d6]/12 dark:bg-[#2a150d]">
                  <div className="w-7" />
                  <h3 className="m-0 text-sm font-bold text-[#241008] dark:text-[#fff8f1] line-clamp-1">
                    {title}
                  </h3>
                  <button
                    type="button"
                    aria-label="Collapse voice panel"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsOpen(false);
                    }}
                    className="rounded-full bg-[#3a1306]/10 p-1.5 hover:bg-[#3a1306]/20 dark:bg-[#ffe8d6]/15 dark:hover:bg-[#ffe8d6]/25 cursor-pointer"
                  >
                    {closeIcon({
                      className: 'text-[#3a1306] size-4 dark:text-[#fff8f1]',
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
                          className="h-12 w-12 rounded-full border border-[#3a1306]/12 object-cover shadow-xs dark:border-[#ffe8d6]/15"
                        />

                        {user.active && (
                          <motion.div className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-md dark:bg-[#2a150d]">
                            <div className="flex items-center gap-[2px]">
                              {bars.map((i) => (
                                <motion.div
                                  key={i}
                                  className="w-[2px] rounded-full bg-[#e8551a] dark:bg-[#ff6a2b]"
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

                      <span className="w-full truncate px-1 text-center text-xs font-semibold text-[#4e2b1e] dark:text-[#dec5b8]">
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
                    className="w-full rounded-xl bg-[#e8551a] py-2.5 text-sm font-bold text-[#fff8f1] transition hover:bg-[#c94410] active:scale-[0.98] dark:bg-[#ff6a2b] dark:text-[#1a0a04] dark:hover:bg-[#ff834f] cursor-pointer"
                  >
                    {ctaText}
                  </button>
                  <p className="mt-2.5 mb-0 text-center text-xs text-[#7c5343] dark:text-[#a68476]">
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
