import { useEffect, useLayoutEffect } from 'react';

export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

export const THEMES = {
  dark: {
    '--mb-surface': 'var(--surface)',
    '--mb-edge': 'var(--border)',
    '--mb-highlight': 'rgba(255, 255, 255, 0.04)',
    '--mb-shadow': '0 1px 2px rgba(0, 0, 0, 0.28)',
    '--mb-tile': 'var(--surface-subtle)',
    '--mb-tile-edge': 'var(--border)',
    '--mb-tile-highlight': 'rgba(255, 255, 255, 0.05)',
    '--mb-tile-shadow': 'none',
    '--mb-well': 'var(--bg)',
    '--mb-well-edge': 'var(--border)',
    '--mb-ink': 'var(--text)',
    '--mb-muted': 'var(--muted)',
    '--mb-faint': 'rgba(243, 242, 238, 0.35)',
    '--mb-line': 'var(--border)',
    '--mb-secondary': 'var(--muted)',
    '--mb-secondary-ink': 'var(--bg)',
    '--mb-cursor-stroke': 'var(--bg)',
    '--mb-ring': 'var(--bg)',
    '--mb-focus': 'rgba(178, 227, 188, 0.5)',
    '--mb-glow-alpha': 0,
    '--mb-spot-alpha': 0,
  },
  light: {
    '--mb-surface': 'var(--surface)',
    '--mb-edge': 'var(--border)',
    '--mb-highlight': 'rgba(255, 255, 255, 0.8)',
    '--mb-shadow': '0 1px 2px rgba(25, 47, 41, 0.05)',
    '--mb-tile': 'var(--surface-subtle)',
    '--mb-tile-edge': 'var(--border)',
    '--mb-tile-highlight': '#ffffff',
    '--mb-tile-shadow': 'none',
    '--mb-well': 'var(--bg)',
    '--mb-well-edge': 'var(--border)',
    '--mb-ink': 'var(--text)',
    '--mb-muted': 'var(--muted)',
    '--mb-faint': 'rgba(25, 47, 41, 0.28)',
    '--mb-line': 'var(--border)',
    '--mb-secondary': 'var(--muted)',
    '--mb-secondary-ink': '#ffffff',
    '--mb-cursor-stroke': '#ffffff',
    '--mb-ring': '#ffffff',
    '--mb-focus': 'rgba(20, 96, 71, 0.45)',
    '--mb-glow-alpha': 0,
    '--mb-spot-alpha': 0,
  },
} as const;

export const INK: Record<'dark' | 'light', [number, number, number]> = {
  dark: [31, 135, 95],
  light: [31, 135, 95],
};

export const MIN_CELL = 150;

export const STAGGER = 55;

export const TILT = 0;

export const MAGNET = 0;
