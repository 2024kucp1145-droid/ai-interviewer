import { useState } from 'react';
import { apiFetch } from '@/lib/api';
type Group = { id: string; title: string };
export type TelegramStatus = { available: boolean; target?: Group | null };
export function TelegramSetup({
  status,
  token,
  refresh,
}: {
  status: TelegramStatus;
  token: string;
  refresh: () => Promise<void>;
}) {
  const [command, setCommand] = useState('');
  const [group, setGroup] = useState<Group>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const target = status.target;
  async function run(action: 'start' | 'find' | 'connect' | 'disconnect') {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const body =
        action === 'start'
          ? { action }
          : action === 'disconnect'
            ? { action, id: target?.id }
            : action === 'find'
              ? { action, command }
              : { action, command, ...group };
      const result = await apiFetch<Group & { username: string }>('/api/admin/incidents/telegram', {
        method: 'POST',
        body: JSON.stringify(body),
        tokenOverride: token,
      });
      if (action === 'start') {
        setCommand('/flexhire@' + result.username + ' ' + crypto.randomUUID().replaceAll('-', ''));
        setGroup(undefined);
      } else if (action === 'find') setGroup(result);
      else {
        setCommand('');
        setGroup(undefined);
        setNotice(
          action === 'connect'
            ? 'Telegram accepted the test. Future alerts will go to this group.'
            : 'Group disconnected.',
        );
        await refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update Telegram.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="ic-setup">
      <summary>Telegram alerts{target ? ' · ' + target.title : ''}</summary>
      {!status.available ? (
        <p>
          Create a dedicated bot with{' '}
          <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">
            @BotFather
          </a>{' '}
          using /newbot. Save its token as TELEGRAM_BOT_TOKEN in Vercel Production and redeploy.
          Keep the token private.
        </p>
      ) : target ? (
        <p>
          Sending to {target.title} ({target.id}).{' '}
          <button disabled={busy} onClick={() => void run('disconnect')}>
            Disconnect group
          </button>
        </p>
      ) : (
        <>
          <p>
            Add the dedicated bot to your private FlexHire group. Only include team members who
            should see incident alerts.
          </p>
          <button disabled={busy} onClick={() => void run('start')}>
            {command ? 'New command' : 'Get pairing command'}
          </button>
          {command && (
            <>
              <p>Send this command in the group within 10 minutes.</p>
              <code
                style={{
                  display: 'block',
                  overflowWrap: 'anywhere',
                  userSelect: 'all',
                  margin: '8px 0',
                }}
              >
                {command}
              </code>
              <button disabled={busy} onClick={() => void run('find')}>
                Check group
              </button>
              {group && (
                <p>
                  Confirm {group.title} ({group.id}) for alerts.{' '}
                  <button disabled={busy} onClick={() => void run('connect')}>
                    Send test and connect
                  </button>
                </p>
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </details>
  );
}
