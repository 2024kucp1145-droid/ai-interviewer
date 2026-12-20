export function getNumericFontSize(sizeStr: string): number {
  const parsed = parseInt(sizeStr, 10);
  return Number.isFinite(parsed) && parsed >= 8 && parsed <= 120 ? parsed : 18;
}
