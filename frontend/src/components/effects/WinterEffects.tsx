import { memo, useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import './winter.css';

const between = (min: number, max: number) => min + Math.random() * (max - min);
const controls =
  'button, [role="button"], input[type="submit"], input[type="button"], input[type="reset"], a[href], [role="tab"], [role="menuitem"]';

const Snow = memo(function Snow() {
  const [flakes] = useState(() =>
    Array.from({ length: 78 }, (_, i) => {
      const depth = Math.random();
      const crystal = i % 8 === 0;
      const size = crystal ? between(10, 17) : 2 + depth * 3;
      const duration = 26 - depth * 15;
      return {
        left: between(-3, 103) + '%',
        width: size + 'px',
        opacity: crystal ? 0.61 : 0.28 + depth * 0.48,
        animationDuration: duration + 's',
        animationDelay: -duration * Math.random() + 's',
        '--wind': between(-48, 48) + 'px',
        '--turn': between(-240, 240) + 'deg',
      } as CSSProperties;
    }),
  );
  return (
    <div className="fh-flurries">
      {flakes.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  );
});

type Impact = { id: number; x: number; y: number; angle: number };
const IceBreak = memo(function IceBreak({ hit }: { hit: Impact }) {
  return (
    <div className="fh-ice-hit" style={{ left: hit.x, top: hit.y, rotate: hit.angle + 'deg' }}>
      <svg viewBox="-80 -80 160 160" fill="none" className="fh-fracture">
        <g stroke="white" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M-65 -18L-38 -8 -30 -12 -14 -3 0 0 11 -14 23 -18 29 -32 52 -47 M-30 -12L-39 -25 -48 -28 M23 -18L36 -13 43 -16 M0 0L-7 -16 -6 -23 -21 -41 M-6 -23L2 -35 M0 0L17 5 30 3 44 14 69 17 M30 3L43 -4 53 -3 M0 0L8 19 7 27 20 48 M8 19L20 23 28 35 M0 0L-18 11 -24 25 -46 36 M-18 11L-38 9 -50 16 M-24 25L-22 38" />
          <path
            strokeWidth=".85"
            opacity=".8"
            d="M-14 -3L-7 -16 11 -14 17 5 8 19 -18 11Z M-38 -8L-38 9 M20 23L30 3"
          />
        </g>
      </svg>
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} style={{ rotate: i * 30 + 'deg' }}>
          <i
            style={
              {
                '--reach': 46 + ((i * 17) % 45) + 'px',
                '--spin': (i % 2 ? 1 : -1) * (80 + i * 11) + 'deg',
                width: 5 + (i % 5) * 1.6 + 'px',
              } as CSSProperties
            }
          />
        </span>
      ))}
    </div>
  );
});

export function WinterEffects() {
  const [target, setTarget] = useState<Element>(document.body);
  const [enabled, setEnabled] = useState(false);
  const [hits, setHits] = useState<Impact[]>([]);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setTarget(document.fullscreenElement || document.body);
      setEnabled(!motion.matches && !document.hidden);
      setHits([]);
    };
    sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      document.removeEventListener('fullscreenchange', sync);
    };
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let serial = 0;
    const timers = new Set<number>();
    function click(event: MouseEvent) {
      const control = event.target instanceof Element ? event.target.closest(controls) : null;
      if (!control || control.closest(':disabled,[aria-disabled="true"],[inert]')) return;
      const rect = control.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const hit = {
        id: ++serial,
        x: event.detail ? event.clientX : rect.left + rect.width / 2,
        y: event.detail ? event.clientY : rect.top + rect.height / 2,
        angle: between(-25, 25),
      };
      setHits((prev) => [...prev.slice(-3), hit]);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setHits((prev) => prev.filter((item) => item.id !== hit.id));
      }, 680);
      timers.add(timer);
    }
    document.addEventListener('click', click, true);
    return () => {
      document.removeEventListener('click', click, true);
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, [enabled]);
  return enabled
    ? createPortal(
        <div className="fh-winter" aria-hidden="true">
          <Snow />
          {hits.map((hit) => (
            <IceBreak key={hit.id} hit={hit} />
          ))}
        </div>,
        target,
      )
    : null;
}
