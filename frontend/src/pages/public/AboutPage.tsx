import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Code2,
  Compass,
  FileCheck2,
  Globe2,
  KeyRound,
  Lock,
  Mail,
  MessageSquareText,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { PageShell } from '@/components/layout/PageShell';
import { SectionLink } from '@/components/layout/SectionLink';
import MagicBento, { MagicBentoPanel } from '@/components/reactbits/MagicBento';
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

const HIGHLIGHTS = [
  {
    value: '24/7',
    label: 'Candidate availability',
    detail: 'Applicants complete structured voice & coding screens on their own schedule—no calendar ping-pong.',
  },
  {
    value: '100%',
    label: 'Quote-verified scores',
    detail: 'Every rubric score links directly to exact transcript quotes and submitted code exercises.',
  },
  {
    value: '7-Step',
    label: 'Role setup wizard',
    detail: 'Combine AI-adaptive prompts, custom question banks, top-company problems, and DSA tasks in minutes.',
  },
  {
    value: 'Instant',
    label: 'Candidate feedback',
    detail: 'Candidates receive a clear performance breakdown by email right after finishing their interview.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: <Sparkles className="h-4 w-4 text-[var(--accent)]" />,
    title: 'Design the role your way',
    description:
      'Set experience level, target duration (10 to 60 min), rules, and compiler languages. Pick AI-dynamic questions, your own custom bank, top-company prompts, or LeetCode-style coding challenges.',
  },
  {
    step: '02',
    icon: <MessageSquareText className="h-4 w-4 text-[var(--accent)]" />,
    title: 'Candidates interview naturally',
    description:
      'Applicants join with one link—no heavy downloads. FlexHire conducts a structured voice conversation with adaptive follow-ups and a built-in multi-language code editor.',
  },
  {
    step: '03',
    icon: <FileCheck2 className="h-4 w-4 text-[var(--accent)]" />,
    title: 'Evidence-backed evaluation',
    description:
      'Responses are graded against a standardized rubric. Our anti-hallucination validator cross-checks every quoted passage against the real transcript before finalizing scores.',
  },
  {
    step: '04',
    icon: <Users className="h-4 w-4 text-[var(--accent)]" />,
    title: 'Clear decisions & instant reports',
    description:
      'Recruiters review clean skill-by-skill scorecards, transcripts, and code runs in one workspace—while candidates get an instant scorecard email showing where they stand.',
  },
];

const AUDIENCES = [
  {
    icon: <Zap className="h-4 w-4 text-[var(--accent)]" />,
    title: 'Fast-growing tech teams',
    description:
      'Screen hundreds of engineering, product, and analyst applicants without pulling senior engineers into repetitive first-round calls.',
  },
  {
    icon: <Globe2 className="h-4 w-4 text-[var(--accent)]" />,
    title: 'Campus & volume hiring',
    description:
      'Run fair, standardized placement drives and internship assessments across time zones with automatic proctoring rules and ranked shortlists.',
  },
  {
    icon: <Code2 className="h-4 w-4 text-[var(--accent)]" />,
    title: 'Candidates who deserve fairness',
    description:
      'Be judged on real problem-solving and communication—not just resume keywords—and receive transparent feedback instead of radio silence.',
  },
];

export function AboutPage() {
  useDocumentHead({
    title: 'About Us | FlexHire — AI Interviews & Clear Candidate Scorecards',
    description:
      'Learn about FlexHire: our mission to make first-round hiring fair, structured, and evidence-backed for recruiters and candidates alike.',
  });

  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    apiFetch<HealthStatus>('/health', { skipAuth: true })
      .then((res) => setHealth(res))
      .catch(() => {});
  }, []);

  return (
    <PageShell>
      {/* 1. Hero Section */}
      <section className="r1-section border-b border-[var(--border)]">
        <div className="r1-container">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[var(--muted)] uppercase">
            <Compass className="h-3.5 w-3.5 text-[var(--accent)]" />
            About FlexHire
          </div>

          <h1 className="mt-4 max-w-[20ch] font-display text-[42px] leading-[1.04] tracking-[-0.02em] text-[var(--text)] md:text-[60px]">
            Hiring built on real answers, not resume guesswork.
          </h1>

          <p className="mt-5 max-w-[66ch] text-[17px] leading-[1.65] text-[var(--muted)]">
            FlexHire is an AI-powered first-round interview platform designed to help hiring teams
            evaluate candidates consistently—and give every applicant a fair, structured, and
            transparent chance to show what they know.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/signup" className="r1-btn-primary no-underline">
              Start free trial <ArrowRight className="h-4 w-4" />
            </Link>
            <SectionLink section="inside-interview" className="r1-btn-secondary no-underline">
              See sample interview
            </SectionLink>
            <Link to="/pricing" className="r1-btn-secondary no-underline">
              View pricing
            </Link>
          </div>

          {/* Key Highlights Strip */}
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.label}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div className="font-display text-[32px] leading-none tracking-[-0.02em] text-[var(--text)]">
                  {item.value}
                </div>
                <div className="mt-2 font-sans text-[14px] font-semibold text-[var(--text)]">
                  {item.label}
                </div>
                <p className="mt-1.5 text-[13px] leading-[1.55] text-[var(--muted)]">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Our Story & Why We Built FlexHire */}
      <section className="r1-section border-b border-[var(--border)] bg-[var(--surface-subtle)]">
        <div className="r1-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--accent)] uppercase">
                Our Story
              </div>
              <h2 className="mt-2 font-display text-[32px] leading-[1.1] tracking-[-0.02em] text-[var(--text)] md:text-[40px]">
                Why we built FlexHire
              </h2>
              <p className="mt-3 text-[15px] leading-[1.65] text-[var(--muted)]">
                First-round hiring has been stuck between two broken extremes: automated keyword
                filters that miss great talent, and manual screening calls that burn out engineering
                and recruiting teams.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <MagicBentoPanel bodyClassName="p-6" radius={12}>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)]">
                  <Scale className="h-4 w-4 text-[var(--accent)]" />
                </div>
                <h3 className="mt-4 font-sans text-[16px] font-semibold text-[var(--text)]">
                  For Candidates: Beyond the PDF
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[var(--muted)]">
                  Great builders often get filtered out before anyone hears them explain their
                  thinking. FlexHire lets candidates interview anytime in a calm, structured format
                  and sends them an instant scorecard so they are never left wondering where they
                  stand.
                </p>
              </MagicBentoPanel>

              <MagicBentoPanel bodyClassName="p-6" radius={12}>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)]">
                  <Award className="h-4 w-4 text-[var(--accent)]" />
                </div>
                <h3 className="mt-4 font-sans text-[16px] font-semibold text-[var(--text)]">
                  For Teams: Signal You Can Trust
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[var(--muted)]">
                  Instead of skimming vague notes, recruiters and hiring managers get a
                  standardized skill breakdown, full transcript, live coding submissions, and
                  quote-verified evidence before deciding who moves to final rounds.
                </p>
              </MagicBentoPanel>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Mission & Core Values */}
      <section className="r1-section border-b border-[var(--border)]">
        <div className="r1-container">
          <div className="max-w-[62ch]">
            <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--accent)] uppercase">
              Mission &amp; Principles
            </div>
            <h2 className="mt-2 font-display text-[32px] leading-[1.1] tracking-[-0.02em] text-[var(--text)] md:text-[40px]">
              What we stand for
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-[var(--muted)]">
              AI in hiring should never be a black box. Every part of FlexHire is built around
              transparency, rubric consistency, and data security.
            </p>
          </div>

          <MagicBento
            className="mt-8"
            columns={4}
            minCellWidth={220}
            rowHeight={164}
            autoHeight
            interactive
            enableMagnetism={false}
            textAutoHide={false}
            gap={16}
            radius={12}
            items={[
              {
                id: 'fairness',
                label: '01 · Fairness',
                icon: <Scale className="h-4 w-4 text-[var(--accent)]" />,
                title: 'Standardized evaluation',
                description:
                  'Every applicant is assessed on clear role skills and consistent rubrics—not gut feel or formatting.',
              },
              {
                id: 'evidence',
                label: '02 · Verification',
                icon: <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />,
                title: 'Quote-checked scores',
                description:
                  'FlexHire verifies AI-quoted evidence against the actual transcript so reviewers can audit every score.',
              },
              {
                id: 'byok',
                label: '03 · Control',
                icon: <KeyRound className="h-4 w-4 text-[var(--accent)]" />,
                title: 'Encrypted BYOK vault',
                description:
                  'Workspace owners can bring, rotate, or remove their own AES-256-GCM encrypted Gemini API key anytime.',
              },
              {
                id: 'privacy',
                label: '04 · Privacy',
                icon: <Lock className="h-4 w-4 text-[var(--accent)]" />,
                title: 'Respectful data handling',
                description:
                  'Transcripts and scorecards stay isolated to your organization workspace with full deletion controls.',
              },
            ]}
          />
        </div>
      </section>

      {/* 4. How FlexHire Works End-to-End */}
      <section className="r1-section border-b border-[var(--border)] bg-[var(--surface-subtle)]">
        <div className="r1-container">
          <div className="max-w-[62ch]">
            <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--accent)] uppercase">
              Platform Walkthrough
            </div>
            <h2 className="mt-2 font-display text-[32px] leading-[1.1] tracking-[-0.02em] text-[var(--text)] md:text-[40px]">
              How FlexHire works from role setup to hire
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-[var(--muted)]">
              Whether you are screening 10 engineers or 1,000 campus applicants, the workflow stays
              fast, structured, and repeatable.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)]">
                    {item.icon}
                  </span>
                  <span className="font-mono text-[12px] font-semibold text-[var(--muted)]">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-sans text-[17px] font-semibold text-[var(--text)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[var(--muted)]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Who We Serve + Live Platform Status */}
      <section className="r1-section border-b border-[var(--border)]">
        <div className="r1-container">
          <div className="max-w-[60ch]">
            <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--accent)] uppercase">
              Who Uses FlexHire
            </div>
            <h2 className="mt-2 font-display text-[32px] leading-[1.1] tracking-[-0.02em] text-[var(--text)] md:text-[40px]">
              Built for modern teams and applicants
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {AUDIENCES.map((aud) => (
              <div
                key={aud.title}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)]">
                  {aud.icon}
                </div>
                <h3 className="mt-4 font-sans text-[16px] font-semibold text-[var(--text)]">
                  {aud.title}
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[var(--muted)]">
                  {aud.description}
                </p>
              </div>
            ))}
          </div>

          {/* Live Runtime Status & Transparency */}
          <MagicBentoPanel className="mt-10" bodyClassName="p-6" radius={12}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-sans text-[18px] font-semibold text-[var(--text)]">
                  Live Platform Status &amp; Trust
                </h3>
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  Real-time health check when you opened this page, plus direct links to our
                  policies.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[12px]">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1 font-semibold"
                  style={
                    health?.status === 'ok'
                      ? {
                          color: 'var(--status-green-text)',
                          backgroundColor: 'var(--status-green-bg)',
                          borderColor: 'transparent',
                        }
                      : undefined
                  }
                >
                  {health?.status === 'ok' && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {health?.status === 'ok' ? 'Service online' : 'Checking status'}
                </span>
                {health?.checks?.postgres?.connected && (
                  <span className="rounded-full border border-[var(--border)] px-3 py-1 text-[var(--text)]">
                    Database connected
                  </span>
                )}
                {health?.checks?.email?.configured && (
                  <span className="rounded-full border border-[var(--border)] px-3 py-1 text-[var(--text)]">
                    Email delivery active
                  </span>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-5">
              <div className="flex flex-wrap gap-3">
                <Link to="/signup" className="r1-btn-primary no-underline">
                  Create workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/careers" className="r1-btn-secondary no-underline">
                  Explore open roles
                </Link>
                <Link to="/privacy" className="r1-btn-secondary no-underline">
                  Privacy policy
                </Link>
                <Link to="/terms" className="r1-btn-secondary no-underline">
                  Terms of service
                </Link>
              </div>

              <a
                href="mailto:support@flexhire.live"
                className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--muted)] no-underline transition-colors hover:text-[var(--text)]"
              >
                <Mail className="h-4 w-4 text-[var(--accent)]" />
                support@flexhire.live
              </a>
            </div>
          </MagicBentoPanel>
        </div>
      </section>
    </PageShell>
  );
}
