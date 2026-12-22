import { memo, useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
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

type Impact = {
  id: number;
  control: Element;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: string;
  origin: number;
};

const ButtonFrost = memo(function ButtonFrost({ hit }: { hit: Impact }) {
  const [crystals] = useState(() => {
    const count = Math.min(24, Math.max(10, Math.round(hit.width / 8)));
    return Array.from({ length: count }, (_, i) => {
      const x = (Math.floor(i / 2) + between(0.2, 0.8)) / Math.ceil(count / 2);
      const size = between(9, 26);
      return {
        left: x * 100 + '%',
        top: i % 2 ? '100%' : '0%',
        width: size * 0.48,
        height: size,
        rotate: (i % 2 ? 180 : 0) + between(-36, 36) + 'deg',
        animationDelay: Math.abs(x - hit.origin) * 55 + between(0, 15) + 'ms',
      } as CSSProperties;
    });
  });
  return (
    <div
      className="fh-button-frost"
      data-hit={hit.id}
      style={
        {
          left: hit.x,
          top: hit.y,
          width: hit.width,
          height: hit.height,
          borderRadius: hit.radius,
          '--origin': hit.origin * 100 + '%',
        } as CSSProperties
      }
    >
      {crystals.map((style, i) => (
        <i style={style} key={i} />
      ))}
    </div>
  );
});

export function WinterEffects() {
  const [target, setTarget] = useState<Element>(document.body);
  const [enabled, setEnabled] = useState(false);
  const [hits, setHits] = useState<Impact[]>([]);

  // The glow is fixed to screen coordinates. Drop it if the button moves
  // off screen or disappears during navigation.
  useLayoutEffect(() => {
    if (!hits.length) return;
    const clear = () => setHits([]);
    const checkControls = () => {
      if (hits.some(({ control }) => !control.isConnected)) clear();
    };
    checkControls();
    const observer = new ResizeObserver(checkControls);
    hits.forEach(({ control }) => observer.observe(control));
    window.addEventListener('scroll', clear, { capture: true, passive: true });
    window.addEventListener('resize', clear);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', clear, true);
      window.removeEventListener('resize', clear);
    };
  }, [hits]);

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
    function click(event: MouseEvent) {
      const control = event.target instanceof Element ? event.target.closest(controls) : null;
      if (!control || control.closest(':disabled,[aria-disabled="true"],[inert]')) return;
      const rect = control.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const width = Math.min(rect.width, 320);
      const center = event.detail ? event.clientX : rect.left + rect.width / 2;
      const x = Math.max(rect.left, Math.min(center - width / 2, rect.right - width));
      const height = Math.min(rect.height, 80);
      const hit = {
        id: ++serial,
        control,
        x,
        width,
        height,
        y: Math.max(
          rect.top,
          Math.min(
            (event.detail ? event.clientY : rect.top + rect.height / 2) - height / 2,
            rect.bottom - height,
          ),
        ),
        radius: getComputedStyle(control).borderRadius,
        origin: Math.max(0, Math.min(1, (center - x) / width)),
      };
      setHits((prev) => [...prev.slice(-2), hit]);
    }
    document.addEventListener('click', click, true);
    return () => {
      document.removeEventListener('click', click, true);
    };
  }, [enabled]);
  return enabled
    ? createPortal(
        <div
          className="fh-winter"
          aria-hidden="true"
          onAnimationEnd={(event) => {
            if (event.animationName !== 'fh-thaw') return;
            const id = Number((event.target as HTMLElement).dataset.hit);
            setHits((prev) => prev.filter((hit) => hit.id !== id));
          }}
        >
          <Snow />
          {hits.map((hit) => (
            <ButtonFrost key={hit.id} hit={hit} />
          ))}
        </div>,
        target,
      )
    : null;
}
