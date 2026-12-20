import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { HeroSection } from './HeroSection';
import {
  CalendarDemo,
  InviteDemo,
  InterviewDemoSection,
  ScorecardDemo,
} from './InterviewDemoSection';

const linearLayout =
  '(prefers-reduced-motion: reduce), (max-height: 610px), (max-width: 820px) and (max-height: 710px), (max-width: 360px)';

const chapters = [
  {
    id: 'how-it-works',
    label: 'The challenge',
    title: 'A calendar full of first calls.',
    text: 'For one design role, a recruiter might spend days asking the same questions. Here’s how Maya’s interview works with FlexHire.',
    Demo: CalendarDemo,
  },
  {
    id: 'send-invite',
    label: 'The invitation',
    title: 'One role. One link.',
    text: 'Pick a role template, edit the questions and send Maya a link. She can start when she’s ready, without booking a call.',
    Demo: InviteDemo,
  },
  {
    id: 'inside-interview',
    label: 'Interview demo',
    title: 'Maya takes the interview.',
    text: 'FlexHire asks about the skills you chose. Maya can speak or type, and the AI can ask follow-up questions.',
    Demo: InterviewDemoSection,
  },
  {
    id: 'sample-scorecard',
    label: 'The review',
    title: 'See why she scored 88.',
    text: 'Check the AI’s evidence against Maya’s own words. Your team decides whether to invite her back and what feedback to share.',
    Demo: ScorecardDemo,
  },
];

// A viewport per beat keeps hash navigation and native scrolling on the same timeline.
export function HowItWorksSection({ onStartTrial }: { onStartTrial: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [linear, setLinear] = useState(() => window.matchMedia(linearLayout).matches);
  useEffect(() => {
    const query = window.matchMedia(linearLayout);
    const update = () => setLinear(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    if (linear) return;
    const root = track.current!;
    const frame = root.querySelector<HTMLElement>('.fh-frame')!;
    let lastPosition = -1;
    let queued = 0;
    const sync = () => {
      queued = 0;
      const height = frame.offsetHeight;
      if (!height || root.offsetHeight === height) return;
      const position = Math.min(
        chapters.length,
        Math.max(0, -root.getBoundingClientRect().top / height),
      );
      if (position === lastPosition) return;
      lastPosition = position;
      root.style.setProperty('--intro', String(Math.min(1, position * 1.5)));
      root.style.setProperty('--journey', String(position / chapters.length));
      setActive(Math.min(chapters.length - 1, Math.floor(position + 0.5) - 1));
    };
    const schedule = () => {
      if (!queued) queued = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      root.style.removeProperty('--intro');
      root.style.removeProperty('--journey');
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(queued);
    };
  }, [linear]);

  return (
    <div
      id="top"
      ref={track}
      className="fh-track"
      style={{ '--beats': chapters.length + 1 } as React.CSSProperties}
      data-intro={linear || active === -1}
      data-linear={linear}
    >
      {!linear &&
        chapters.map(({ id }, index) => (
          <div key={id} className="fh-stop" style={{ top: (index + 1) * 100 + 'svh' }} id={id} />
        ))}
      <div className="fh-frame">
        <div className="fh-horizon" aria-hidden="true" />
        <HeroSection onStartTrial={onStartTrial} />
        {chapters.map(({ id, label, title, text, Demo }, index) => (
          <section
            id={linear ? id : undefined}
            className="fh-chapter"
            key={id}
            data-active={linear || index === active}
            aria-labelledby={id + '-title'}
          >
            <div>
              <span className="fh-kicker">
                0{index + 1} / 0{chapters.length} <i /> {label}
              </span>
              <h2 id={id + '-title'}>{title}</h2>
              <p>{text}</p>
            </div>
            <div className="fh-glass fh-window">
              <Demo />
            </div>
          </section>
        ))}
        <nav className="fh-chapters-nav" aria-label="Interview story">
          {chapters.map(({ id, label }, index) => (
            <a
              key={id}
              href={'#' + id}
              aria-label={label}
              aria-current={active === index ? 'step' : undefined}
            >
              <span />
            </a>
          ))}
          <a className="fh-next" href={'#' + (chapters[active + 1]?.id ?? 'workspace-tour')}>
            {active === chapters.length - 1 ? 'Explore dashboard' : 'Next'} <ArrowRight size={17} />
          </a>
        </nav>
      </div>
    </div>
  );
}
