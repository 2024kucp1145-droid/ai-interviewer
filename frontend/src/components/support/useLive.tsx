import { useEffect, useRef, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase';

// Broadcast payloads never carry customer data. Fetch the thread again with the normal permissions.
export function useLive(topic: string | undefined, admin: boolean, refresh: () => Promise<void>) {
  const latest = useRef(refresh);
  latest.current = refresh;
  const [state, setState] = useState('Connecting…');
  useEffect(() => {
    if (!topic) return;
    let stopped = false,
      connected = false,
      running = false,
      queued = false;
    let cleanup = () => {};
    let timer: number;
    async function sync() {
      if (stopped || document.hidden) return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      window.clearTimeout(timer);
      try {
        await latest.current();
        if (!stopped) setState(connected ? 'Live chat' : 'Auto-refresh');
      } catch {
        if (!stopped) setState('Reconnecting…');
      } finally {
        running = false;
        if (!stopped) timer = window.setTimeout(sync, queued ? 500 : connected ? 15000 : 4000);
        queued = false;
      }
    }
    timer = window.setTimeout(sync, 4000);
    document.addEventListener('visibilitychange', sync);
    void getSupabaseBrowserClient(false, admin)
      .then(({ client }) => {
        if (!client || stopped) return;
        const stream = client.channel(topic);
        cleanup = () => {
          void client.removeChannel(stream);
        };
        stream
          .on('broadcast', { event: 'changed' }, () => void sync())
          .subscribe((status) => {
            if (stopped) return;
            connected = status === 'SUBSCRIBED';
            void sync();
          });
      })
      .catch(() => {
        /* The scheduled refresh still runs. */
      });
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
      cleanup();
    };
  }, [topic, admin]);
  return state;
}
