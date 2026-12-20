export interface FinalReport {
  score: number | null;
  questions: {
    question: string;
    answer: string;
    score: number | null;
    covered: string[];
    missing: string[];
  }[];
}

export function CandidateScorecard({ report }: { report: FinalReport }) {
  return (
    <>
      <p>
        AI assessment score{' '}
        <strong>{report.score == null ? 'Pending review' : report.score + '/100'}</strong>
      </p>
      {report.questions.map((q, i) => (
        <details key={i}>
          <summary className="cursor-pointer">
            {i + 1}. {q.question}
          </summary>
          <p className="mt-2">Your answer: {q.answer}</p>
          <p>Coverage score: {q.score == null ? 'Pending review' : q.score + '/100'}</p>
          {q.covered.length > 0 && <p>Covered: {q.covered.join('; ')}</p>}
          {q.missing.length > 0 && <p>Areas to review: {q.missing.join(', ')}</p>}
        </details>
      ))}
    </>
  );
}
