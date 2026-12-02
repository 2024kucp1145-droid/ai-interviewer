import {
  Briefcase,
  FileText,
  Mic,
  Share2,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { RevealBlock } from '@/components/home/RevealBlock';

interface CapabilityItem {
  title: string;
  description: string;
  tag: string;
  icon: LucideIcon;
}

const CAPABILITIES: CapabilityItem[] = [
  {
    title: 'Natural voice conversations',
    description:
      'Asks thoughtful follow-up questions based on what applicants actually share, just like a great recruiter.',
    tag: 'Voice chat',
    icon: Mic,
  },
  {
    title: 'Ready for any department',
    description:
      'Pick templates for customer support, sales, operations, finance, product, or software roles in one click.',
    tag: '120+ templates',
    icon: Briefcase,
  },
  {
    title: 'Zero setup for candidates',
    description:
      'Applicants open one browser link on any laptop or phone — no apps to install and no passwords to remember.',
    tag: 'Frictionless',
    icon: Sparkles,
  },
  {
    title: 'Fair, built-in trust checks',
    description:
      'Gently notes tab switches and unusual activity so hiring teams stay confident without invasive monitoring.',
    tag: 'Honest screening',
    icon: ShieldCheck,
  },
  {
    title: 'Easy-to-read summaries',
    description:
      'Turns every 15-minute conversation into clear bullet points with exact quotes explaining the recommendation.',
    tag: 'Clear notes',
    icon: FileText,
  },
  {
    title: '1-click sharing with managers',
    description:
      'Share a clean scorecard link with hiring managers or teammates in seconds without exporting spreadsheets.',
    tag: 'Team friendly',
    icon: Share2,
  },
];

export function CapabilitiesSection() {
  return (
    <section
      id="capabilities"
      className="r1-section border-b border-[var(--border)] bg-[var(--surface)]"
      aria-labelledby="capabilities-heading"
    >
      <div className="r1-container">
        <RevealBlock className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-[60ch]">
            <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-[var(--accent)]">
              Designed for simplicity
            </p>
            <h2
              id="capabilities-heading"
              className="mt-2.5 font-display text-[38px] leading-[1.06] tracking-[-0.02em] text-[var(--text)] md:text-[46px]"
            >
              Everything your team needs to screen{' '}
              <em className="italic" style={{ color: 'var(--accent)' }}>
                faster.
              </em>
            </h2>
          </div>
          <p className="max-w-[42ch] text-[16px] leading-[1.6] text-[var(--muted)]">
            Built so any founder, HR manager, or recruiter can get reliable hiring answers without
            technical training.
          </p>
        </RevealBlock>

        <RevealBlock className="mt-10" delayIndex={1}>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--border)] md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="flex h-full flex-col justify-between bg-[var(--surface)] p-6 transition-colors duration-150 hover:bg-[var(--bg)] sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="text-[12px] font-medium text-[var(--muted)]">{item.tag}</span>
                    </div>
                    <h3 className="mt-5 text-[18px] leading-[1.3] font-semibold text-[var(--text)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[15px] leading-[1.6] text-[var(--muted)]">
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </RevealBlock>
      </div>
    </section>
  );
}
