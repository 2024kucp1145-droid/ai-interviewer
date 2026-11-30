/**
 * The six headline fonts. They're loaded in index.html & globals;
 * a browser only downloads the one you use.
 * track is the headline's letter-spacing: wide fonts read best pulled in, narrow ones (Anton, DM Serif) need their normal spacing.
 */
export const FONTS = {
  archivo: { name: "Archivo Black", css: "var(--font-archivo)", track: "-0.035em" },
  anton: { name: "Anton", css: "var(--font-anton)", track: "0.01em" },
  bricolage: { name: "Bricolage", css: "var(--font-bricolage)", track: "-0.02em" },
  unbounded: { name: "Unbounded", css: "var(--font-unbounded)", track: "-0.015em" },
  syne: { name: "Syne", css: "var(--font-syne)", track: "-0.01em" },
  serif: { name: "DM Serif", css: "var(--font-serif)", track: "0em" },
} as const;

export type FontKey = keyof typeof FONTS;
