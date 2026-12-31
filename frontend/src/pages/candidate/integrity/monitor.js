// Harshit's monitors share one stream and the existing FlexHire interview session.
import { FaceDetectionMonitor } from './face.js';
import { AcousticMonitor } from './acoustic.js';

const events = {
  FACE_NOT_DETECTED: 'face_missing',
  FACE_ABSENCE: 'face_absent',
  MULTIPLE_FACES_DETECTED: 'multiple_faces',
  LOOKING_AWAY: 'off_center',
  MULTIPLE_VOICES_SUSPECTED: 'audio_change',
};
export function monitor(video, send, update, live) {
  const session = crypto.randomUUID();
  const recent = new Map();
  let ended = false,
    started = false,
    media,
    display,
    face,
    context,
    timer;
  const controller = new AbortController();
  const listen = (target, name, fn) =>
    target.addEventListener(name, fn, { signal: controller.signal, capture: true });
  const status = (patch) => {
    if (!ended) update(patch);
  };
  let queue = Promise.resolve();
  function record(type, always = false) {
    if (!started || (!always && (!live() || document.hidden))) return;
    const now = Date.now();
    if (!always && now - (recent.get(type) || 0) < 15000) return;
    recent.set(type, now);
    const packet = { type, session, eventId: crypto.randomUUID() };
    queue = queue
      .then(() => send(packet))
      .catch(() => status({ sync: 'Some events could not be saved' }));
  }
  let absence = false;
  const eventClient = {
    emitEvent(e) {
      const type = e.resolveActive ? 'face_return' : events[e.eventType];
      if (ended || !type || !live() || document.hidden) return;
      if (type === 'face_return') {
        if (absence) record(type, true);
        absence = false;
        return;
      }
      if (type === 'face_missing' || type === 'face_absent') absence = true;
      record(type);
    },
  };
  const release = (stream) => stream?.getTracks().forEach((track) => track.stop());
  function unshare() {
    if (!display) return;
    release(display);
    display = null;
    status({ screen: 'Off' });
    record('screen_end', true);
  }
  function stop() {
    if (ended) return;
    ended = true;
    controller.abort();
    clearInterval(timer);
    unshare();
    face?.stop();
    release(media);
    video.srcObject = null;
    context?.close().catch(() => {});
    if (started) record('stop', true);
  }
  async function share() {
    if (!started || ended || display) return;
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    if (ended || live()) {
      release(stream);
      return;
    }
    display = stream;
    listen(stream.getVideoTracks()[0], 'ended', unshare);
    status({ screen: 'Sharing' });
    record('screen_start', true);
  }
  async function start() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      if (window.AudioContext) {
        try {
          context = new AudioContext();
          void context.resume().catch(() => {});
        } catch {
          context = null;
        }
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 10 } },
        audio: { echoCancellation: true },
      });
      if (ended || live()) {
        release(stream);
        stop();
        return false;
      }
      media = stream;
      video.srcObject = stream;
      await video.play();
      if (ended || live()) {
        stop();
        return false;
      }
      await send({ type: 'start', session, eventId: crypto.randomUUID() });
      started = true;
      if (ended) {
        record('stop', true);
        return false;
      }
      status({ camera: 'Connected', mic: 'Connected', face: 'Loading', sync: 'Connected' });
      for (const track of stream.getTracks()) {
        const camera = track.kind === 'video';
        const lost = () => {
          if (camera) face?.stop();
          else clearInterval(timer);
          status(
            camera ? { camera: 'Disconnected', face: 'Off' } : { mic: 'Disconnected', level: 0 },
          );
          record(camera ? 'camera_lost' : 'mic_lost', true);
        };
        listen(track, 'ended', lost);
        if (track.readyState === 'ended') lost();
        listen(track, 'mute', () => status({ [camera ? 'camera' : 'mic']: 'Muted' }));
        listen(track, 'unmute', () => status({ [camera ? 'camera' : 'mic']: 'Connected' }));
      }
      if (context) {
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        const audio = new AcousticMonitor(analyser, (level) => status({ level }), eventClient);
        timer = setInterval(() => {
          if (!document.hidden) audio.sample();
        }, 500);
      } else status({ mic: 'Meter unavailable' });
      const unavailable = () => {
        if (!ended) {
          status({ face: 'Unavailable' });
          record('face_unavailable', true);
        }
      };
      face = new FaceDetectionMonitor({
        videoElement: video,
        eventClient,
        checkIntervalMs: 1000,
        onStatusChange: (_, message) => status({ face: message }),
        onError: unavailable,
      });
      if (stream.getVideoTracks()[0]?.readyState === 'live') void face.start().catch(unavailable);
      listen(document, 'visibilitychange', () => {
        if (document.hidden) {
          face._noFaceSinceMs = null;
          face._lookingAwaySinceMs = null;
          face._absenceEscalated = false;
          absence = false;
        }
      });
      const attach = (doc) => {
        if (!doc) return;
        for (const type of ['copy', 'paste'])
          listen(doc, type, (e) => {
            if (e.isTrusted) record(type);
          });
      };
      attach(document);
      listen(document, 'load', (e) => {
        if (e.target instanceof HTMLIFrameElement && e.target.title === 'Interview workspace')
          attach(e.target.contentDocument);
      });
      if (performance.getEntriesByType('navigation')[0]?.type === 'reload') record('reload', true);
      listen(window, 'pagehide', stop);
      return true;
    } catch (err) {
      stop();
      throw err;
    }
  }
  return { start, stop, share, unshare };
}
