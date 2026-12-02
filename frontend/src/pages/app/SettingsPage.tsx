import { useEffect, useState, type FormEvent } from 'react';
import { Copy, KeyRound, Trash2, Users, Webhook } from 'lucide-react';
import { RecruiterShell } from '@/components/layout/RecruiterShell';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';

interface TeamMember {
  id: string;
  email: string;
  full_name: string;
  org_role: string;
}

interface TeamInvite {
  id: string;
  email: string;
  org_role: string;
  expires_at: string;
}

interface WebhookItem {
  id: string;
  name: string;
  url: string;
  events: string;
  last_status?: number | null;
}

export function SettingsPage() {
  useDocumentHead({
    title: 'Workspace Settings — RoundOne AI',
    description: 'Manage organization profile, BYOK Gemini key vault, team roles, and webhooks.',
  });

  const { org, refreshMe } = useAuth();

  // Company profile
  const [companyName, setCompanyName] = useState(org?.name || '');
  const [website, setWebsite] = useState(org?.website || '');
  const [industry, setIndustry] = useState(org?.industry || 'Technology');

  // BYOK
  const [keyStatus, setKeyStatus] = useState<{ configured: boolean; masked?: string } | null>(null);
  const [geminiKey, setGeminiKey] = useState('');

  // Team
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('recruiter');

  // Webhooks
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [whName, setWhName] = useState('ATS Webhook');
  const [whUrl, setWhUrl] = useState('');

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = () => {
    apiFetch<{ configured: boolean; masked?: string }>('/org/provider-key')
      .then((res) => setKeyStatus(res))
      .catch(() => {});
    apiFetch<{ members: TeamMember[]; invites: TeamInvite[] }>('/org/team')
      .then((res) => {
        setMembers(res.members || []);
        setInvites(res.invites || []);
      })
      .catch(() => {});
    apiFetch<{ webhooks: WebhookItem[] }>('/org/webhooks')
      .then((res) => setWebhooks(res.webhooks || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (org) {
      setCompanyName(org.name || '');
      setWebsite(org.website || '');
      setIndustry(org.industry || 'Technology');
    }
  }, [org]);

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiFetch('/auth/company-profile', {
        method: 'POST',
        body: JSON.stringify({ companyName, website, industry }),
      });
      await refreshMe();
      setNotice('Organization profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update organization.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveKey = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ masked?: string }>('/org/provider-key', {
        method: 'POST',
        body: JSON.stringify({ provider: 'gemini', apiKey: geminiKey.trim() }),
      });
      setGeminiKey('');
      setKeyStatus({ configured: true, masked: res.masked });
      setNotice('Gemini API key validated and encrypted (AES-256-GCM).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Key validation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteKey = async () => {
    await apiFetch('/org/provider-key', { method: 'DELETE' });
    setKeyStatus({ configured: false });
    setNotice('Stored BYOK key removed.');
  };

  const handleInviteMember = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ signupUrl?: string }>('/org/team/invite', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail.trim(), org_role: inviteRole }),
      });
      setInviteEmail('');
      setNotice(
        res.signupUrl
          ? `Team invite created. Share URL: ${window.location.origin}/signup${res.signupUrl.replace('/?', '?')}`
          : 'Team invite created.',
      );
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invite failed.');
    }
  };

  const handleRemoveTeam = async (targetId: string) => {
    await apiFetch(`/org/team/${encodeURIComponent(targetId)}`, { method: 'DELETE' });
    loadAll();
  };

  const handleCreateWebhook = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ webhook: WebhookItem & { secret?: string } }>('/org/webhooks', {
        method: 'POST',
        body: JSON.stringify({ name: whName, url: whUrl }),
      });
      setWhUrl('');
      setNotice(`Webhook saved cleanly. Signing secret: ${res.webhook?.secret || '(hidden)'}`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Webhook creation failed.');
    }
  };

  const careersUrl = org?.id ? `${window.location.origin}/careers/${org.id}` : '';

  return (
    <RecruiterShell
      title="Workspace Settings"
      subtitle="Company profile, encrypted BYOK credentials, RBAC team roster, and outbound webhooks."
    >
      {error && (
        <div
          className="mb-5 rounded-[8px] border px-4 py-3 text-[14px]"
          style={{
            borderColor: 'var(--status-red-text)',
            backgroundColor: 'var(--status-red-bg)',
            color: 'var(--status-red-text)',
          }}
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          className="mb-5 rounded-[8px] border px-4 py-3 text-[14px]"
          style={{
            borderColor: 'var(--status-green-text)',
            backgroundColor: 'var(--status-green-bg)',
            color: 'var(--status-green-text)',
          }}
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Org Profile & Careers Portal */}
        <form
          onSubmit={handleSaveOrg}
          className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2 className="font-sans text-[17px] font-semibold text-[var(--text)]">
            Organization &amp; Public Careers Portal
          </h2>
          <div>
            <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
              Organization Name
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Website
              </label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.com"
                className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                Industry
              </label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
              />
            </div>
          </div>

          {careersUrl && (
            <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[12px]">
              <span className="truncate text-[var(--muted)]">{careersUrl}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(careersUrl);
                  setNotice('Copied public careers portal URL.');
                }}
                className="inline-flex shrink-0 items-center gap-1 text-[var(--text)]"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
          )}

          <button type="submit" disabled={busy} className="r1-btn-primary text-[14px]">
            Save profile
          </button>
        </form>

        {/* BYOK API Vault */}
        <form
          onSubmit={handleSaveKey}
          className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-sans text-[17px] font-semibold text-[var(--text)]">
              <KeyRound className="h-4 w-4 text-[var(--accent)]" />
              BYOK Gemini Vault (AES-256-GCM)
            </h2>
            {keyStatus?.configured && (
              <span className="font-mono text-[12px]" style={{ color: 'var(--status-green-text)' }}>
                Active ({keyStatus.masked})
              </span>
            )}
          </div>
          <p className="text-[14px] text-[var(--muted)]">
            Validate and store your own Gemini API key encrypted at rest inside your organization
            vault.
          </p>
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIza..."
            required
            className="h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[14px]"
          />
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="r1-btn-primary text-[14px]">
              Validate &amp; encrypt key
            </button>
            {keyStatus?.configured && (
              <button type="button" onClick={handleDeleteKey} className="r1-btn-secondary text-[14px]">
                Revoke key
              </button>
            )}
          </div>
        </form>

        {/* Team Management */}
        <div className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="inline-flex items-center gap-2 font-sans text-[17px] font-semibold text-[var(--text)]">
            <Users className="h-4 w-4 text-[var(--accent)]" />
            Team &amp; Permissions
          </h2>

          <form onSubmit={handleInviteMember} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="h-[40px] flex-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="h-[40px] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[13px]"
            >
              <option value="recruiter">Recruiter</option>
              <option value="reviewer">Reviewer</option>
              <option value="owner">Owner</option>
            </select>
            <button type="submit" className="r1-btn-primary h-[40px] px-4 text-[13px]">
              Invite
            </button>
          </form>

          <div className="divide-y divide-[var(--border)] rounded-[8px] border border-[var(--border)] bg-[var(--bg)]">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{m.full_name || m.email}</p>
                  <p className="truncate font-mono text-[11px] text-[var(--muted)]">{m.email}</p>
                </div>
                <span className="font-mono text-[11px] uppercase text-[var(--muted)]">
                  {m.org_role}
                </span>
              </div>
            ))}
            {invites.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]">
                <span className="truncate font-mono text-[12px] text-[var(--muted)]">
                  Pending: {inv.email} ({inv.org_role})
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveTeam(inv.id)}
                  className="text-[var(--muted)] hover:text-[var(--status-red-text)]"
                  aria-label={`Cancel invite ${inv.email}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Outbound Webhooks */}
        <div className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="inline-flex items-center gap-2 font-sans text-[17px] font-semibold text-[var(--text)]">
            <Webhook className="h-4 w-4 text-[var(--accent)]" />
            ATS &amp; Event Webhooks
          </h2>

          <form onSubmit={handleCreateWebhook} className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="Label"
                className="h-[40px] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px] sm:w-36"
              />
              <input
                type="url"
                required
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://hooks.ats.com/roundone"
                className="h-[40px] flex-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px]"
              />
              <button type="submit" className="r1-btn-primary h-[40px] px-4 text-[13px]">
                Add
              </button>
            </div>
          </form>

          <div className="divide-y divide-[var(--border)] rounded-[8px] border border-[var(--border)] bg-[var(--bg)]">
            {webhooks.length === 0 ? (
              <p className="p-3.5 text-[13px] text-[var(--muted)]">No webhooks registered.</p>
            ) : (
              webhooks.map((w) => (
                <div key={w.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]">
                  <div className="min-w-0">
                    <p className="font-semibold">{w.name}</p>
                    <p className="truncate font-mono text-[11px] text-[var(--muted)]">{w.url}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/org/webhooks/${encodeURIComponent(w.id)}`, {
                        method: 'DELETE',
                      });
                      loadAll();
                    }}
                    className="text-[var(--muted)] hover:text-[var(--status-red-text)]"
                    aria-label={`Delete webhook ${w.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </RecruiterShell>
  );
}
