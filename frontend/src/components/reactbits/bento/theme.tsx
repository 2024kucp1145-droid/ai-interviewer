import { useEffect, useLayoutEffect } from 'react';

export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

export const THEMES = {
  dark: {
    '--mb-surface': '#1b1b30',
    '--mb-edge': 'rgba(242, 239, 233, 0.11)',
    '--mb-highlight': 'rgba(242, 239, 233, 0.08)',
    '--mb-shadow': '0 3px 12px rgb(0 0 0 / 16%)',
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
    '--mb-surface': '#ffffff',
    '--mb-edge': 'rgba(20, 24, 31, 0.12)',
    '--mb-highlight': 'rgba(255, 255, 255, 0.95)',
    '--mb-shadow': '0 3px 12px rgb(27 29 80 / 4%)',
    '--mb-tile': '#f3f2fc',
    '--mb-tile-edge': 'rgba(20, 24, 31, 0.1)',
    '--mb-tile-highlight': 'rgba(255, 255, 255, 1)',
    '--mb-tile-shadow': '0 4px 10px -5px rgba(20, 24, 31, 0.18)',
    '--mb-well': 'rgba(20, 24, 31, 0.03)',
    '--mb-well-edge': 'rgba(20, 24, 31, 0.08)',
    '--mb-ink': '#191930',
    '--mb-muted': '#56576d',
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

export const TILT = 2;

export const MAGNET = 2;
