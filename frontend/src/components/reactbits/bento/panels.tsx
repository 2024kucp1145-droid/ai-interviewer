import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { useTheme } from '@/hooks/useTheme';
import { useIsomorphicLayoutEffect, TILT, INK, THEMES } from './theme';
import { parseRgb, vars, inkFor } from './visuals';

interface BentoPanelRegistry {
  registerPanel: (el: HTMLElement | null) => () => void;
}

const BentoGroupContext = createContext<BentoPanelRegistry | null>(null);

function useBentoPanelTracker(
  rootRef: RefObject<HTMLElement | null>,
  getPanels: () => HTMLElement[],
  enabled: boolean,
  spotlightRadius: number,
  clickEffect: boolean,
  enableSpotlight: boolean,
  enableBorderGlow: boolean,
) {
  const settingsRef = useRef({
    enabled,
    spotlightRadius: Math.max(80, spotlightRadius),
    clickEffect,
    enableSpotlight,
    enableBorderGlow,
  });
  settingsRef.current = {
    enabled,
    spotlightRadius: Math.max(80, spotlightRadius),
    clickEffect,
    enableSpotlight,
    enableBorderGlow,
  };

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !settingsRef.current.enabled) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
    const pointer = { x: -1e5, y: -1e5, inside: false };
    const light = { x: -1e5, y: -1e5, ready: false };
    const panelStates = new WeakMap<
      HTMLElement,
      { hot: number; near: number; written: Record<string, string> }
    >();
    const wave = { x: 0, y: 0, t: -1, duration: 1.0, reach: 520 };
    let raf = 0;
    let last = 0;

    const stateOf = (el: HTMLElement) => {
      let st = panelStates.get(el);
      if (!st) {
        st = { hot: 0, near: 0, written: {} };
        panelStates.set(el, st);
      }
      return st;
    };

    const setVar = (
      el: HTMLElement,
      st: { written: Record<string, string> },
      k: string,
      v: string,
    ) => {
      if (st.written[k] === v) return;
      st.written[k] = v;
      el.style.setProperty(k, v);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      const s = settingsRef.current;
      if (!s.enabled) return;

      const panels = getPanels();
      let busy = false;
      const margin = s.spotlightRadius * 0.65;
      const vh = window.innerHeight || 900;

      if (!light.ready && pointer.inside) {
        light.x = pointer.x;
        light.y = pointer.y;
        light.ready = true;
      }
      const follow = 1 - Math.exp(-dt / 0.05);
      light.x += (pointer.x - light.x) * follow;
      light.y += (pointer.y - light.y) * follow;
      if (pointer.inside && Math.abs(pointer.x - light.x) + Math.abs(pointer.y - light.y) > 0.35) {
        busy = true;
      }

      let waveRadius = 0;
      let waveAlpha = 0;
      if (wave.t >= 0) {
        wave.t += dt;
        const progress = Math.min(1, wave.t / wave.duration);
        waveRadius = wave.reach * (1 - Math.pow(1 - progress, 2.2));
        waveAlpha = Math.pow(1 - progress, 1.3);
        if (progress >= 1) {
          wave.t = -1;
          waveAlpha = 0;
        } else {
          busy = true;
        }
      }

      for (const el of panels) {
        if (!el || !el.isConnected) continue;
        const rect = el.getBoundingClientRect();
        const st = stateOf(el);
        const onScreen = rect.bottom >= -margin && rect.top <= vh + margin;
        if (!onScreen && st.hot <= 0.002 && st.near <= 0.002 && waveAlpha === 0) continue;

        const px = pointer.x - rect.left;
        const py = pointer.y - rect.top;
        const lx = light.x - rect.left;
        const ly = light.y - rect.top;
        const inside =
          pointer.inside && px >= 0 && py >= 0 && px <= rect.width && py <= rect.height;
        const nearTarget =
          pointer.inside &&
          s.enableBorderGlow &&
          px >= -margin &&
          py >= -margin &&
          px <= rect.width + margin &&
          py <= rect.height + margin
            ? 1
            : 0;
        const hotTarget = inside && s.enableSpotlight ? 1 : 0;

        st.hot += (hotTarget - st.hot) * (1 - Math.exp(-dt / (hotTarget > st.hot ? 0.12 : 0.3)));
        st.near +=
          (nearTarget - st.near) * (1 - Math.exp(-dt / (nearTarget > st.near ? 0.1 : 0.34)));
        if (Math.abs(hotTarget - st.hot) < 0.002) st.hot = hotTarget;
        else busy = true;
        if (Math.abs(nearTarget - st.near) < 0.002) st.near = nearTarget;
        else busy = true;

        // Use shallow angles on panels so long forms and tables remain easy to operate.
        const tilt = inside && hover.matches && !el.contains(document.activeElement);
        const angle = tilt
          ? Math.min(TILT, (260 / Math.max(rect.width, rect.height, 1)) * TILT)
          : 0;
        setVar(
          el,
          st,
          '--mb-rx',
          ((0.5 - py / Math.max(1, rect.height)) * angle).toFixed(3) + 'deg',
        );
        setVar(
          el,
          st,
          '--mb-ry',
          ((px / Math.max(1, rect.width) - 0.5) * angle).toFixed(3) + 'deg',
        );
        setVar(el, st, '--mb-x', `${lx.toFixed(1)}px`);
        setVar(el, st, '--mb-y', `${ly.toFixed(1)}px`);
        setVar(el, st, '--mb-hot', st.hot.toFixed(3));
        setVar(el, st, '--mb-near', st.near.toFixed(3));
        setVar(el, st, '--mb-wx', `${(wave.x - rect.left).toFixed(1)}px`);
        setVar(el, st, '--mb-wy', `${(wave.y - rect.top).toFixed(1)}px`);
        setVar(el, st, '--mb-wr', `${waveRadius.toFixed(1)}px`);
        setVar(el, st, '--mb-wa', waveAlpha.toFixed(3));
      }

      if (busy) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const onPointerMove = (event: globalThis.PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.inside = true;
      wake();
    };

    const onPointerOut = (event: globalThis.PointerEvent) => {
      if (event.relatedTarget) return;
      pointer.inside = false;
      wake();
    };

    const onClick = (event: globalThis.MouseEvent) => {
      if (!settingsRef.current.clickEffect) return;
      const target = event.target instanceof Element ? event.target : null;
      const panel = target?.closest('.magic-bento__card--panel');
      if (!(panel instanceof HTMLElement) || !root.contains(panel)) return;
      const rect = panel.getBoundingClientRect();
      const x = event.detail === 0 ? rect.left + rect.width / 2 : event.clientX;
      const y = event.detail === 0 ? rect.top + rect.height / 2 : event.clientY;
      wave.x = x;
      wave.y = y;
      wave.t = 0;
      wave.duration = 0.95;
      wave.reach =
        Math.max(
          Math.hypot(x - rect.left, y - rect.top),
          Math.hypot(x - rect.right, y - rect.top),
          Math.hypot(x - rect.left, y - rect.bottom),
          Math.hypot(x - rect.right, y - rect.bottom),
        ) + 110;
      wake();
    };

    const onScroll = () => wake();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', onPointerOut);
    root.addEventListener('click', onClick);
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerout', onPointerOut);
      root.removeEventListener('click', onClick);
      window.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [enabled]);
}

export interface MagicBentoGroupProps {
  children: ReactNode;
  className?: string;
  theme?: 'auto' | 'dark' | 'light';
  glowColor?: string;
  spotlightRadius?: number;
  clickEffect?: boolean;
  enableSpotlight?: boolean;
  enableBorderGlow?: boolean;
}

export function MagicBentoGroup({
  children,
  className = '',
  theme = 'auto',
  glowColor,
  spotlightRadius = 340,
  clickEffect = false,
  enableSpotlight = false,
  enableBorderGlow = false,
}: MagicBentoGroupProps) {
  const { theme: appTheme } = useTheme();
  const palette: 'dark' | 'light' =
    theme === 'auto' ? appTheme : theme === 'light' ? 'light' : 'dark';
  const glow = parseRgb(glowColor) ?? INK[palette];
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelsRef = useRef<Set<HTMLElement>>(new Set());

  const registerPanel = useCallback((el: HTMLElement | null) => {
    if (!el) return () => {};
    panelsRef.current.add(el);
    return () => {
      panelsRef.current.delete(el);
    };
  }, []);

  useBentoPanelTracker(
    rootRef,
    () => Array.from(panelsRef.current),
    clickEffect || enableSpotlight || enableBorderGlow,
    spotlightRadius,
    clickEffect,
    enableSpotlight,
    enableBorderGlow,
  );

  const api = useMemo<BentoPanelRegistry>(() => ({ registerPanel }), [registerPanel]);

  return (
    <BentoGroupContext.Provider value={api}>
      <div
        ref={rootRef}
        className={`magic-bento__group ${className}`.trim()}
        style={vars({
          ...THEMES[palette],
          '--mb-glow-rgb': glow.join(', '),
          '--mb-accent-rgb': glow.join(', '),
          '--mb-accent-ink': inkFor(glow),
          '--mb-radius': '12px',
          '--mb-inner-radius': '8px',
          '--mb-spot-size': `${Math.max(80, spotlightRadius)}px`,
          '--mb-border-size': `${Math.round(Math.max(80, spotlightRadius) * 0.75)}px`,
        })}
      >
        {children}
      </div>
    </BentoGroupContext.Provider>
  );
}

export interface MagicBentoPanelProps {
  as?: 'div' | 'section' | 'article' | 'aside' | 'form';
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  style?: CSSProperties;
  tone?: 'auto' | 'dark' | 'light' | 'subtle';
  glowColor?: string;
  radius?: number;
  enableSpotlight?: boolean;
  enableBorderGlow?: boolean;
  accentLeftColor?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  id?: string;
  'aria-labelledby'?: string;
  'aria-label'?: string;
}

export function MagicBentoPanel({
  as = 'div',
  children,
  className = '',
  bodyClassName = '',
  style,
  tone = 'auto',
  glowColor,
  radius,
  enableSpotlight = false,
  enableBorderGlow = false,
  accentLeftColor,
  onSubmit,
  onClick,
  id,
  'aria-labelledby': ariaLabelledBy,
  'aria-label': ariaLabel,
}: MagicBentoPanelProps) {
  const group = useContext(BentoGroupContext);
  const { theme: appTheme } = useTheme();
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!group || !panelRef.current) return;
    return group.registerPanel(panelRef.current);
  }, [group]);

  useBentoPanelTracker(
    panelRef,
    () => (panelRef.current ? [panelRef.current] : []),
    !group && (enableSpotlight || enableBorderGlow),
    340,
    false,
    enableSpotlight,
    enableBorderGlow,
  );

  const palette: 'dark' | 'light' =
    tone === 'dark' ? 'dark' : tone === 'light' ? 'light' : appTheme;
  const glow = parseRgb(glowColor) ?? (tone === 'dark' ? INK.dark : null);

  const customVars: CSSProperties = {
    ...(tone === 'dark'
      ? {
          ...THEMES.dark,
          '--mb-surface': 'var(--code-surface)',
          '--mb-edge': 'var(--border-strong)',
        }
      : tone === 'light'
        ? THEMES.light
        : tone === 'subtle'
          ? { '--mb-surface': 'var(--bg)' }
          : !group
            ? THEMES[palette]
            : {}),
    ...(!group || glow
      ? {
          '--mb-glow-rgb': (glow ?? INK[palette]).join(', '),
          '--mb-accent-rgb': (glow ?? INK[palette]).join(', '),
          '--mb-spot-size': '340px',
          '--mb-border-size': '255px',
        }
      : {}),
    ...(radius !== undefined ? { '--mb-radius': `${radius}px` } : {}),
    ...style,
  } as CSSProperties;

  const setRef: Ref<HTMLElement> = (el) => {
    panelRef.current = el;
  };

  const sharedProps = {
    ref: setRef as Ref<never>,
    id,
    'aria-labelledby': ariaLabelledBy,
    'aria-label': ariaLabel,
    onClick,
    className: `magic-bento__card magic-bento__card--panel ${className}`.trim(),
    style: customVars,
  };

  const inner = (
    <>
      {accentLeftColor && (
        <span
          className="magic-bento__accent-bar"
          style={{ backgroundColor: accentLeftColor }}
          aria-hidden="true"
        />
      )}
      {enableSpotlight && <span className="magic-bento__light" aria-hidden="true" />}
      <div className={`magic-bento__panel-body ${bodyClassName}`.trim()}>{children}</div>
      <span className="magic-bento__rim" aria-hidden="true" />
      {enableBorderGlow && <span className="magic-bento__border" aria-hidden="true" />}
    </>
  );

  if (as === 'form') {
    return (
      <form {...sharedProps} onSubmit={onSubmit}>
        {inner}
      </form>
    );
  }
  if (as === 'section') return <section {...sharedProps}>{inner}</section>;
  if (as === 'article') return <article {...sharedProps}>{inner}</article>;
  if (as === 'aside') return <aside {...sharedProps}>{inner}</aside>;
  return <div {...sharedProps}>{inner}</div>;
}
