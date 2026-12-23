import { PrivacyLink } from '@/components/layout/PrivacyLink';
import { CheckCircle2, Database, MailCheck, ShieldCheck } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { AdminConsoleModel } from './useAdminConsole';
export function SystemSettings({ model }: { model: AdminConsoleModel }) {
  const {
    tab,
    diagnostics,
    supabaseConfigured,
    runSystemAction,
    testEmailTarget,
    setTestEmailTarget,
    adminUser,
    handleSaveSettings,
    settingsMap,
    setSettingsMap,
  } = model;
  return (
    <>
      {tab === 'system' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <MagicBentoPanel bodyClassName="space-y-4 p-6" radius={12}>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="font-sans text-[16px] font-semibold">
                Runtime & Supabase Diagnostics
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 font-mono text-[12px]">
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="text-[var(--muted)]">PostgreSQL</p>
                <p className="mt-1 font-semibold">
                  {diagnostics?.database?.postgresConnected
                    ? `Connected (${diagnostics.database.postgresLatencyMs ?? 0}ms)`
                    : 'Database connection unavailable'}
                </p>
              </div>
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="text-[var(--muted)]">Supabase Auth</p>
                <p className="mt-1 font-semibold">
                  {supabaseConfigured ? 'Configured & Live' : 'Not configured'}
                </p>
              </div>
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="text-[var(--muted)]">Node Runtime</p>
                <p className="mt-1 font-semibold">
                  {diagnostics?.runtime?.nodeVersion || 'N/A'} ·{' '}
                  {diagnostics?.runtime?.memoryHeapMb ?? 0} MB heap
                </p>
              </div>
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="text-[var(--muted)]">Email Delivery</p>
                <p className="mt-1 font-semibold">
                  {diagnostics?.integrations?.emailConfigured
                    ? `Ready (${diagnostics.integrations.emailProvider})`
                    : 'Missing config'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => void runSystemAction('/api/admin/settings/test-db')}
                className="r1-btn-secondary h-9 px-3 text-[13px]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Test Postgres
              </button>
              <button
                type="button"
                onClick={() => void runSystemAction('/api/admin/server/clear-rate-limits')}
                className="r1-btn-secondary h-9 px-3 text-[13px]"
              >
                Clear rate limits
              </button>
              <button
                type="button"
                onClick={() => void runSystemAction('/api/admin/server/clear-logs')}
                className="r1-btn-secondary h-9 px-3 text-[13px]"
              >
                Clear logs
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
              <input
                type="email"
                value={testEmailTarget}
                onChange={(e) => setTestEmailTarget(e.target.value)}
                placeholder="test@company.com"
                className="h-9 flex-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              />
              <button
                type="button"
                onClick={() =>
                  void runSystemAction('/api/admin/settings/test-email', {
                    recipientEmail: testEmailTarget.trim() || adminUser?.email,
                  })
                }
                className="r1-btn-secondary h-9 px-3 text-[13px]"
              >
                <MailCheck className="h-3.5 w-3.5" />
                Send test email
              </button>
            </div>
            <PrivacyLink />
          </MagicBentoPanel>

          <MagicBentoPanel
            as="form"
            onSubmit={handleSaveSettings}
            bodyClassName="space-y-4 p-6"
            radius={12}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="font-sans text-[16px] font-semibold">Platform Controls</h2>
            </div>
            <label className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3.5 text-[14px]">
              <span>Require Superadmin approval for new recruiters</span>
              <input
                type="checkbox"
                checked={settingsMap.require_admin_approval === '1'}
                onChange={(e) =>
                  setSettingsMap((prev) => ({
                    ...prev,
                    require_admin_approval: e.target.checked ? '1' : '0',
                  }))
                }
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
            <div>
              <label className="mb-1 block text-[13px] font-medium">Support email</label>
              <input
                type="email"
                value={settingsMap.support_email || ''}
                onChange={(e) =>
                  setSettingsMap((prev) => ({ ...prev, support_email: e.target.value }))
                }
                placeholder="support@roundone.ai"
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[13px] font-medium">Site tagline</label>
              <input
                type="text"
                value={settingsMap.site_tagline || ''}
                onChange={(e) =>
                  setSettingsMap((prev) => ({ ...prev, site_tagline: e.target.value }))
                }
                placeholder="Precision AI technical screening"
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              />
            </div>
            <button type="submit" className="r1-btn-primary h-10 text-[13px]">
              Save settings
            </button>
            <PrivacyLink />
          </MagicBentoPanel>
        </div>
      )}
    </>
  );
}
