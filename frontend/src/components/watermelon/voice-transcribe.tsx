'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  TbMessageFilled,
  TbPlayerPauseFilled,
  TbPlayerPlayFilled,
} from 'react-icons/tb';

interface VoiceMessageProps {
  duration: number;
  transcription: string;
  waveformHeights?: number[];
  className?: string;
  defaultShowTranscription?: boolean;
  inlineTranscription?: boolean;
}

const DEFAULT_WAVEFORM = [
  8, 12, 16, 12, 10, 18, 24, 16, 14, 20, 12, 16, 22, 18, 14, 10, 16, 24, 18, 14,
  12, 10, 8, 12, 16, 14, 10,
];

export const TranscribeVoiceMessage: React.FC<VoiceMessageProps> = ({
  duration: initialDuration,
  transcription,
  waveformHeights = DEFAULT_WAVEFORM,
  className = '',
  defaultShowTranscription = false,
  inlineTranscription = true,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showTranscription, setShowTranscription] = useState(defaultShowTranscription);

  useEffect(() => {
    setCurrentTime(0);
    setIsPlaying(false);
  }, [transcription]);

  useEffect(() => {
    if (!isPlaying) return;

    let frameId: number;
    const startTime = performance.now() - currentTime * 1000;

    const tick = (now: number) => {
      const nextTime = (now - startTime) / 1000;
      if (nextTime >= initialDuration) {
        setCurrentTime(initialDuration);
        setIsPlaying(false);
      } else {
        setCurrentTime(nextTime);
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frameId);
  }, [isPlaying, initialDuration, currentTime]);

  const handlePlayToggle = () => {
    if (currentTime >= initialDuration) setCurrentTime(0);
    setIsPlaying(!isPlaying);
    if (!showTranscription) setShowTranscription(true);
  };

  const remainingTime = Math.max(0, Math.ceil(initialDuration - currentTime));
  const progressPercent = initialDuration > 0 ? Math.min(1, currentTime / initialDuration) : 1;

  const words = transcription.split(' ');
  const totalChars = transcription.length;
  const isDone = currentTime >= initialDuration || currentTime === 0;
  const revealedCount = isDone ? totalChars : Math.floor(progressPercent * totalChars);

  const renderAnimatedWords = () => {
    let globalIndex = 0;
    return words.map((word, wIdx) => {
      const wordChars = word.split('');
      const wordNode = (
        <span key={wIdx} className="mr-[0.25em] inline-flex whitespace-nowrap">
          {wordChars.map((char, cIdx) => {
            const isRevealed = globalIndex < revealedCount;
            globalIndex++;
            return (
              <motion.span
                key={cIdx}
                initial={false}
                animate={{ opacity: isRevealed ? 1 : 0.28 }}
                transition={{ ease: 'easeOut', duration: 0.1 }}
                className="inline-block"
              >
                {char}
              </motion.span>
            );
          })}
        </span>
      );
      globalIndex++;
      return wordNode;
    });
  };

  return (
    <div className={`flex w-full flex-col items-stretch justify-center antialiased select-none ${className}`}>
      <div className="relative flex w-full flex-wrap items-center gap-2.5 sm:gap-3">
        {/* Transcription Icon Toggle */}
        <button
          type="button"
          title="Toggle live transcript"
          onClick={() => setShowTranscription(!showTranscription)}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-200 cursor-pointer ${
            showTranscription
              ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
          }`}
        >
          <TbMessageFilled size={18} />
        </button>

        {/* Main Player Pill */}
        <div className="flex flex-1 min-w-0 items-center justify-between gap-2.5 rounded-full border border-slate-200 bg-white px-3 py-2 shadow-2xs dark:border-white/10 dark:bg-zinc-800">
          <button
            type="button"
            aria-label={isPlaying ? 'Pause AI voice' : 'Play AI voice'}
            onClick={handlePlayToggle}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition active:scale-90 dark:bg-emerald-500 dark:text-zinc-950 cursor-pointer"
          >
            {isPlaying ? (
              <TbPlayerPauseFilled size={15} />
            ) : (
              <TbPlayerPlayFilled size={15} className="ml-0.5" />
            )}
          </button>

          {/* Waveform */}
          <div className="relative flex h-7 flex-1 items-center justify-center gap-[2.5px] overflow-hidden">
            {waveformHeights.map((h, i) => (
              <motion.div
                key={`bg-${i}`}
                initial={{ height: h * 0.7 }}
                animate={{ height: h }}
                transition={{ duration: 0.1 }}
                className="w-[2.5px] shrink-0 rounded-full bg-slate-300 dark:bg-zinc-600"
              />
            ))}

            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center gap-[2.5px]"
              style={{
                clipPath: `inset(0 ${100 - progressPercent * 100}% 0 0)`,
              }}
            >
              {waveformHeights.map((h, i) => (
                <motion.div
                  key={`fg-${i}`}
                  initial={{ height: h * 0.7 }}
                  animate={{ height: h }}
                  transition={{ duration: 0.1 }}
                  className="w-[2.5px] shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400"
                />
              ))}
            </div>
          </div>

          {/* Timer */}
          <div className="relative flex h-5 w-7 shrink-0 items-center justify-end font-mono text-xs font-bold text-slate-500 dark:text-zinc-400">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={remainingTime}
                initial={{ y: -8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 8, opacity: 0 }}
                transition={{ type: 'spring', bounce: 0.3, duration: 0.45 }}
                className="inline-block tabular-nums"
              >
                {remainingTime}
              </motion.span>
            </AnimatePresence>
            <span>s</span>
          </div>
        </div>
      </div>

      {/* Inline Clean Transcript Reveal (prevents clipping inside cards) */}
      <AnimatePresence>
        {showTranscription && inlineTranscription && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 10 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-white/10 dark:bg-zinc-900/90"
          >
            <p className="m-0 flex flex-wrap text-xs leading-relaxed font-medium text-zinc-900 dark:text-zinc-100">
              {renderAnimatedWords()}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
