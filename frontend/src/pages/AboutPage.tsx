import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, KeyRound, Lock, MicOff } from 'lucide-react';
import { PageShell } from '@/components/layout/PageShell';
import { apiFetch } from '@/lib/api';
import { useDocumentHead } from '@/lib/seo';

interface HealthStatus {
  status: string;
  checks?: {
    sqlite?: { connected: boolean };
    postgres?: { connected: boolean; configured: boolean };
    email?: { configured: boolean; provider?: string };
  };
}

export function AboutPage() {
  useDocumentHead({
    title: 'About & Security Architecture — RoundOne AI',
    description:
      'Learn how RoundOne AI enforces quote-verified AI scoring, zero audio storage privacy, AES-256-GCM BYOK encryption, and human-in-the-loop accountability.',
  });

  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    apiFetch<HealthStatus>('/health', { skipAuth: true })
      .then((res) => setHealth(res))
      .catch(() => {});
  }, []);

  return (
    <PageShell>
      <section className="r1-section border-b border-[var(--border)]">
        <div className="r1-container">
          <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-[var(--accent)]">
            Architecture &amp; Principles
          </p>
          <h1 className="mt-2.5 max-w-[18ch] font-display text-[44px] leading-[1.03] tracking-[-0.02em] text-[var(--text)] md:text-[60px]">
            Built so every automated score can be{' '}
            <em className="italic" style={{ color: 'var(--accent)' }}>
              audited.
            </em>
          </h1>
          <p className="mt-4 max-w-[60ch] text-[17px] leading-[1.6] text-[var(--muted)]">
            RoundOne AI treats automated interviews as structured evidence collection—not autonomous
            hiring judgment. Every claim inside a candidate dossier links straight back to verbatim
            turns and executed tests.
          </p>

          <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--border)] md:grid-cols-3">
            <div className="bg-[var(--surface)] p-6 sm:p-7">
              <MicOff className="h-5 w-5 text-[var(--accent)]" />
              <h2 className="mt-4 font-sans text-[19px] font-semibold text-[var(--text)]">
                Zero raw audio retention
              </h2>
              <p className="mt-2 text-[15px] leading-[1.6] text-[var(--muted)]">
                Live transcription turns speech into structured text without archiving candidate
                voice recordings on third-party media servers.
              </p>
            </div>

            <div className="bg-[var(--surface)] p-6 sm:p-7">
              <KeyRound className="h-5 w-5 text-[var(--accent)]" />
              <h2 className="mt-4 font-sans text-[19px] font-semibold text-[var(--text)]">
                AES-256-GCM BYOK vault
              </h2>
              <p className="mt-2 text-[15px] leading-[1.6] text-[var(--muted)]">
                Organizations can supply customer-owned Gemini credentials stored encrypted at rest
                and revocable on demand inside workspace settings.
              </p>
            </div>

            <div className="bg-[var(--surface)] p-6 sm:p-7">
              <Lock className="h-5 w-5 text-[var(--accent)]" />
              <h2 className="mt-4 font-sans text-[19px] font-semibold text-[var(--text)]">
                Quote-verified scoring
              </h2>
              <p className="mt-2 text-[15px] leading-[1.6] text-[var(--muted)]">
                Our server-side verification gate inspects model citations against recorded turn
                transcripts before finalizing confidence scores.
              </p>
            </div>
          </div>

          {/* Live Runtime Status */}
          <div className="mt-12 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-sans text-[18px] font-semibold text-[var(--text)]">
                  Live backend telemetry
                </h2>
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  Real-time health check from the running Express + Supabase API cluster.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[12px]">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold"
                  style={{
                    color: 'var(--status-green-text)',
                    backgroundColor: 'var(--status-green-bg)',
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  API {health?.status === 'ok' ? 'OK' : 'CHECKING'}
                </span>
                {health?.checks?.postgres?.connected && (
                  <span className="rounded-full border border-[var(--border)] px-3 py-1 text-[var(--text)]">
                    Supabase Postgres Connected
                  </span>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border)] pt-5">
              <Link to="/signup" className="r1-btn-primary no-underline">
                Start free trial <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/privacy" className="r1-btn-secondary no-underline">
                Read DPDP Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
