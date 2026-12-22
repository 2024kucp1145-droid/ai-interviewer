import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  FigmaIcon,
  FingerPrintIcon,
  GitBranchIcon,
  GithubIcon,
  Key01Icon,
  NotionIcon,
  SlackIcon,
  SparklesIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { useIsomorphicLayoutEffect } from './theme';

export type MagicBentoVisualKey =
  'analytics' | 'dashboard' | 'collaboration' | 'automation' | 'integration' | 'security';

export interface MagicBentoVisualOptions {
  chartValues?: number[];
  chartUnit?: string;
  chartBadge?: string;
  chartNotePrefix?: string;
  barValue?: string;
  barNote?: string;
  docTitle?: string;
  cursors?: [string, string];
  triggerTitle?: string;
  triggerMeta?: string;
  triggerIcon?: ReactNode;
  steps?: Array<{ label: string; time: string }>;
  hubCenterIcon?: ReactNode;
  securityItems?: Array<{ label: string; icon?: ReactNode }>;
}

export interface MagicBentoItem {
  id?: string | number;
  title?: string;
  description?: string;
  label?: string;
  icon?: ReactNode;
  visual?: MagicBentoVisualKey | ReactNode;
  visualOptions?: MagicBentoVisualOptions;
  textFirst?: boolean;
  colSpan?: number;
  rowSpan?: number;
  image?: string;
  href?: string;
  target?: string;
  rel?: string;
  content?: ReactNode;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

export interface MagicBentoProps {
  items?: MagicBentoItem[];
  columns?: number;
  minCellWidth?: number;
  rowHeight?: number;
  autoHeight?: boolean;
  interactive?: boolean;
  gap?: number;
  radius?: number;
  theme?: 'auto' | 'dark' | 'light';
  glowColor?: string;
  textAutoHide?: boolean;
  enableBorderGlow?: boolean;
  enableSpotlight?: boolean;
  spotlightRadius?: number;
  enableStars?: boolean;
  particleCount?: number;
  enableTilt?: boolean;
  enableMagnetism?: boolean;
  clickEffect?: boolean;
  intro?: boolean;
  disableAnimations?: boolean;
  onItemClick?: (item: MagicBentoItem, index: number) => void;
  className?: string;
  style?: CSSProperties;
}

export interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  rate: number;
}

export interface CardAnimState {
  hot: number;
  rx: number;
  ry: number;
  tx: number;
  ty: number;
  vrx: number;
  vry: number;
  vtx: number;
  vty: number;
  press: number;
  vpress: number;
  stars: number;
  particles: StarParticle[] | null;
  active: boolean;
  drawn?: boolean;
  written: Record<string, string>;
}

export const DEFAULT_ITEMS: MagicBentoItem[] = [
  { title: 'Analytics', description: 'Track user behavior', visual: 'analytics' },
  { title: 'Dashboard', description: 'Centralized data view', visual: 'dashboard' },
  {
    title: 'Collaboration',
    description: 'Work together seamlessly',
    visual: 'collaboration',
    colSpan: 2,
    rowSpan: 2,
  },
  {
    title: 'Automation',
    description: 'Streamline workflows',
    visual: 'automation',
    colSpan: 2,
    rowSpan: 2,
  },
  { title: 'Integration', description: 'Connect favorite tools', visual: 'integration' },
  { title: 'Security', description: 'Enterprise-grade protection', visual: 'security' },
];

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const vars = (values: Record<string, string | number>): CSSProperties =>
  values as unknown as CSSProperties;

export const parseRgb = (value?: string): [number, number, number] | null => {
  if (!value) return null;
  const text = String(value).trim();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const full = hex[1].length === 3 ? hex[1].replace(/./g, (digit) => digit + digit) : hex[1];
    return [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16)) as [
      number,
      number,
      number,
    ];
  }
  const numbers = text.match(/[\d.]+/g);
  if (numbers && numbers.length >= 3 && /^(rgba?\(|[\d.\s,]+$)/i.test(text)) {
    return numbers.slice(0, 3).map((channel) => clamp(Math.round(parseFloat(channel)), 0, 255)) as [
      number,
      number,
      number,
    ];
  }
  return null;
};

export const inkFor = (rgb: [number, number, number]): string => {
  const [r, g, b] = rgb.map((channel) => channel / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? '#10231c' : '#ffffff';
};

const DEFAULT_CHART = [3.1, 3.8, 3.5, 4.9, 4.4, 5.8, 5.3, 6.9, 6.5, 8.2, 9.4, 12.4];

const curve = (values: number[], width: number, height: number) => {
  const top = 6;
  const bottom = 2;
  const low = Math.min(...values) * 0.7;
  const high = Math.max(...values);
  const points: Array<[number, number]> = values.map((value, index) => [
    (index / (values.length - 1)) * width,
    top + (1 - (value - low) / (high - low)) * (height - top - bottom),
  ]);
  const count = points.length;
  const slopes: number[] = [];
  for (let i = 0; i < count - 1; i++) {
    slopes.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  }
  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === count - 1) return slopes[count - 2];
    return slopes[i - 1] * slopes[i] > 0 ? (slopes[i - 1] + slopes[i]) / 2 : 0;
  });
  for (let i = 0; i < count - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const a = tangents[i] / slopes[i];
    const b = tangents[i + 1] / slopes[i];
    const length = a * a + b * b;
    if (length > 9) {
      const scale = 3 / Math.sqrt(length);
      tangents[i] = scale * a * slopes[i];
      tangents[i + 1] = scale * b * slopes[i];
    }
  }
  let line = `M${points[0][0].toFixed(2)},${points[0][1].toFixed(2)}`;
  const samples: Array<[number, number]> = [];
  for (let i = 0; i < count - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const third = (x1 - x0) / 3;
    const c1: [number, number] = [x0 + third, y0 + tangents[i] * third];
    const c2: [number, number] = [x1 - third, y1 - tangents[i + 1] * third];
    line += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`;
    for (let step = 0; step < 12; step++) {
      const t = step / 12;
      const u = 1 - t;
      samples.push([
        u * u * u * x0 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * x1,
        u * u * u * y0 + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * y1,
      ]);
    }
  }
  samples.push(points[count - 1]);
  const area = `${line} L${width.toFixed(2)},${height.toFixed(2)} L0,${height.toFixed(2)} Z`;
  return { line, area, samples };
};

const sampleAt = (samples: Array<[number, number]>, x: number): number => {
  let index = 1;
  while (index < samples.length - 1 && samples[index][0] < x) index++;
  const [x0, y0] = samples[index - 1];
  const [x1, y1] = samples[index];
  const t = x1 === x0 ? 0 : clamp((x - x0) / (x1 - x0), 0, 1);
  return y0 + (y1 - y0) * t;
};

const AnalyticsVisual = ({ options }: { options?: MagicBentoVisualOptions }) => {
  const values = options?.chartValues ?? DEFAULT_CHART;
  const unit = options?.chartUnit ?? 'k';
  const restBadge = options?.chartBadge ?? '+18%';
  const prefix = options?.chartNotePrefix ?? 'Day';
  const chartRef = useRef<HTMLDivElement | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);
  const scrubRef = useRef<HTMLSpanElement | null>(null);
  const dotRef = useRef<HTMLSpanElement | null>(null);
  const valueRef = useRef<HTMLSpanElement | null>(null);
  const noteRef = useRef<HTMLSpanElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useIsomorphicLayoutEffect(() => {
    const plot = plotRef.current;
    if (!plot) return;
    const update = () => {
      const next = { width: plot.clientWidth, height: plot.clientHeight };
      setSize((previous) =>
        previous && previous.width === next.width && previous.height === next.height
          ? previous
          : next,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(plot);
    return () => observer.disconnect();
  }, []);

  const shape = useMemo(
    () =>
      size && size.width > 4 && size.height > 4 ? curve(values, size.width, size.height) : null,
    [size, values],
  );

  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const plot = plotRef.current;
    const chart = chartRef.current;
    const line = scrubRef.current;
    const dot = dotRef.current;
    const label = valueRef.current;
    const note = noteRef.current;
    if (!shape || !plot || !chart || !line || !dot || !label || !note) return;
    const rect = plot.getBoundingClientRect();
    const x = clamp(event.clientX - rect.left, 0, rect.width);
    const y = sampleAt(shape.samples, x);
    const position = (x / Math.max(1, rect.width)) * (values.length - 1);
    const index = Math.floor(position);
    const next = Math.min(values.length - 1, index + 1);
    const value = values[index] + (values[next] - values[index]) * (position - index);
    chart.dataset.scrub = '';
    line.style.transform = `translateX(${x.toFixed(1)}px)`;
    dot.style.transform = `translateY(${y.toFixed(1)}px)`;
    label.textContent = `${unit === '' ? Math.round(value) : value.toFixed(1)}${unit}`;
    note.textContent = `${prefix} ${Math.round(position) + 1}`;
  };

  const rest = () => {
    const latest = values[values.length - 1];
    if (chartRef.current) delete chartRef.current.dataset.scrub;
    if (valueRef.current) {
      valueRef.current.textContent = `${unit === '' ? Math.round(latest) : latest.toFixed(1)}${unit}`;
    }
    if (noteRef.current) noteRef.current.textContent = restBadge;
  };

  const latest = values[values.length - 1];

  return (
    <div
      ref={chartRef}
      className="magic-bento__chart"
      onPointerMove={scrub}
      onPointerDown={scrub}
      onPointerLeave={rest}
    >
      <div className="magic-bento__figure">
        <span ref={valueRef} className="magic-bento__figure-value">
          {unit === '' ? Math.round(latest) : latest.toFixed(1)}
          {unit}
        </span>
        <span ref={noteRef} className="magic-bento__figure-note">
          {restBadge}
        </span>
      </div>
      <div ref={plotRef} className="magic-bento__plot">
        {shape && size && (
          <svg viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
            <path className="magic-bento__chart-area" d={shape.area} />
            <path className="magic-bento__chart-line" d={shape.line} pathLength={1} />
          </svg>
        )}
        <span ref={scrubRef} className="magic-bento__scrub">
          <span ref={dotRef} className="magic-bento__scrub-dot" />
        </span>
      </div>
    </div>
  );
};

const BARS = [42, 58, 49, 71, 63, 88, 76];

const DashboardVisual = ({ options }: { options?: MagicBentoVisualOptions }) => (
  <div className="magic-bento__bars">
    <div className="magic-bento__figure">
      <span className="magic-bento__figure-value">{options?.barValue ?? '$48.2k'}</span>
      <span className="magic-bento__figure-note">{options?.barNote ?? 'Weekly'}</span>
    </div>
    <div className="magic-bento__bars-plot">
      {BARS.map((height, index) => (
        <span
          key={index}
          className="magic-bento__bar"
          data-peak={height === Math.max(...BARS) ? '' : undefined}
          style={vars({ '--h': height / 100, '--i': index })}
        />
      ))}
    </div>
  </div>
);

const ARROW = (
  <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
    <path
      d="M2.2 1.6 13.4 9.9c.5.4.3 1.2-.4 1.3l-4.6.6-2.2 4.2c-.3.6-1.2.5-1.4-.1L1.2 2.4c-.2-.6.5-1.1 1-.8Z"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

const CollaborationVisual = ({ options }: { options?: MagicBentoVisualOptions }) => {
  const [cursorA, cursorB] = options?.cursors ?? ['Maya', 'Leo'];
  return (
    <div className="magic-bento__collab magic-bento__well">
      <span className="magic-bento__doc-title">{options?.docTitle ?? 'Launch plan'}</span>
      <div className="magic-bento__lines">
        <span className="magic-bento__line" style={vars({ '--w': '92%' })} />
        <span className="magic-bento__line" style={vars({ '--w': '78%' })} />
        <span className="magic-bento__line" style={vars({ '--w': '86%' })} />
        <span className="magic-bento__line" style={vars({ '--w': '44%' })} />
        <span className="magic-bento__line magic-bento__line--gap" style={vars({ '--w': '88%' })} />
        <span className="magic-bento__line" style={vars({ '--w': '70%' })}>
          <span
            className="magic-bento__selection"
            style={vars({ '--from': '18%', '--span': '58%' })}
          >
            <span className="magic-bento__caret" />
          </span>
        </span>
        <span className="magic-bento__line" style={vars({ '--w': '82%' })} />
      </div>
      <span
        className="magic-bento__cursor magic-bento__cursor--primary"
        style={vars({ '--x': '58%', '--y': '52%', '--i': 0, '--path': 'magic-bento-path-a' })}
      >
        {ARROW}
        <span className="magic-bento__cursor-name">{cursorA}</span>
      </span>
      <span
        className="magic-bento__cursor magic-bento__cursor--secondary"
        style={vars({ '--x': '30%', '--y': '24%', '--i': 1, '--path': 'magic-bento-path-b' })}
      >
        {ARROW}
        <span className="magic-bento__cursor-name">{cursorB}</span>
      </span>
    </div>
  );
};

const DEFAULT_STEPS = [
  { label: 'Install', time: '8s' },
  { label: 'Build', time: '12s' },
  { label: 'Test', time: '48s' },
  { label: 'Deploy', time: '9s' },
];

const AutomationVisual = ({ options }: { options?: MagicBentoVisualOptions }) => {
  const steps = options?.steps ?? DEFAULT_STEPS;
  return (
    <div className="magic-bento__flow" style={vars({ '--n': steps.length })}>
      <div className="magic-bento__flow-trigger magic-bento__tile">
        <span className="magic-bento__flow-glyph">
          {options?.triggerIcon ?? (
            <HugeiconsIcon icon={GitBranchIcon} size={15} strokeWidth={1.8} />
          )}
        </span>
        <span className="magic-bento__flow-copy">
          <span className="magic-bento__flow-name">{options?.triggerTitle ?? 'Push to main'}</span>
          <span className="magic-bento__flow-meta magic-bento__flow-hash">
            {options?.triggerMeta ?? 'a1c9f3e'}
          </span>
        </span>
      </div>
      <ol className="magic-bento__steps magic-bento__well">
        <span className="magic-bento__rail" aria-hidden="true">
          <span className="magic-bento__rail-fill" />
        </span>
        {steps.map((step, index) => (
          <li key={step.label} className="magic-bento__step" style={vars({ '--i': index })}>
            <span className="magic-bento__status">
              <span className="magic-bento__pending" />
              <span className="magic-bento__spinner" />
              <span className="magic-bento__done">
                <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={2.6} />
              </span>
            </span>
            {step.label}
            <span className="magic-bento__step-time">{step.time}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

const APPS = [
  { icon: SlackIcon, x: '17%', y: '24%' },
  { icon: GithubIcon, x: '83%', y: '24%' },
  { icon: FigmaIcon, x: '17%', y: '78%' },
  { icon: NotionIcon, x: '83%', y: '78%' },
];

const IntegrationVisual = ({ options }: { options?: MagicBentoVisualOptions }) => (
  <div className="magic-bento__hub">
    <svg
      className="magic-bento__hub-links"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {APPS.map((app) => (
        <line
          key={app.x + app.y}
          x1={parseFloat(app.x)}
          y1={parseFloat(app.y)}
          x2="50"
          y2="51"
          pathLength={1}
        />
      ))}
    </svg>
    {APPS.map((app, index) => (
      <span
        key={`packet-${index}`}
        className="magic-bento__packet"
        style={vars({ '--x': app.x, '--y': app.y, '--i': index })}
      />
    ))}
    {APPS.map((app, index) => (
      <span
        key={app.x + app.y}
        className="magic-bento__hub-node magic-bento__tile"
        style={vars({ '--x': app.x, '--y': app.y, '--s': '26px', '--i': index + 1 })}
      >
        <HugeiconsIcon icon={app.icon} size={14} strokeWidth={1.8} />
      </span>
    ))}
    <span
      className="magic-bento__hub-node magic-bento__tile"
      style={vars({ '--x': '50%', '--y': '51%', '--s': '34px', '--i': 0 })}
    >
      {options?.hubCenterIcon ?? <HugeiconsIcon icon={SparklesIcon} size={17} strokeWidth={1.8} />}
    </span>
  </div>
);

const DEFAULT_SETTINGS = [
  { icon: <HugeiconsIcon icon={Key01Icon} size={14} strokeWidth={1.8} />, label: 'SSO' },
  { icon: <HugeiconsIcon icon={FingerPrintIcon} size={14} strokeWidth={1.8} />, label: '2FA' },
];

const SecurityVisual = ({ options }: { options?: MagicBentoVisualOptions }) => {
  const settings = options?.securityItems ?? DEFAULT_SETTINGS;
  return (
    <div className="magic-bento__shield">
      {settings.map((setting, index) => (
        <div key={setting.label} className="magic-bento__setting magic-bento__tile">
          {setting.icon ?? (
            <HugeiconsIcon
              icon={index === 0 ? Key01Icon : FingerPrintIcon}
              size={14}
              strokeWidth={1.8}
            />
          )}
          <span className="magic-bento__setting-label">{setting.label}</span>
          <span className="magic-bento__switch" style={vars({ '--i': index })} />
        </div>
      ))}
    </div>
  );
};

export const VISUALS: Record<
  MagicBentoVisualKey,
  (props: { options?: MagicBentoVisualOptions }) => ReactNode
> = {
  analytics: AnalyticsVisual,
  dashboard: DashboardVisual,
  collaboration: CollaborationVisual,
  automation: AutomationVisual,
  integration: IntegrationVisual,
  security: SecurityVisual,
};

export const REPLAY = new Set([
  'magic-bento-draw',
  'magic-bento-fade',
  'magic-bento-grow',
  'magic-bento-pop',
  'magic-bento-select',
  'magic-bento-wait',
  'magic-bento-run',
  'magic-bento-check',
  'magic-bento-rail',
  'magic-bento-switch-track',
  'magic-bento-switch-knob',
]);

export const FLOW = new Set([
  'magic-bento-wait',
  'magic-bento-run',
  'magic-bento-check',
  'magic-bento-rail',
  'magic-bento-fade',
]);
