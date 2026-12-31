import { useState, useRef, useEffect } from 'react';
import { ShieldCheck, Monitor, Camera, Mic, ScanFace } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { monitor, type Signals } from './monitor.js';
import './integrity.css';

const initial: Signals = {
  camera: 'Off',
  mic: 'Off',
  face: 'Off',
  screen: 'Off',
  level: 0,
  sync: '',
};
export function IntegrityPanel({
  token,
  live,
  blocked,
}: {
  token: string;
  live: boolean;
  blocked: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const current = useRef<ReturnType<typeof monitor> | null>(null);
  const active = useRef(false);
  active.current = live;
  const [state, set] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [accepted, accept] = useState(false);
  const [expanded, expand] = useState(false);
  const enabled = !!state.sync;
  function stop() {
    current.current?.stop();
    current.current = null;
    set(initial);
    setBusy(false);
    accept(false);
    setError('');
  }
  useEffect(() => {
    const leave = () => stop();
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      current.current?.stop();
      current.current = null;
    };
  }, []);
  useEffect(() => {
    if (live) {
      expand(false);
      if (!enabled && current.current) stop();
    }
  }, [live]);
  async function start() {
    if (!video.current || current.current || !accepted) return;
    setBusy(true);
    setError('');
    const instance = monitor(
      video.current,
      (data) =>
        apiFetch('/i/' + encodeURIComponent(token) + '/integrity', {
          method: 'POST',
          skipAuth: true,
          keepalive: true,
          body: JSON.stringify(data),
        }),
      (patch) => set((old) => ({ ...old, ...patch })),
      () => active.current,
    );
    current.current = instance;
    try {
      await instance.start();
    } catch (e) {
      if (current.current !== instance) return;
      stop();
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Access denied. Allow camera and microphone in browser settings and try again, or continue without checks.'
          : e instanceof DOMException && e.name === 'NotFoundError'
            ? 'Camera or microphone missing. Connect both to retry.'
            : 'Checks unavailable. Check your connection and devices, then retry or continue without checks.',
      );
    } finally {
      if (current.current === instance) setBusy(false);
    }
  }
  const details = !live || expanded;
  const sharing = state.screen === 'Sharing';
  const needsHelp = [state.camera, state.mic, state.face].some((v) =>
    /disconnected|unavailable|not detected|multiple|absence|muted/i.test(v),
  );
  if (live && !enabled) return null;
  return (
    <section
      className={'fh-integrity ' + (live ? 'is-live' : '')}
      aria-label="Proctoring and integrity"
      inert={blocked}
    >
      <header>
        <ShieldCheck size={19} />
        <strong>{live ? 'Integrity checks' : 'Proctoring & integrity'}</strong>
        <span className={enabled ? 'tag on' : 'tag'}>
          {enabled ? (needsHelp ? 'Check devices' : 'Active') : busy ? 'Connecting' : 'Optional'}
        </span>
        {live && (
          <button type="button" aria-expanded={expanded} onClick={() => expand((v) => !v)}>
            {expanded ? 'Hide' : 'Details'}
          </button>
        )}
      </header>
      <div hidden={!details}>
        {!enabled && (
          <>
            <p>
              Camera framing and sound patterns are checked on this device. The hiring team receives
              timestamps for device changes, face presence, possible head turns, sound changes and
              copy or paste actions. These signals require human review.
            </p>
            <p>
              No monitoring recordings, screen images or clipboard contents are sent. The face model
              loads from jsDelivr and Google. You can stop at any time.
            </p>
            <label>
              <input
                type="checkbox"
                checked={accepted}
                disabled={busy}
                onChange={(e) => accept(e.target.checked)}
              />{' '}
              I agree to optional integrity checks for this interview.
            </label>
          </>
        )}
        <div className="checks" hidden={!enabled}>
          <video ref={video} muted playsInline autoPlay aria-label="Local camera preview" />
          <div>
            {(
              [
                [Camera, 'Camera', state.camera],
                [Mic, 'Microphone', state.mic],
                [ScanFace, 'Face', state.face],
                [Monitor, 'Screen', state.screen],
              ] as const
            ).map(([Icon, label, value]) => (
              <div key={String(label)} className="signal">
                <Icon size={15} />
                <span>{String(label)}</span>
                <b>{String(value)}</b>
              </div>
            ))}
            <meter aria-label="Microphone level" min={0} max={1} value={state.level} />
          </div>
        </div>
        {enabled && !live && (
          <p>
            Optional screen sharing checks only whether sharing starts or stops. Select a surface in
            your browser. Its contents stay local.
          </p>
        )}
        <div className="controls">
          {!enabled && !busy && (
            <button className="primary" type="button" disabled={!accepted} onClick={start}>
              {error ? 'Retry checks' : 'Enable checks'}
            </button>
          )}
          {enabled && (!live || sharing) && (
            <button
              type="button"
              onClick={async () => {
                setError('');
                if (sharing) current.current?.unshare();
                else
                  try {
                    await current.current?.share();
                  } catch {
                    setError('Screen sharing unavailable or cancelled. You can continue.');
                  }
              }}
            >
              {sharing ? 'Stop sharing' : 'Share screen'}
            </button>
          )}
          {(enabled || busy) && (
            <button type="button" onClick={stop}>
              {busy ? 'Cancel' : 'Stop checks'}
            </button>
          )}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {enabled && state.sync !== 'Connected' && <p role="status">{state.sync}</p>}
    </section>
  );
}
