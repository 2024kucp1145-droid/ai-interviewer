import { useEffect, useLayoutEffect } from 'react';

export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

export const THEMES = {
  dark: {
    '--mb-surface': 'var(--surface)',
    '--mb-edge': 'rgba(252, 246, 223, 0.11)',
    '--mb-highlight': 'rgba(252, 246, 223, 0.08)',
    '--mb-shadow': '0 3px 12px rgb(0 0 0 / 16%)',
    '--mb-tile': 'linear-gradient(180deg, var(--surface-subtle), var(--surface))',
    '--mb-tile-edge': 'rgba(252, 246, 223, 0.1)',
    '--mb-tile-highlight': 'rgba(252, 246, 223, 0.12)',
    '--mb-tile-shadow': '0 4px 10px -4px rgba(0, 0, 0, 0.7)',
    '--mb-well': 'rgba(252, 246, 223, 0.035)',
    '--mb-well-edge': 'rgba(252, 246, 223, 0.08)',
    '--mb-ink': 'var(--text)',
    '--mb-muted': 'rgba(252, 246, 223, 0.64)',
    '--mb-faint': 'rgba(252, 246, 223, 0.3)',
    '--mb-line': 'rgba(252, 246, 223, 0.12)',
    '--mb-secondary': 'var(--muted)',
    '--mb-secondary-ink': 'var(--bg)',
    '--mb-cursor-stroke': 'rgba(20, 39, 32, 0.9)',
    '--mb-ring': 'rgba(20, 39, 32, 0.85)',
    '--mb-focus': 'rgba(178, 227, 188, 0.55)',
    '--mb-glow-alpha': 0.85,
    '--mb-spot-alpha': 0.085,
  },
  light: {
    '--mb-surface': 'var(--surface)',
    '--mb-edge': 'rgba(25, 47, 41, 0.12)',
    '--mb-highlight': 'rgba(255, 255, 255, 0.95)',
    '--mb-shadow': '0 3px 12px rgb(25 47 41 / 4%)',
    '--mb-tile': 'var(--surface-subtle)',
    '--mb-tile-edge': 'rgba(25, 47, 41, 0.1)',
    '--mb-tile-highlight': 'rgba(255, 255, 255, 1)',
    '--mb-tile-shadow': '0 4px 10px -5px rgba(25, 47, 41, 0.18)',
    '--mb-well': 'rgba(25, 47, 41, 0.03)',
    '--mb-well-edge': 'rgba(25, 47, 41, 0.08)',
    '--mb-ink': 'var(--text)',
    '--mb-muted': 'var(--muted)',
    '--mb-faint': 'rgba(25, 47, 41, 0.28)',
    '--mb-line': 'rgba(25, 47, 41, 0.1)',
    '--mb-secondary': 'var(--muted)',
    '--mb-secondary-ink': 'var(--surface)',
    '--mb-cursor-stroke': 'var(--surface)',
    '--mb-ring': 'var(--surface)',
    '--mb-focus': 'rgba(20, 96, 71, 0.45)',
    '--mb-glow-alpha': 0.65,
    '--mb-spot-alpha': 0.055,
  },
} as const;

export const INK: Record<'dark' | 'light', [number, number, number]> = {
  dark: [31, 135, 95],
  light: [31, 135, 95],
};

export const MIN_CELL = 150;

export const STAGGER = 80;

export const TILT = 2;

export const MAGNET = 2;
