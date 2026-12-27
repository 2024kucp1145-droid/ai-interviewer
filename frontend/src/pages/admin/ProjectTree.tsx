import { useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import { TreeView, type Plan } from './TreeView';
import type { Controls } from './Handoffs';
import type { AdminUser } from './types';

const endpoint = '/api/admin/project-tree';
const messages = {
  send: 'Offer sent. Waiting for approval.',
  accept: 'Task accepted and added to your branch.',
  decline: 'Offer declined.',
  cancel: 'Offer withdrawn.',
  link: 'Team accounts updated.',
};
export function ProjectTree({ token, user }: { token: string; user: AdminUser | null }) {
  const [data, setData] = useState<Plan>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    try {
      const plan = await apiFetch<Plan>(endpoint, { tokenOverride: token, signal: ctrl.signal });
      if (!ctrl.signal.aborted) {
        setData(plan);
        setError(false);
      }
    } catch {
      if (!ctrl.signal.aborted) setError(true);
    } finally {
      if (request.current === ctrl) request.current = null;
    }
  }, [token]);
  useEffect(() => {
    void refresh();
    const visible = () => {
      if (!document.hidden && !request.current) void refresh();
    };
    const timer = window.setInterval(visible, 60000);
    document.addEventListener('visibilitychange', visible);
    return () => {
      request.current?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [refresh]);
  useEffect(() => {
    if (!message) return;
    const clear = window.setTimeout(() => setMessage(''), 7000);
    return () => clearTimeout(clear);
  }, [message]);
  const submit: Controls['submit'] = async (change) => {
    if (busy || !data?.handoffs) return;
    setBusy(true);
    setMessage('');
    try {
      await apiFetch(endpoint + '/handoffs', {
        tokenOverride: token,
        method: 'POST',
        body: JSON.stringify({ ...change, revision: data.handoffs.revision }),
      });
      setMessage(messages[change.action]);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not update this offer.');
    } finally {
      await refresh();
      setBusy(false);
    }
  };
  if (error)
    return (
      <div role="alert" className="p-8">
        Could not load the project tree.{' '}
        <button className="r1-btn-secondary" onClick={() => void refresh()}>
          Retry
        </button>
      </div>
    );
  return data ? (
    <TreeView
      key={user?.id}
      data={data}
      user={user}
      controls={{ submit, busy, message, refresh }}
    />
  ) : (
    <p role="status" className="p-8">
      Loading project tree…
    </p>
  );
}
