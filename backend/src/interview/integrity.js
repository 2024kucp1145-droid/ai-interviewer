import { db } from '../db/database.js';
import { changeInterviewSession } from './sessionStore.js';
import { consentFor, history } from './consent.js';

const descriptions = {
  start: 'Optional local camera, audio and clipboard checks accepted (v1).',
  stop: 'Optional checks stopped.',
  screen_start: 'Optional screen sharing accepted and started (v1).',
  screen_end: 'Screen sharing stopped.',
  face_missing: 'No face detected for at least 5 seconds.',
  face_absent: 'No face detected for at least 15 seconds.',
  face_return: 'Face detected again.',
  multiple_faces: 'More than one face detected in frame.',
  off_center: 'Possible head turn or off-centre framing.',
  audio_change: 'Audio pattern changed. Ambient sound can cause this.',
  camera_lost: 'Camera stream interrupted.',
  mic_lost: 'Microphone stream interrupted.',
  copy: 'Copy action in the interview.',
  paste: 'Paste action in the interview.',
  reload: 'Interview page reloaded.',
  face_unavailable: 'Face detection unavailable on this device.',
};
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
export function recordSignal(token, body) {
  const { type, session, eventId } = body || {};
  const valid = (v) =>
    typeof v === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
  if (
    typeof type !== 'string' ||
    !Object.hasOwn(descriptions, type) ||
    !valid(session) ||
    !valid(eventId) ||
    Object.keys(body).some((k) => !['type', 'session', 'eventId'].includes(k))
  )
    fail(400, 'Invalid monitor event.');
  return changeInterviewSession(token, async ({ interview, client }) => {
    if (interview.state !== 'in_progress' || !consentFor(interview))
      fail(409, 'Active interview consent required.');
    if (interview.expires_at && Date.parse(interview.expires_at) <= Date.now())
      fail(410, 'Interview expired.');
    const job = client
      ? (await client.query('SELECT hiring_closed FROM jobs WHERE id=$1', [interview.job_id]))
          .rows[0]
      : db.prepare('SELECT hiring_closed FROM jobs WHERE id=?').get(interview.job_id);
    if (!job || Number(job.hiring_closed)) fail(410, 'Hiring is closed.');
    const logs = history(interview);
    const signals = logs.filter((e) => e.action === 'advisory');
    if (signals.some((e) => e.eventId === eventId)) return { duplicate: true };
    const latest = signals.findLast((e) => e.type === 'start' || e.type === 'stop');
    if (type !== 'start' && (latest?.type !== 'start' || latest.session !== session))
      fail(409, 'Enable optional checks first.');
    if (type === 'start' && signals.some((e) => e.session === session))
      fail(409, 'Session already used.');
    const recent = signals.findLast((e) => e.session === session && e.type === type);
    if (
      recent &&
      !['screen_start', 'screen_end', 'face_return'].includes(type) &&
      Date.now() - Date.parse(recent.time) < 8000
    )
      return { duplicate: true };
    if ((signals.length >= 250 && type !== 'stop') || signals.length >= 251)
      fail(429, 'Monitor log full.');
    const entry = {
      type,
      session,
      eventId,
      time: new Date().toISOString(),
      action: 'advisory',
      reason: descriptions[type],
    };
    const value = JSON.stringify([...logs, entry]);
    if (client)
      await client.query('UPDATE interviews SET proctor_logs=$1 WHERE id=$2', [
        value,
        interview.id,
      ]);
    else db.prepare('UPDATE interviews SET proctor_logs=? WHERE id=?').run(value, interview.id);
    return { logged: true };
  });
}
