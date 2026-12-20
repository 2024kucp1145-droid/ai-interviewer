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
        type === 'focus_interruption'
          ? 'Interview window lost focus.'
          : 'Fullscreen was interrupted.';
      callbacks.current.onWarning(reason);
      setGate('interrupted');
      void apiFetch('/i/' + encodeURIComponent(token) + '/proctor-event', {
        method: 'POST',
        skipAuth: true,
        keepalive: true,
        body: JSON.stringify({ type, reason }),
      }).catch(() => {});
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
        interrupted.current = false;
        setGate(null);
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
      if (document.hidden) warn('focus_interruption');
    };
    const blur = () => {
      window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        if (!document.hasFocus()) warn('focus_interruption');
      }, 800);
    };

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
  }, [active, token, leave, recordExit]);

  return {
    room,
    enter,
    leave,
    gate,
    error,
    ending,
    recordExit,
    canPlay: () => inRoom() && !interrupted.current && !ending.current,
  };
}
