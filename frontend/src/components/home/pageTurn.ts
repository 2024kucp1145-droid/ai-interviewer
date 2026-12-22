// The browser handles scrolling and pinning. Only the seam between two sheets is drawn here.
export function bindPages(book: HTMLElement) {
  const pages = Array.from(book.querySelectorAll<HTMLElement>('.fh-page'));
  const leaves = pages.map((page) => page.querySelector<HTMLElement>('.fh-leaf')!);
  const sheets = leaves.map((leaf) => leaf.querySelector<HTMLElement>('.fh-sheet')!);
  let pin = 0;
  let read = 0;
  let travel = 0;
  let rise = 0;
  let slope = 0;
  let cosine = 0;
  let creaseLength = 0;
  let frame = 0;
  let current = 0;

  function paint() {
    frame = 0;
    const tops = pages.map((page) => page.getBoundingClientRect().top);
    current = 0;
    while (current + 1 < pages.length && tops[current + 1] <= pin + 0.5) current++;
    const next = tops[current + 1];
    const progress = next === undefined ? 0 : Math.max(0, 1 - (next - pin) / travel);
    const turning = progress > 0;
    const fraction = progress * progress * (3 - 2 * progress);

    leaves.forEach((leaf, i) => {
      const front = i === current;
      const underneath = turning && i === current + 1;
      leaf.toggleAttribute('data-covered', !front && !underneath);
      leaf.toggleAttribute('data-underneath', underneath);
      if (underneath) {
        leaf.style.setProperty('--reveal', Math.max(0, progress - 0.7) * 300 + 'px');
      }
      if (front && turning) {
        // Lift the lower-right corner first. The crease crosses the entire sheet,
        // then rolls off the upper-left edge. Reverse scrolling unwinds the same fold.
        const swept = (read + rise + pin) * fraction;
        const left = read + rise - swept;
        // Project the bottom and right edges onto the rotated crease. The reflected
        // corner starts as a triangle and unfurls into a roll of bounded thickness.
        const start = (left - read) / (slope * cosine);
        const curl = Math.min(
          swept * cosine,
          Math.sin(Math.PI * progress) * Math.min(Math.max(28, read * 0.11), rise * 0.38),
        );
        leaf.style.setProperty('--crease', left + 'px');
        leaf.style.setProperty('--curl', curl + 'px');
        leaf.style.setProperty('--stack-opacity', String(1 - fraction));
        leaf.style.setProperty(
          '--flap',
          `polygon(${start}px 100%, ${start + curl / slope}px 0, ${creaseLength - curl * slope}px 0, ${creaseLength}px 100%)`,
        );
        leaf.toggleAttribute('data-turning', true);
      } else if (leaf.hasAttribute('data-turning')) {
        leaf.removeAttribute('data-turning');
        leaf.style.removeProperty('--crease');
        leaf.style.removeProperty('--curl');
      }
    });
  }

  function measure() {
    const width = book.getBoundingClientRect().width;
    if (!width) return;
    pin = parseFloat(getComputedStyle(book).getPropertyValue('--pin'));
    read = Math.max(200, window.innerHeight - pin - 42);
    travel = Math.min(460, Math.max(210, read * 0.56));
    rise = Math.min(width * 0.54, read * 0.44);
    creaseLength = Math.hypot(width, rise);
    slope = rise / width;
    cosine = width / creaseLength;
    book.style.setProperty('--read', read + 'px');
    book.style.setProperty('--travel', travel + 'px');
    book.style.setProperty('--rise', rise + 'px');
    book.style.setProperty('--angle', -Math.atan2(rise, width) + 'rad');
    const heights = sheets.map((sheet) => sheet.getBoundingClientRect().height);
    pages.forEach((page, i) => page.style.setProperty('--height', heights[i] + 'px'));
    paint();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  // A hidden chapter stays in tab order. Reveal its reading position before focus lands.
  function focus(event: FocusEvent) {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
    const page = target.closest<HTMLElement>('.fh-page');
    if (!page) return;
    const rect = target.getBoundingClientRect();
    if (
      page !== pages[current] ||
      leaves[current].hasAttribute('data-turning') ||
      rect.top < 75 ||
      rect.bottom > window.innerHeight - 16
    ) {
      revealOnPage(target, page, 'instant');
      paint();
    }
  }

  book.toggleAttribute('data-bound', true);
  measure();
  const observer = new ResizeObserver(measure);
  sheets.forEach((sheet) => observer.observe(sheet));
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure);
  book.addEventListener('focusin', focus);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', measure);
    book.removeEventListener('focusin', focus);
    book.removeAttribute('data-bound');
    book.removeAttribute('style');
    for (const page of pages) page.style.removeProperty('--height');
    for (const leaf of leaves) {
      leaf.removeAttribute('style');
      leaf.removeAttribute('data-underneath');
      leaf.removeAttribute('data-turning');
      leaf.removeAttribute('data-covered');
    }
  };
}

// Link to the unpinned position of an answer, even if its sheet is under another one.
export function revealOnPage(
  target: HTMLElement,
  page: HTMLElement,
  behavior: ScrollBehavior = 'auto',
) {
  const sheet = page.querySelector<HTMLElement>('.fh-sheet')!;
  const style = getComputedStyle(page);
  const pin = parseFloat(style.getPropertyValue('--pin'));
  const read = parseFloat(style.getPropertyValue('--read'));
  const offset = target.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
  const within = Math.min(Math.max(0, offset - 18), Math.max(0, sheet.offsetHeight - read));
  window.scrollBy({ top: page.getBoundingClientRect().top - pin + within, behavior });
}
