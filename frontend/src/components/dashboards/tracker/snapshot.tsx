import type { EstimateSection } from '@/components/dashboards/jobtracker-dashboard/data';
import { type WorkspaceSnapshot, type RoundOneJob } from './types';

export function readSnapshot(): WorkspaceSnapshot {
  if (
    typeof window !== 'undefined' &&
    typeof (window as any).getRoundOneWorkspaceSnapshot === 'function'
  ) {
    return (window as any).getRoundOneWorkspaceSnapshot();
  }
  return {
    isAuthenticated:
      typeof document !== 'undefined' && document.body.classList.contains('is-authenticated'),
    token: typeof localStorage !== 'undefined' ? localStorage.getItem('roundone_token') : null,
    user: null,
    org: null,
    jobs: [],
    interviews: [],
  };
}

export function buildEstimateSectionsForJob(job: RoundOneJob): EstimateSection[] {
  const skills = String(job.skills || 'Problem Solving, System Design, Communication')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const mins = Number(job.max_minutes || 20);
  const qCount = Number(job.max_questions || 6);

  return [
    {
      id: 'sec-voice',
      number: '01',
      title: 'Adaptive Voice AI & Technical Deep-Dive',
      items: [
        {
          id: `${job.id}-voice-probe`,
          number: '01',
          name: 'Alex Voice AI Conversational Probe',
          unit: 'EA',
          quantity: qCount,
          price: 0.15,
          markupPercent: 0,
          tax: 'included',
        },
        ...skills.slice(0, 3).map((sk, idx) => ({
          id: `${job.id}-sk-${idx}`,
          number: `0${idx + 2}`,
          name: `Rubric Dimension: ${sk}`,
          unit: 'HR',
          quantity: Math.max(1, Math.round(mins / 15)),
          price: 0.1,
          markupPercent: 0,
          tax: 'included',
        })),
      ],
    },
    {
      id: 'sec-judge',
      number: '02',
      title: 'Code Execution & Proctoring Telemetry',
      items: [
        {
          id: `${job.id}-sandbox`,
          number: '01',
          name: job.leetcode_problem
            ? `DSA Challenge: ${job.leetcode_problem.split(':')[0]}`
            : 'Multi-Language Live Sandbox Judge',
          unit: 'EA',
          quantity: job.terminal_required ? 1 : 0,
          price: 0.1,
          markupPercent: 0,
          tax: 'included',
        },
        {
          id: `${job.id}-integrity`,
          number: '02',
          name: 'Keystroke Dynamics & Camera Audit',
          unit: 'LS',
          quantity: 1,
          price: 0.05,
          markupPercent: 0,
          tax: 'included',
        },
      ],
    },
  ];
}
