import { Component, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { report } from './recovery';

export class ScreenBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    // Recover stale lazy imports after a release only on the read-only list route.
    if (
      location.pathname === '/app/interviews' &&
      !location.search &&
      /Failed to fetch dynamically imported module|Importing a module script failed/i.test(
        error.message,
      )
    ) {
      try {
        const key = 'flexhire.interviews.chunk-retry';
        if (Date.now() - Number(sessionStorage.getItem(key) || 0) > 60000) {
          sessionStorage.setItem(key, String(Date.now()));
          location.reload();
          return;
        }
      } catch {
        // Keep the manual recovery button when session storage is unavailable.
      }
    }
    report('render', error?.stack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="r1-container py-16" role="alert">
        <h1 className="text-2xl font-semibold">This screen couldn’t load</h1>
        <p className="my-4">Check your connection. Reloading may clear unsaved edits.</p>
        <button className="r1-btn-primary" onClick={() => location.reload()}>
          Reload screen
        </button>
      </main>
    );
  }
}
export function RecoveryNotice() {
  const [text, setText] = useState('');
  const [target, setTarget] = useState<Element>(document.body);
  useEffect(() => {
    let timer: number | undefined;
    const sync = () => setTarget(document.fullscreenElement || document.body);
    const show = (event: Event) => {
      const { text, ms } = (event as CustomEvent).detail;
      window.clearTimeout(timer);
      sync();
      setText(text);
      if (ms) timer = window.setTimeout(() => setText(''), ms);
    };
    window.addEventListener('flexhire:recovery', show);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('flexhire:recovery', show);
      document.removeEventListener('fullscreenchange', sync);
    };
  }, []);
  return text
    ? createPortal(
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-[9999] max-w-[92vw] -translate-x-1/2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm text-[var(--text)] shadow-lg"
        >
          {text}
        </div>,
        target,
      )
    : null;
}
