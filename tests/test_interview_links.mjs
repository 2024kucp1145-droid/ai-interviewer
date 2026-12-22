import assert from 'node:assert/strict';
import test from 'node:test';
import { interviewDestination } from '../frontend/src/lib/interviewLinks.ts';

test('job invitations keep the job and known channel, including copied relative links', () => {
  for (const base of ['https://www.flexhire.live/interview', '/interview', 'interview.html', '']) {
    assert.equal(
      interviewDestination(base + '?job=job_12-A&source=campus&extra=1'),
      '/interview?job=job_12-A&source=campus',
    );
  }
  assert.equal(interviewDestination('/interview?job=job_01&source=other'), '/interview?job=job_01');
});
test('personal codes and links open the same interview without forwarding a host', () => {
  for (const raw of [
    '  ab_CD-2 ',
    '/interview/ab_CD-2',
    'portal/ab_CD-2/',
    'https://www.flexhire.live/interview?token=ab_CD-2',
    '?token=ab_CD-2',
    'https://example.org/i/ab_CD-2',
  ]) {
    assert.equal(interviewDestination(raw), '/interview/ab_CD-2');
  }
});
test('missing, unrelated and malformed invitations stay on the entry page', () => {
  for (const raw of [
    '',
    ' ',
    '/portal/profile',
    '/interview',
    'https://www.flexhire.live/interview?job=',
    'https://example.com/pricing',
    'javascript:alert(1)',
    '/interview/a%2Fb',
    'bad code',
    '/interview/%ZZ',
    '..',
  ]) {
    assert.equal(interviewDestination(raw), null);
  }
});
