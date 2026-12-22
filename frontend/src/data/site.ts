import type { PendulumOptions } from '@/lib/pendulum/engine';
import type { FontKey } from '@/data/fonts';

/**
 * FlexHire Pendulum Hero configuration.
 * Preserves the exact Pendulum colours, swing physics and proportions with AI interviewer copy.
 */
export type Site = PendulumOptions & {
  title: string;
  description: string;
  brand: string;
  brandSub: string;
  cta: { label: string; href: string };
  tagline: string;
  link: { label: string; href: string };
  font: FontKey;
};

export const SITE: Site = {
  title: 'FlexHire | AI interviews and candidate scorecards',
  description:
    'Interview candidates by voice or text and review their answers, code and scores by skill.',

  brand: 'FlexHire',
  brandSub: 'ai',
  cta: { label: 'Start Free Trial', href: '#auth' },

  questions: [
    { text: 'Need interviews?', link: '#auth' },
    { text: 'Need live code?', link: '#auth' },
    { text: 'Need voice AI?', link: '#pricing' },
    { text: 'Need scorecards?', link: '#about' },
    { text: 'Hiring fast?', link: '#pricing' },
  ],
  answer: 'Create an interview.',
  answerLink: '#pricing',

  tagline: 'Voice interviews · Coding questions · Scorecards',
  link: { label: 'flexhire.live', href: '#home' },

  colors: { bg: '#ff6a2b', ink: '#3a1306', paper: '#fff8f1', tile: '#2a0c03', bg2: '#241008' },
  wipe: false,
  font: 'archivo',
  uppercase: true,
  letters: '',
  logo: '',
  speed: 1,
  tileScale: 1,
};
