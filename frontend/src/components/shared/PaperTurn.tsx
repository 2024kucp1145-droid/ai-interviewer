import { useLayoutEffect, useRef } from 'react';
import { FlexHireIcon } from '../layout/BrandMark';
import { paperFold } from './paperFold';

// Key only the loose sheet on navigation. The form and its focus stay in place.
export function PaperTurn() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sheet = ref.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;
    window.dispatchEvent(new Event('flexhire:paper-turn'));

    const controller = new AbortController();
    const { signal } = controller;
    let frame = 0;
    let start: number | undefined;
    const initial = 0.22;
    let progress = initial;
    let draw: ReturnType<typeof paperFold>;

    // A dialog opening, loaded fonts or a new result can change the paper size
    // mid-turn. Reproject the same crease without restarting the animation.
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return finish();
      draw = paperFold(sheet, width, height);
      draw(sheet, progress);
      if (!frame) frame = requestAnimationFrame(turn);
    });
    function turn(now: number) {
      start ??= now;
      const elapsed = (now - start) / 620;
      if (elapsed >= 1) return finish();
      progress = initial + elapsed * (1 - initial);
      draw(sheet, progress);
      frame = requestAnimationFrame(turn);
    }
    function finish() {
      if (signal.aborted) return;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controller.abort();
      sheet.hidden = true;
    }
    for (const event of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) {
      window.addEventListener(event, finish, { capture: true, passive: true, signal });
    }
    reduced.addEventListener('change', finish, { signal });
    sheet.hidden = false;
    observer.observe(sheet);
    return finish;
  }, []);

  return (
    <div ref={ref} hidden aria-hidden="true" className="fh-turn">
      <div className="fh-turn-face">
        <FlexHireIcon />
      </div>
      <div className="fh-fold">
        <div />
      </div>
    </div>
  );
}
