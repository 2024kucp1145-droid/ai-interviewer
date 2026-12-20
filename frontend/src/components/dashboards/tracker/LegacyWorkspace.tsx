import { useEffect, useRef } from 'react';

export function LegacyWorkspaceTabHost({
  tabName,
  onSyncTrigger,
}: {
  tabName: 'jobs' | 'candidates' | 'keys' | 'metrics';
  onSyncTrigger?: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const pane = document.getElementById(`tab-${tabName}`);
    const mainEl = document.querySelector('body > main');
    if (!host || !pane || !mainEl) return undefined;

    const prevDisplay = pane.style.display;
    host.appendChild(pane);
    pane.style.display = 'block';

    if (typeof (window as any).switchTab === 'function') {
      onSyncTrigger?.();
      (window as any).switchTab(tabName);
    }

    return () => {
      pane.style.display = prevDisplay || 'none';
      if (pane.parentElement === host) {
        mainEl.appendChild(pane);
      }
    };
  }, [tabName, onSyncTrigger]);

  return (
    <section className="@container min-w-0 px-4 pt-4 pb-8 sm:px-6 sm:pt-6 lg:px-10">
      <div ref={hostRef} id="jt-workspace-slot" className="jt-legacy-slot" />
    </section>
  );
}
