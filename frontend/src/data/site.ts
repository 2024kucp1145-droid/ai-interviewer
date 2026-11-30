import type { PendulumOptions } from "@/lib/pendulum/engine";
import type { FontKey } from "@/data/fonts";

/**
 * RoundOne AI Pendulum Hero configuration.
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
  title: "RoundOne AI — We got you",
  description: "Autonomous AI technical interviews, live code grading across 4,111+ LeetCode problems, and verified 30-second scorecards.",

  brand: "roundone",
  brandSub: "ai",
  cta: { label: "Start Free Trial", href: "#interactive-studio-band" },

  questions: [
    { text: "Need interviews?", link: "#interactive-studio-band" },
    { text: "Need live code?", link: "#interactive-studio-band" },
    { text: "Need voice AI?", link: "#mpl-specs-section" },
    { text: "Need scorecards?", link: "#visual-telemetry-suite" },
    { text: "Hiring fast?", link: "#wp-scroll-scene" },
  ],
  answer: "We got you.",
  answerLink: "#interactive-studio-band",

  tagline: "Voice AI · 4,111+ LeetCode Bank · 30-Sec Scorecards",
  link: { label: "roundone.ai", href: "#interactive-studio-band" },

  colors: { bg: "#ff6a2b", ink: "#3a1306", paper: "#fff8f1", tile: "#2a0c03", bg2: "#241008" },
  wipe: false,
  font: "archivo",
  uppercase: true,
  letters: "",
  logo: "",
  speed: 1,
  tileScale: 1,
};
