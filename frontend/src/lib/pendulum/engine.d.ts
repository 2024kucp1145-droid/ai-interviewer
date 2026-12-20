export interface PendulumOptions {
  questions: Array<string | { text: string; link?: string }>;
  answer: string;
  answerLink: string;
  colors: { bg: string; ink: string; paper: string; tile: string; bg2?: string };
  wipe: boolean;
  speed: number;
  tileScale: number;
  letters: string;
  logo: string;
  uppercase: boolean;
}
export interface Pendulum {
  update(options: Partial<PendulumOptions>): void;
  destroy(): void;
}
export const DEFAULTS: PendulumOptions;
export function createPendulum(element: HTMLElement, options?: Partial<PendulumOptions>): Pendulum;
