export function extractTokenInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const qToken = url.searchParams.get('token');
      if (qToken) return qToken.trim();
      const segments = url.pathname.split('/').filter(Boolean);
      return segments[segments.length - 1] || '';
    }
  } catch {
    // Fall back to direct string parsing
  }
  const match = trimmed.match(/[?&]token=([^&]+)/);
  if (match?.[1]) return decodeURIComponent(match[1]).trim();
  return trimmed.replace(/^\/?(interview|portal)\//i, '').replace(/\/+$/, '');
}

export function formatSeconds(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
