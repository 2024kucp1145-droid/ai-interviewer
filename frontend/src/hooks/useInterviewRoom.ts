import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

type KeyboardAccess = { lock?: (keys: string[]) => Promise<void>; unlock?: () => void };
const keyboard = () => (navigator as Navigator & { keyboard?: KeyboardAccess }).keyboard;
type Gate = 'resume' | 'interrupted' | 'saving' | 'offline' | null;

export function useInterviewRoom(
  active: boolean,
  token: string,
  onEnd: (reason: string) => void,
  onWarning: (reason: string) => void,
  onPause: () => void,
) {
  const room = useRef<HTMLDivElement>(null);
  const [gate, setGate] = useState<Gate>(null);
  const [error, setError] = useState('');
  const callbacks = useRef({ onEnd, onWarning, onPause });
  callbacks.current = { onEnd, onWarning, onPause };
  const ending = useRef(false);
  const interrupted = useRef(false);
  const [warning, setWarning] = useState('');
  const [reportedReason, setReportedReason] = useState('');
  const [resuming, setResuming] = useState(false);
  const pending = useRef<{ type: string; eventId: string; saved: Promise<boolean> } | null>(null);
  const mic = useRef(() => {});
  const saveWarning = useCallback(
    async (type: string, eventId: string, reportedReason?: string) => {
      try {
        await apiFetch('/i/' + encodeURIComponent(token) + '/proctor-event', {
          method: 'POST',
          skipAuth: true,
          keepalive: true,
          body: JSON.stringify({ type, eventId, reportedReason }),
        });
        return true;
      } catch {
        return false;
      }
    },
    [token],
  );
  const inRoom = () => !!room.current && document.fullscreenElement === room.current;
  const leave = useCallback(() => {
    keyboard()?.unlock?.();
    if (inRoom()) void document.exitFullscreen().catch(() => {});
  }, []);

  const enter = async () => {
    setError('');
    try {
      if (!room.current?.requestFullscreen || !document.fullscreenEnabled) throw new Error();
      if (!inRoom()) await room.current.requestFullscreen({ navigationUI: 'hide' });
      if (!inRoom()) throw new Error();
      interrupted.current = false;
      setGate(null);
      return true;
    } catch {
      setError(
        'Fullscreen is required. Allow fullscreen or open this link in a supported desktop browser.',
      );
      return false;
    }
  };

  const resume = async () => {
    const event = pending.current;
    if (!event) return enter();
    setResuming(true);
    setError('');
    try {
      // Fullscreen must start during the click, before awaiting network I/O.
      if (!inRoom()) await room.current?.requestFullscreen({ navigationUI: 'hide' });
      if (!inRoom()) throw new Error();
      if (
        (reportedReason || !(await event.saved)) &&
        !(await saveWarning(event.type, event.eventId, reportedReason || undefined))
      ) {
        setError('Could not save this interruption. Reconnect and retry.');
        return false;
      }
      if (!inRoom() || document.hidden || !document.hasFocus()) throw new Error();
      pending.current = null;
      interrupted.current = false;
      setGate(null);
      return true;
    } catch {
      setError('Return to the interview window and allow fullscreen to resume.');
      return false;
    } finally {
      setResuming(false);
    }
  };
  const recordExit = useCallback(async () => {
    setGate('saving');
    try {
      const result = await apiFetch<{ reason: string }>(
        '/i/' + encodeURIComponent(token) + '/disqualify',
        {
          skipAuth: true,
          method: 'POST',
          keepalive: true,
          body: JSON.stringify({ type: 'fullscreen_escape' }),
        },
      );
      callbacks.current.onEnd(result.reason);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        window.location.reload();
        return;
      }
      setGate('offline');
    }
  }, [token]);

  useEffect(() => {
    if (!active || !token) return;
    ending.current = false;
    interrupted.current = false;
    let disposed = false;
    let blurTimer: number | undefined;
    const warn = (type: string) => {
      if (interrupted.current || ending.current) return;
      interrupted.current = true;
      callbacks.current.onPause();
      const reason =
        type === 'microphone_interruption'
          ? 'Microphone interrupted. Record your answer again.'
          : type === 'tab_switch'
            ? 'The interview tab was hidden.'
            : type === 'focus_interruption'
              ? 'Interview window lost focus.'
              : 'Fullscreen was interrupted.';
      const eventId = crypto.randomUUID();
      pending.current = { eventId, type, saved: saveWarning(type, eventId) };
      setWarning(reason);
      setError('');
      setReportedReason('');
      callbacks.current.onWarning(reason);
      setGate('interrupted');
    };
    const captureEscape = () => {
      // Some browsers consume Escape. Never infer a keypress from fullscreenchange.
      void keyboard()
        ?.lock?.(['Escape'])
        .then(() => {
          if (disposed || !inRoom()) keyboard()?.unlock?.();
        })
        .catch(() => {});
    };
    const fullscreen = () => {
      if (ending.current) return;
      if (inRoom()) {
        if (!pending.current) {
          interrupted.current = false;
          setGate(null);
        }
        captureEscape();
      } else {
        keyboard()?.unlock?.();
        warn('fullscreen_interruption');
      }
    };
    const key = (event: KeyboardEvent) => {
      if (
        !event.isTrusted ||
        event.key !== 'Escape' ||
        event.repeat ||
        event.isComposing ||
        event.defaultPrevented ||
        !inRoom() ||
        interrupted.current ||
        ending.current ||
        document.hidden ||
        !document.hasFocus()
      )
        return;
      if (event.target instanceof HTMLSelectElement) return;
      ending.current = true;
      callbacks.current.onPause();
      leave();
      void recordExit();
    };
    const reconnect = () => {
      if (ending.current) void recordExit();
    };
    const visibility = () => {
      if (document.hidden) warn('tab_switch');
    };
    const blur = () => {
      window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        if (!document.hasFocus()) warn('focus_interruption');
      }, 800);
    };

    mic.current = () => warn('microphone_interruption');
    if (inRoom()) captureEscape();
    else setGate('resume');
    document.addEventListener('fullscreenchange', fullscreen);
    document.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', blur);
    window.addEventListener('online', reconnect);

    const element = room.current;
    return () => {
      disposed = true;
      mic.current = () => {};
      pending.current = null;
      window.clearTimeout(blurTimer);
      document.removeEventListener('fullscreenchange', fullscreen);
      document.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', blur);
      window.removeEventListener('online', reconnect);

      keyboard()?.unlock?.();
      if (element && document.fullscreenElement === element)
        void document.exitFullscreen().catch(() => {});
      setGate(null);
    };
  }, [active, token, leave, recordExit, saveWarning]);

  return {
    room,
    enter,
    leave,
    gate,
    error,
    ending,
    recordExit,
    warning,
    resume,
    resuming,
    reportedReason,
    setReportedReason,
    microphoneInterrupted: () => mic.current(),
    canPlay: () => inRoom() && !interrupted.current && !ending.current,
  };
}
