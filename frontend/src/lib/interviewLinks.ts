export const interviewChannels = [
  { source: 'linkedin', label: 'LinkedIn' },
  { source: 'job_board', label: 'Job board' },
  { source: 'campus', label: 'Campus drive' },
];

export function candidateLink(jobId: string, source = '') {
  const url = new URL('/interview', window.location.origin);
  url.searchParams.set('job', jobId);
  if (source) url.searchParams.set('source', source);
  return url.href;
}

// Keep pasted links on this installation. Public job links register a candidate,
// while personal invitations open an existing interview.
export function interviewDestination(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw.startsWith('?') ? '/interview' + raw : raw, 'https://flexhire.live');
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const path = url.pathname.match(/^\/(interview(?:\.html)?|portal|i)(?:\/([^/]+))?\/?$/i);
    if (!path && !/^[\w.-]+$/.test(raw)) return null;
    const token = path
      ? decodeURIComponent(path[2] || '').trim() || url.searchParams.get('token')?.trim()
      : raw;
    if (token) {
      if (token === 'profile' || token === '.' || token === '..' || /[\s/?#\\]/.test(token))
        return null;
      return '/interview/' + encodeURIComponent(token);
    }
    const job = url.searchParams.get('job')?.trim();
    if (!job || !/^[\w-]+$/.test(job)) return null;
    const query = new URLSearchParams({ job });
    const channel = interviewChannels.find(
      (item) => item.source === url.searchParams.get('source'),
    );
    if (channel) query.set('source', channel.source);
    return '/interview?' + query.toString();
  } catch {
    return null;
  }
}
