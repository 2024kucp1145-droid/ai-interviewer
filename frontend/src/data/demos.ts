import type { Site } from '@/data/site';

/**
 * The same hero for eight kinds of business, used by the demo's "Try it for" bar.
 * Handy as starting points: copy any of them into src/data/site.ts.
 */
type Demo = { id: string; name: string; site: Partial<Site> };
const qs = (...t: string[]) => t.map((text) => ({ text, link: '#' }));

export const DEMOS: Demo[] = [
  { id: 'agency', name: 'Agency', site: {} },
  {
    id: 'coffee',
    name: 'Coffee',
    site: {
      title: 'Ember Roasters',
      brand: 'ember',
      brandSub: 'roasters',
      letters: 'E',
      answer: 'Sorted.',
      questions: qs(
        'Running low on beans?',
        'Need a better morning?',
        'New to pour-over?',
        'Need a coffee gift?',
      ),
      tagline: 'Roasted on Monday · At your door by Friday',
      link: { label: 'emberroasters.co', href: '#' },
      cta: { label: 'Shop coffee', href: '#' },
      colors: { bg: '#f1e4d3', ink: '#c49a72', paper: '#2a1a10', tile: '#2a1a10', bg2: '#2a1a10' },
      wipe: false,
      font: 'anton',
    },
  },
  {
    id: 'fashion',
    name: 'Fashion',
    site: {
      title: 'Maison Lune',
      brand: 'maison',
      brandSub: 'lune',
      letters: 'ML',
      answer: 'Create an interview.',
      questions: qs(
        'Nothing to wear?',
        'Need a new look?',
        'Need it by Friday?',
        'Need a bigger size?',
      ),
      tagline: 'New in every Thursday · Free returns',
      link: { label: 'maisonlune.com', href: '#' },
      cta: { label: 'Shop new in', href: '#' },
      colors: { bg: '#111111', ink: '#5a5a5a', paper: '#f5f2ea', tile: '#e8e2d6', bg2: '#e8e2d6' },
      wipe: false,
      font: 'anton',
    },
  },
  {
    id: 'gifts',
    name: 'Gifts',
    site: {
      title: 'Little Joy',
      brand: 'little',
      brandSub: 'joy',
      letters: 'LJ',
      answer: 'Done.',
      questions: qs(
        'Forgot a birthday?',
        'Need a gift?',
        'Need it wrapped?',
        'Need it by tomorrow?',
      ),
      tagline: 'Gift wrap · Handwritten cards · Next-day delivery',
      link: { label: 'littlejoy.shop', href: '#' },
      cta: { label: 'Find a gift', href: '#' },
      colors: { bg: '#ff4fa0', ink: '#5a0b31', paper: '#fff3f9', tile: '#3a0620', bg2: '#2b0717' },
      wipe: false,
      font: 'bricolage',
    },
  },
  {
    id: 'fitness',
    name: 'Fitness',
    site: {
      title: 'Pulse Gym',
      brand: 'pulse',
      brandSub: 'gym',
      letters: 'P',
      answer: 'Create an interview.',
      questions: qs('Need a plan?', 'Need motivation?', 'Short on time?', 'New to lifting?'),
      tagline: 'Coaching · Classes · Open 5am to midnight',
      link: { label: 'pulsegym.fit', href: '#' },
      cta: { label: 'Start a free week', href: '#' },
      colors: { bg: '#c6ff3d', ink: '#4a6300', paper: '#0f1400', tile: '#0f1400', bg2: '#0f1400' },
      wipe: true,
      font: 'unbounded',
    },
  },
  {
    id: 'bakery',
    name: 'Bakery',
    site: {
      title: 'Crumb & Co',
      brand: 'crumb',
      brandSub: '& co',
      letters: 'C',
      answer: 'On it.',
      questions: qs(
        'Need a birthday cake?',
        'Craving sourdough?',
        'Need it gluten-free?',
        '50 cookies by Friday?',
      ),
      tagline: 'Baked at 4am · Collect or delivered',
      link: { label: 'crumbandco.com', href: '#' },
      cta: { label: 'Order now', href: '#' },
      colors: { bg: '#ffd8a8', ink: '#c0752a', paper: '#4a2508', tile: '#4a2508', bg2: '#4a2508' },
      wipe: false,
      font: 'serif',
    },
  },
  {
    id: 'software',
    name: 'Software',
    site: {
      title: 'Stackly',
      brand: 'stackly',
      brandSub: '',
      letters: 'S',
      answer: 'Try Stackly.',
      questions: qs(
        'Drowning in tabs?',
        'Need fewer meetings?',
        'Need faster invoices?',
        'Need it to just work?',
      ),
      tagline: 'One workspace for small teams · Free for 14 days',
      link: { label: 'stackly.app', href: '#' },
      cta: { label: 'Start free', href: '#' },
      colors: { bg: '#2f5bff', ink: '#0b1b5c', paper: '#f2f5ff', tile: '#0d1640', bg2: '#ffd23f' },
      wipe: true,
      font: 'archivo',
    },
  },
  {
    id: 'pets',
    name: 'Pets',
    site: {
      title: 'Good Boy Supply',
      brand: 'good boy',
      brandSub: 'supply',
      letters: 'GB',
      answer: 'Fetched.',
      questions: qs(
        'Puppy chewing everything?',
        'Need treats?',
        'Need a bigger bed?',
        'New puppy at home?',
      ),
      tagline: 'Treats · Toys · Beds · Vet-approved',
      link: { label: 'goodboysupply.co', href: '#' },
      cta: { label: 'Shop for your dog', href: '#' },
      colors: { bg: '#ffcc4d', ink: '#9a6a00', paper: '#2b1d00', tile: '#2b1d00', bg2: '#2b1d00' },
      wipe: false,
      font: 'bricolage',
    },
  },
];

/** colour sets for the Customise panel */
export const PRESETS = [
  { bg: '#ff6a2b', ink: '#3a1306', paper: '#fff8f1', tile: '#2a0c03', bg2: '#241008' },
  { bg: '#7fbf3f', ink: '#173a0c', paper: '#f6ffe9', tile: '#123007', bg2: '#123007' },
  { bg: '#2f5bff', ink: '#0b1b5c', paper: '#f2f5ff', tile: '#0d1640', bg2: '#ffd23f' },
  { bg: '#111111', ink: '#4a4a4a', paper: '#f5f2ea', tile: '#e8e2d6', bg2: '#e8e2d6' },
  { bg: '#f3eee6', ink: '#c8bfb2', paper: '#1b1a18', tile: '#1b1a18', bg2: '#1b1a18' },
  { bg: '#ff4fa0', ink: '#5a0b31', paper: '#fff3f9', tile: '#3a0620', bg2: '#2b0717' },
];
