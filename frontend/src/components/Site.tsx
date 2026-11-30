"use client";

import { useState } from "react";
import { SITE, type Site as SiteData } from "@/data/site";
import { FONTS } from "@/data/fonts";
import { PendulumHero } from "@/components/PendulumHero";
import { DemoTools } from "@/components/DemoTools";

/** Main Pendulum Hero integrated above the RoundOne AI Live Sandbox & Studio. */
export function Site() {
  const [site, setSite] = useState<SiteData>(SITE);
  const { tagline, font, questions, answer, answerLink, colors, wipe, speed, tileScale, letters, logo, uppercase } = site;
  const hero = { questions, answer, answerLink, colors, wipe, speed, tileScale, letters, logo, uppercase };

  const c = hero.colors;
  const vars = { "--bg": c.bg, "--ink": c.ink, "--paper": c.paper, "--tile": c.tile, "--pd-font": FONTS[font].css } as React.CSSProperties;

  const openTrial = () => {
    if (typeof window !== "undefined" && typeof (window as any).handleStartTrialClick === "function") {
      (window as any).handleStartTrialClick();
    }
  };

  return (
    <div className={`pendulum-page${hero.wipe ? " wipe-on" : ""}`} style={vars}>
      <PendulumHero {...hero} font={FONTS[font].css} tracking={FONTS[font].track}>
        <span className="tagline">{tagline}</span>
        <div className="pd-cta-row">
          <button type="button" className="pd-cta-primary" onClick={openTrial}>
            Claim 10 Free AI Interviews <i className="bi bi-arrow-up-right" />
          </button>
          <a className="pd-cta-secondary" href="#interactive-studio-band">
            Try Live Sandbox <i className="bi bi-play-fill" />
          </a>
        </div>
      </PendulumHero>
      <DemoTools site={site} setSite={setSite} />
    </div>
  );
}
