import { type DossierReportSkill } from './types';

export function normalizeEvidenceList(
  item: DossierReportSkill,
): Array<{ quote: string; turn?: number; verified?: boolean }> {
  const out: Array<{ quote: string; turn?: number; verified?: boolean }> = [];
  const raw = item.evidence ?? item.quote ?? item.notes;
  if (!raw) return out;
  const list = Array.isArray(raw) ? raw : [raw];
  for (const entry of list) {
    if (typeof entry === 'string' && entry.trim()) {
      out.push({ quote: entry.trim() });
    } else if (entry && typeof entry === 'object' && 'quote' in entry && entry.quote) {
      out.push({
        quote: String(entry.quote).trim(),
        turn: typeof entry.turn === 'number' ? entry.turn : undefined,
        verified: Boolean(entry.verified_in_transcript),
      });
    }
  }
  return out;
}

export function verdictStyle(verdict: string | undefined): { color: string; bg: string } {
  const v = (verdict || '').toLowerCase();
  if (
    v.includes('disqual') ||
    v.includes('reject') ||
    v.includes('not_recommended') ||
    v === 'no'
  ) {
    return { color: 'var(--status-red-text)', bg: 'var(--status-red-bg)' };
  }
  if (
    v.includes('strong') ||
    v.includes('select') ||
    v.includes('recommend') ||
    v.includes('advance') ||
    v.includes('hire')
  ) {
    if (v.includes('potential') || v.includes('border') || v.includes('maybe')) {
      return { color: 'var(--status-amber-text)', bg: 'var(--status-amber-bg)' };
    }
    return { color: 'var(--status-green-text)', bg: 'var(--status-green-bg)' };
  }
  if (
    v.includes('border') ||
    v.includes('hold') ||
    v.includes('maybe') ||
    v.includes('potential')
  ) {
    return { color: 'var(--status-amber-text)', bg: 'var(--status-amber-bg)' };
  }
  return { color: 'var(--muted)', bg: 'var(--surface-subtle)' };
}

export function classifySnapshot(
  reason: string,
  idx: number,
): {
  kind: 'violation' | 'heartbeat';
  label: string;
} {
  const low = (reason || '').toLowerCase();
  const isViolation =
    low.includes('violation') ||
    low.includes('multiple') ||
    low.includes('phone') ||
    low.includes('tab') ||
    low.includes('away') ||
    low.includes('no_face') ||
    low.includes('no face');
  if (isViolation) {
    return { kind: 'violation', label: reason || 'Proctor Flag' };
  }
  if (idx === 0 || low.includes('baseline')) {
    return { kind: 'heartbeat', label: reason || 'Baseline Check' };
  }
  return { kind: 'heartbeat', label: reason || 'Heartbeat Check' };
}
