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
