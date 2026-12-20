import { useEffect, useLayoutEffect } from 'react';

export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

export const THEMES = {
  dark: {
    '--mb-surface': 'linear-gradient(180deg, #181c24 0%, #11141a 100%)',
    '--mb-edge': 'rgba(242, 239, 233, 0.11)',
    '--mb-highlight': 'rgba(242, 239, 233, 0.08)',
    '--mb-shadow': '0 24px 48px -28px rgba(0, 0, 0, 0.85), 0 8px 18px -12px rgba(0, 0, 0, 0.6)',
    '--mb-tile': 'linear-gradient(180deg, #252b36 0%, #1a1f28 100%)',
    '--mb-tile-edge': 'rgba(242, 239, 233, 0.1)',
    '--mb-tile-highlight': 'rgba(242, 239, 233, 0.12)',
    '--mb-tile-shadow': '0 4px 10px -4px rgba(0, 0, 0, 0.7)',
    '--mb-well': 'rgba(242, 239, 233, 0.035)',
    '--mb-well-edge': 'rgba(242, 239, 233, 0.08)',
    '--mb-ink': '#F2EFE9',
    '--mb-muted': 'rgba(242, 239, 233, 0.64)',
    '--mb-faint': 'rgba(242, 239, 233, 0.3)',
    '--mb-line': 'rgba(242, 239, 233, 0.12)',
    '--mb-secondary': '#9CA5B4',
    '--mb-secondary-ink': '#111419',
    '--mb-cursor-stroke': 'rgba(17, 20, 25, 0.9)',
    '--mb-ring': 'rgba(17, 20, 25, 0.85)',
    '--mb-focus': 'rgba(168, 177, 245, 0.55)',
    '--mb-glow-alpha': 0.85,
    '--mb-spot-alpha': 0.085,
  },
  light: {
    '--mb-surface': 'linear-gradient(180deg, #FFFDF9 0%, #F7F4ED 100%)',
    '--mb-edge': 'rgba(20, 24, 31, 0.12)',
    '--mb-highlight': 'rgba(255, 255, 255, 0.95)',
    '--mb-shadow':
      '0 18px 40px -28px rgba(20, 24, 31, 0.24), 0 6px 14px -10px rgba(20, 24, 31, 0.1)',
    '--mb-tile': 'linear-gradient(180deg, #FFFDF9 0%, #EFEAE0 100%)',
    '--mb-tile-edge': 'rgba(20, 24, 31, 0.1)',
    '--mb-tile-highlight': 'rgba(255, 255, 255, 1)',
    '--mb-tile-shadow': '0 4px 10px -5px rgba(20, 24, 31, 0.18)',
    '--mb-well': 'rgba(20, 24, 31, 0.03)',
    '--mb-well-edge': 'rgba(20, 24, 31, 0.08)',
    '--mb-ink': '#14181F',
    '--mb-muted': '#525B69',
    '--mb-faint': 'rgba(20, 24, 31, 0.28)',
    '--mb-line': 'rgba(20, 24, 31, 0.1)',
    '--mb-secondary': '#636D7D',
    '--mb-secondary-ink': '#FFFDF9',
    '--mb-cursor-stroke': '#FFFDF9',
    '--mb-ring': '#FFFDF9',
    '--mb-focus': 'rgba(82, 77, 147, 0.45)',
    '--mb-glow-alpha': 0.65,
    '--mb-spot-alpha': 0.055,
  },
} as const;

export const INK: Record<'dark' | 'light', [number, number, number]> = {
  dark: [168, 177, 245],
  light: [82, 77, 147],
};

export const MIN_CELL = 150;

export const STAGGER = 80;

export const TILT = 6;

export const MAGNET = 6;
