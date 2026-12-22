import { useCallback, useEffect, useRef, useState } from 'react';
import { report } from '@/lib/incidents/recovery';

function browserStatus() {
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen)
    return 'Fullscreen unavailable. Open this link in a desktop browser and allow fullscreen.';
  if (
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined' ||
    !window.isSecureContext
  )
    return 'Fullscreen supported. For voice and camera, use an up-to-date browser over HTTPS.';
  return 'Fullscreen and media recording supported.';
}

export function useConnectionCheck() {
  const [browser, setBrowser] = useState(browserStatus);
  const [network, setNetwork] = useState('');
  const [offline, setOffline] = useState(!navigator.onLine);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setBrowser(browserStatus());
    setOffline(!navigator.onLine);
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    window.addEventListener('online', retry);
    window.addEventListener('offline', retry);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('offline', retry);
    };
  }, [retry]);

  useEffect(() => {
    if (offline) {
      setNetwork('Offline. Reconnect to continue.');
      return;
    }
    let cancelled = false;
    let controller: AbortController;
    let timer: number;
    setNetwork('Checking connection…');
    async function probe() {
      const times: number[] = [];
      for (let i = 0; i < 3; i++) {
        controller = new AbortController();
        timer = window.setTimeout(() => controller.abort(), 3500);
        const start = performance.now();
        try {
          // Sample the site without repeatedly running the database health query.
          const response = await fetch('/img/flexhire-icon.svg', {
            method: 'HEAD',
            cache: 'no-store',
            signal: controller.signal,
            referrerPolicy: 'no-referrer',
          });
          if (response.ok) times.push(Math.round(performance.now() - start));
        } catch {
          /* Report missed samples together. */
        } finally {
          clearTimeout(timer);
        }
        if (cancelled) return;
        if (i < 2) {
          setNetwork('Checking connection… ' + (i + 1) + '/3');
          await new Promise<void>((resolve) => {
            timer = window.setTimeout(resolve, 450);
          });
          if (cancelled) return;
        }
      }
      if (!times.length) setNetwork('Site unreachable. Check your network and retry.');
      else if (
        times.length < 3 ||
        Math.max(...times) > 1000 ||
        Math.max(...times) - Math.min(...times) > 400
      )
        setNetwork(
          'Slow or uneven response (' + times.length + '/3). Try a stronger connection and retry.',
        );
      else
        setNetwork(
          'Stable · ' +
            Math.round(times.reduce((a, b) => a + b, 0) / 3) +
            ' ms average over 3 checks',
        );
    }
    void probe();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller?.abort();
    };
  }, [attempt, offline]);
  return { browser, network, offline, retry };
}

function deviceError(error: unknown) {
  switch ((error as DOMException)?.name) {
    case 'NotAllowedError':
      return 'Access blocked. Allow access in site settings and retry.';
    case 'NotFoundError':
      return 'Device not found. Connect one and retry.';
    case 'NotReadableError':
      return 'Device busy. Close other apps and retry.';
    default:
      return 'Could not start. Check your device and browser permissions, then retry.';
  }
}

// Each test owns its stream, including any permission request that resolves late.
export function useDeviceTest(kind: 'audio' | 'video') {
  const video = useRef<HTMLVideoElement>(null);
  const meter = useRef<HTMLMeterElement>(null);
  const cleanup = useRef<() => void>(() => {});
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [clip, setClip] = useState('');
  const url = useRef('');
  const audio = kind === 'audio';
  const dispose = useCallback(() => {
    cleanup.current();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = '';
  }, []);
  useEffect(() => dispose, [dispose]);
  const reset = () => {
    dispose();
    setClip('');
    setMessage('');
    setRunning(false);
  };
  const start = async () => {
    reset();
    if (!navigator.mediaDevices?.getUserMedia || (audio && typeof MediaRecorder === 'undefined')) {
      setMessage('Unavailable in this browser. Try a current desktop browser over HTTPS.');
      return;
    }
    setRunning(true);
    setMessage('Waiting for permission…');
    let active = true;
    let stream: MediaStream | undefined;
    let ctx: AudioContext | undefined;
    let recorder: MediaRecorder | undefined;
    let frame: number;
    let timer: number;
    let detected = false;
    const preview = video.current;
    const release = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      if (recorder?.state === 'recording') recorder.stop();
      stream?.getTracks().forEach((track) => track.stop());
      if (preview) preview.srcObject = null;
      if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
    };
    cleanup.current = () => {
      active = false;
      release();
    };
    const finish = (text: string) => {
      if (!active) return;
      cleanup.current();
      setRunning(false);
      setMessage(text);
    };
    timer = window.setTimeout(
      () => finish('Permission timed out. Check site settings and retry.'),
      30000,
    );
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio, video: !audio });
      if (!active) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.getTracks().forEach((track) => {
        track.onended = () => finish('Device disconnected. Reconnect and retry.');
      });
      clearTimeout(timer);
      if (!audio && preview) {
        preview.srcObject = stream;
        timer = window.setTimeout(
          () => finish('Preview timed out. Check your camera and retry.'),
          8000,
        );
        await preview.play();
        if (!active) return;
        clearTimeout(timer);
        setMessage('Camera working. Preview closes after 10 seconds.');
        timer = window.setTimeout(() => finish('Camera checked. Preview off.'), 10000);
        return;
      }
      if (!audio) throw new Error();
      ctx = new AudioContext();
      timer = window.setTimeout(() => finish('Audio timed out. Retry the microphone check.'), 5000);
      await ctx.resume();
      if (!active) return;
      clearTimeout(timer);
      const analyser = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const measure = () => {
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
        if (meter.current) meter.current.value = Math.min(1, rms * 6);
        if (rms > 0.01 && !detected) {
          detected = true;
          setMessage('Sound detected. Keep speaking until the recording stops.');
        }
        frame = requestAnimationFrame(measure);
      };
      recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (active && e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => finish('Recording failed. Check your microphone and retry.');
      recorder.onstop = () => {
        if (!active) return;
        if (!chunks.length) return finish('No recording received. Retry the microphone check.');
        url.current = URL.createObjectURL(
          new Blob(chunks, { type: recorder?.mimeType || chunks[0].type }),
        );
        setClip(url.current);
        finish(
          detected
            ? 'Sound detected. Play your answer back below.'
            : 'Very quiet. Check mute and input volume, then retry.',
        );
      };
      recorder.start();
      setMessage('Recording for 10 seconds. Answer the question out loud.');
      measure();
      timer = window.setTimeout(() => {
        if (recorder?.state === 'recording') recorder.stop();
      }, 10000);
    } catch (error) {
      if (active && audio) report('microphone');
      finish(deviceError(error));
    }
  };
  return { video, meter, running, message, clip, start, reset };
}
