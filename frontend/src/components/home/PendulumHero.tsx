'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPendulum, type Pendulum, type PendulumOptions } from '@/lib/pendulum/engine';
import '@/styles/effects/pendulum.css';

type Props = PendulumOptions & {
  /** a CSS font-family for the headline, e.g. "var(--font-anton)" */
  font?: string;
  /** the headline's letter-spacing, e.g. "-0.035em" (pulled in) or "0.01em" for a narrow font */
  tracking?: string;
  className?: string;
  /** whatever sits at the bottom of the hero (a line, a button): the tile always hangs clear of it */
  children?: ReactNode;
};

const text = (q: PendulumOptions['questions'][number]) => (typeof q === 'string' ? q : q.text);

/**
 * The swinging hero. Drop it anywhere: it fills its width and is a full screen tall by default
 * (set a height on className to change that). Every prop can change while it runs.
 */
export function PendulumHero({ font, tracking, className, children, ...options }: Props) {
  const ref = useRef<HTMLElement>(null);
  const engine = useRef<Pendulum | null>(null);
  // the words are rendered once (for search engines and the first paint); after that the engine owns them
  const [first] = useState(options);
  const latest = useRef(options);

  useEffect(() => {
    if (!ref.current) return;
    const p = createPendulum(ref.current, latest.current);
    engine.current = p;
    return () => {
      p.destroy();
      engine.current = null;
    };
  }, []);

  // pass every change straight to the running engine
  const key = JSON.stringify(options);
  useEffect(() => {
    latest.current = options;
    engine.current?.update(options);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <section
      ref={ref}
      className={`pd pd-upper${first.wipe ? ' pd-wipe-on' : ''}${className ? ` ${className}` : ''}`}
      style={
        {
          ...(font ? { '--pd-font': font } : {}),
          ...(tracking ? { '--pd-track': tracking } : {}),
        } as React.CSSProperties
      }
    >
      <div className="pd-wipe" aria-hidden="true" />
      <div className="pd-glow" aria-hidden="true" />
      {/* the real heading for search engines and screen readers: every question and the answer */}
      <span
        className="pd-sr"
        data-sr
      >{`${first.questions.map(text).join(' ')} ${first.answer}`}</span>
      <div className="pd-lines" aria-hidden="true">
        <p className="pd-line pd-q">
          <span data-q>{text(first.questions[0] ?? 'Need a hand?')}</span>
        </p>
        <p className="pd-line pd-a">
          <span data-a>{first.answer}</span>
        </p>
      </div>
      <a className="pd-hit" href={first.answerLink || '#'} aria-label={first.answer} />
      <div className="pd-shadow" aria-hidden="true" />
      <svg className="pd-cord" aria-hidden="true">
        <line />
        <circle r="3.4" />
      </svg>
      <canvas className="pd-gl" aria-hidden="true" />
      <span className="pd-grab" aria-hidden="true" />
      {children ? <div className="pd-foot">{children}</div> : null}
    </section>
  );
}
