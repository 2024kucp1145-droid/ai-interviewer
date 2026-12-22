// Both the scroll-driven book and the shorter page transitions lift the bottom
// right corner. Measure once per sheet so a turn only writes styles per frame.
export function paperFold(container: HTMLElement, width: number, height: number, pin = 0) {
  const rise = Math.min(width * 0.54, height * 0.44);
  const creaseLength = Math.hypot(width, rise);
  const slope = rise / width;
  const cosine = width / creaseLength;
  const thickness = Math.min(Math.max(54, height * 0.21), rise * 0.6);
  container.style.setProperty('--rise', rise + 'px');
  container.style.setProperty('--angle', -Math.atan2(rise, width) + 'rad');

  return (leaf: HTMLElement, progress: number) => {
    const fraction = progress * progress * (3 - 2 * progress);
    const swept = (height + rise + pin) * fraction;
    const left = height + rise - swept;
    // Project the edges onto the crease so the corner unfurls into a bounded roll.
    const start = (left - height) / (slope * cosine);
    const curl = Math.min(swept * cosine, Math.sin(Math.PI * progress) * thickness);
    leaf.style.setProperty('--crease', left + 'px');
    leaf.style.setProperty('--curl', curl + 'px');
    leaf.style.setProperty('--stack-opacity', String(1 - fraction));
    leaf.style.setProperty(
      '--flap',
      `polygon(${start}px 100%, ${start + curl / slope}px 0, ${creaseLength - curl * slope}px 0, ${creaseLength}px 100%)`,
    );
  };
}
