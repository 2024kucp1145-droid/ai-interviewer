'use client';

import React from 'react';
import GlowCursor from '@/components/GlowCursor';

const CAPABILITY_CARDS = [
  {
    id: 'voice-ai',
    icon: 'bi-mic-fill',
    badge: 'Real-Time Voice AI',
    title: 'Adaptive Voice Interviewer',
    description:
      'Probes architectural choices, edge cases, and debugging depth in real time with human-paced conversational flow.'
  },
  {
    id: 'code-judge',
    icon: 'bi-terminal-fill',
    badge: '4,111+ Problems',
    title: 'Live Multi-Language Judge',
    description:
      'Compiles and benchmarks Python, C++, JavaScript, and SQL against hidden edge-case suites with keyframe replay.'
  },
  {
    id: 'scorecards',
    icon: 'bi-patch-check-fill',
    badge: '30s Dossiers',
    title: 'Quote-Verified Scorecards',
    description:
      'Delivers calibrated hiring packets tying every rubric score to exact transcript quotes and verified execution results.'
  }
];

/**
 * Full-width interactive GlowCursor showcase band rendered below MicroSlats.
 * Preserves the exact GlowCursor props and displays 3 core platform capabilities.
 */
export function GlowCursorSection() {
  return (
    <section
      id="glowcursor-capabilities-band"
      aria-label="Platform Capabilities Showcase"
      style={{
        position: 'relative',
        width: '100%',
        height: '500px',
        backgroundColor: '#060403',
        borderTop: '1px solid rgba(255, 179, 71, 0.16)',
        overflow: 'hidden'
      }}
    >
      <GlowCursor
        color="#ffb347"
        intensity={1.3}
        trailWidth={15}
        linger={1.5}
        glow={0.4}
        clickBurst
        theme="dark"
      >
        <div
          className="tw-reset-scope"
          style={{
            height: '100%',
            width: '100%',
            maxWidth: '1220px',
            margin: '0 auto',
            padding: '2.75rem clamp(1.25rem, 4vw, 2.5rem)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center'
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.32rem 0.85rem',
                borderRadius: '999px',
                border: '1px solid rgba(255, 179, 71, 0.34)',
                background: 'rgba(255, 179, 71, 0.08)',
                color: '#ffb347',
                fontSize: '0.76rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                marginBottom: '0.85rem'
              }}
            >
              <i className="bi bi-stars" aria-hidden="true" />
              <span>Platform Capabilities</span>
            </div>

            <h2
              style={{
                margin: 0,
                color: '#ffffff',
                fontFamily: 'var(--pd-font, "Archivo", "Plus Jakarta Sans", system-ui, sans-serif)',
                fontSize: 'clamp(1.65rem, 3vw, 2.45rem)',
                fontWeight: 800,
                letterSpacing: '-0.025em',
                lineHeight: 1.12
              }}
            >
              Everything Needed for High-Signal Technical Hiring
            </h2>
          </div>

          <div className="glow-capabilities-grid">
            {CAPABILITY_CARDS.map((card) => (
              <article key={card.id} className="glow-capability-card">
                <div className="glow-capability-top">
                  <span className="glow-capability-icon" aria-hidden="true">
                    <i className={`bi ${card.icon}`} />
                  </span>
                  <span className="glow-capability-badge">{card.badge}</span>
                </div>
                <h3 className="glow-capability-title">{card.title}</h3>
                <p className="glow-capability-desc">{card.description}</p>
              </article>
            ))}
          </div>
        </div>
      </GlowCursor>
    </section>
  );
}

export default GlowCursorSection;
