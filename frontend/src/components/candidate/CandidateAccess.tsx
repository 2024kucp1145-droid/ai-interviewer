import type { ReactNode } from 'react';
import { CandidateNav } from './CandidateNav';
import { InterviewSpread } from '@/components/shared/InterviewSpread';

export function CandidateAccess({
  page,
  children,
}: {
  page: 'join' | 'reports';
  children: ReactNode;
}) {
  return (
    <InterviewSpread page={page}>
      <CandidateNav />
      <h1>{page === 'join' ? 'Join your interview' : 'My interview reports'}</h1>
      {children}
    </InterviewSpread>
  );
}
