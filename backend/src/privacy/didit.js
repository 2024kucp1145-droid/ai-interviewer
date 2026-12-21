import { origin } from './store.js';

export const configured = () =>
  !!(process.env.DIDIT_API_KEY?.trim() && process.env.DIDIT_WORKFLOW_ID?.trim());

async function request(path, body) {
  const res = await fetch('https://verification.didit.me/v3/session/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-api-key': process.env.DIDIT_API_KEY, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
  });
  if (!res.ok) throw new Error('Identity service unavailable');
  return res.json();
}

export async function beginVerification(id) {
  const data = await request('', {
    workflow_id: process.env.DIDIT_WORKFLOW_ID,
    vendor_data: id,
    callback: origin() + '/api/privacy/return',
  });
  const url = new URL(data.url || data.verification_url);
  if (
    !/^[a-zA-Z0-9_-]{8,128}$/.test(data.session_id || '') ||
    url.protocol !== 'https:' ||
    !url.hostname.endsWith('.didit.me')
  )
    throw new Error('Invalid verification response');
  return { id: data.session_id, url: url.href };
}

// Never accept a redirect query or a client-supplied session as proof.
export async function decision(row) {
  const d = await request(encodeURIComponent(row.verification) + '/decision/');
  if (
    !row.consent_at ||
    d.vendor_data !== row.request_id ||
    d.session_id !== row.verification ||
    d.workflow_id !== process.env.DIDIT_WORKFLOW_ID ||
    (process.env.NODE_ENV === 'production' && d.environment !== 'live')
  )
    return 'invalid';
  if (['Declined', 'Expired', 'Abandoned', 'KYC Expired'].includes(d.status)) return 'failed';
  if (d.status !== 'Approved') return 'verifying';
  for (const key of ['id_verifications', 'liveness_checks', 'face_matches']) {
    if (!Array.isArray(d[key]) || !d[key].length || !d[key].every((x) => x.status === 'Approved'))
      return 'invalid';
  }
  const dob = d.id_verifications[0].date_of_birth;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dob) ||
    !Number.isFinite(Date.parse(dob)) ||
    new Date(dob).toISOString().slice(0, 10) !== dob
  )
    return 'invalid';
  const today = new Date().toISOString().slice(0, 10);
  const years =
    Number(today.slice(0, 4)) - Number(dob.slice(0, 4)) - (today.slice(5) < dob.slice(5) ? 1 : 0);
  return years >= 18 && years <= 125 ? 'approved' : 'failed';
}
