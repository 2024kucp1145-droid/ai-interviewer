import { useLayoutEffect, useRef } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { HowItWorksSection } from './HowItWorksSection';
import { InterviewDemoSection } from './InterviewDemoSection';
import { WorkspaceTour } from './WorkspaceTour';
import { CapabilitiesSection } from './CapabilitiesSection';
import { FinalCtaSection } from './FinalCtaSection';

const chapters = [
  { id: 'how-it-works', title: 'How it works', view: HowItWorksSection },
  { id: 'inside-interview', title: 'Interview features', view: InterviewDemoSection },
  { id: 'workspace-tour', title: 'Inside your workspace', view: WorkspaceTour },
  { id: 'capabilities', title: 'Role templates', view: CapabilitiesSection },
  { id: 'get-started', title: 'Your first interview', view: FinalCtaSection },
];

// Leave each page's anchor in normal document flow. Only its paper moves.
// A tall page scrolls through all of its content before it starts to turn.
function animateBook(book: HTMLElement) {
  const leaves = Array.from(book.querySelectorAll<HTMLElement>('.fh-page'));
  const sheets = leaves.map((leaf) => leaf.querySelector<HTMLElement>('.fh-sheet')!);
  let frame = 0;
  let active = 0;
  let offsets: number[] = [];
  let heights: number[] = [];
  let pin = 0;
  let width = 0;
  let lastCursor = -1;

  function paint() {
    const top = book.getBoundingClientRect().top;
    const cursor = Math.max(0, pin - top);
    if (lastCursor === cursor) return;
    lastCursor = cursor;
    const last = leaves.length - 1;
    active = 0;
    while (active < last && cursor >= offsets[active + 1]) active++;
    const sheetHeight = heights[active];
    const progress = cursor - offsets[active];
    const visible = Math.min(sheetHeight, Math.max(200, window.innerHeight - pin - 42));
    const extra = sheetHeight - visible;
    const turn = active === last ? 0 : Math.max(0, 1 - (sheetHeight - progress) / (visible * 0.72));
    const bend = turn * turn * (3 - 2 * turn);

    sheets.forEach((sheet, i) => {
      const depth = i - active;
      const past = depth < 0;
      sheet.toggleAttribute('data-covered', past || depth > 1 || (depth === 1 && turn === 0));
      sheet.toggleAttribute('data-turning', !depth && turn > 0);
      sheet.style.opacity = past ? '0' : depth ? '1' : String(Math.min(1, (1 - turn) * 4));
      if (past) return;
      if (active === last) {
        sheet.style.transform = '';
        sheet.style.clipPath = '';
        return;
      }

      const behind = Math.max(0, depth - bend);
      const lift = depth ? 0 : Math.min(extra, progress) + (visible + 160) * bend;
      const y = cursor - offsets[i] - lift - behind * 8;
      const angle = depth ? behind * (i % 2 ? -0.56 : 0.6) : -11 * bend;
      const x = depth ? behind * 4 : -width * 0.19 * bend;
      sheet.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}deg) scale(${1 - behind * 0.011})`;
      // Keep the longer pages tucked inside the pile until uncovered.
      const tucked = depth && (depth > 1 || !turn);
      sheet.style.clipPath = tucked
        ? 'inset(0 0 ' + Math.max(0, heights[i] - visible) + 'px 0 round 12px)'
        : '';
    });
  }

  function measure() {
    lastCursor = -1;
    width = book.clientWidth;
    pin = parseFloat(getComputedStyle(book).getPropertyValue('--reading-top'));
    offsets = leaves.map((leaf) => leaf.offsetTop);
    heights = leaves.map((leaf) => leaf.offsetHeight);
    paint();
  }
  function schedule() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
  }
  // Tab and Shift+Tab can cross a page boundary without any pointer scrolling.
  function focus(event: FocusEvent) {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
    const leaf = target.closest<HTMLElement>('.fh-page');
    if (!leaf) return;
    const rect = target.getBoundingClientRect();
    if (
      leaf !== leaves[active] ||
      rect.top < 78 ||
      rect.bottom > window.innerHeight - 16 ||
      leaf.querySelector('[data-turning]')
    ) {
      const sheet = leaf.querySelector<HTMLElement>('.fh-sheet')!;
      const within = target.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
      const reveal = Math.min(
        Math.max(0, within - 150),
        Math.max(0, leaf.offsetHeight - window.innerHeight + pin + 42),
      );
      window.scrollBy({
        top: leaf.getBoundingClientRect().top - pin + reveal,
        behavior: 'instant',
      });
      paint();
    }
  }
  const observer = new ResizeObserver(measure);
  leaves.forEach((leaf) => observer.observe(leaf));
  measure();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure);
  book.addEventListener('focusin', focus);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', measure);
    book.removeEventListener('focusin', focus);
    for (const sheet of sheets) {
      sheet.removeAttribute('style');
      sheet.removeAttribute('data-covered');
      sheet.removeAttribute('data-turning');
    }
  };
}

export function InterviewStory({ onStartTrial }: { onStartTrial: () => void }) {
  const book = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    if (!reduced && book.current) return animateBook(book.current);
  }, [reduced]);

  return (
    <div className="fh-desk">
      <div className="fh-book" ref={book}>
        {chapters.map(({ id, title, view: View }, index) => {
          const previous = chapters[index - 1];
          const next = chapters[index + 1];
          return (
            <div id={id} key={id} className="fh-page" style={{ zIndex: chapters.length - index }}>
              <div className="fh-sheet">
                <div className="fh-folio">
                  <span>{title}</span>
                  <span>
                    {index + 1} / {chapters.length}
                  </span>
                </div>
                <View onStartTrial={onStartTrial} />
                <div className="fh-page-links">
                  <a href={previous ? '#' + previous.id : '#top'}>
                    <ArrowUp size={15} />
                    {previous ? 'Previous' : 'Back to film'}
                  </a>
                  <a href={next ? '#' + next.id : '#pricing'}>
                    {next?.title ?? 'Pricing'}
                    <ArrowDown size={15} />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
