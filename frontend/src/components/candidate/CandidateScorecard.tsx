import { ChevronDown, CheckCircle, BookOpen } from 'lucide-react';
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
const displayScore = (value: number | null) => (value == null ? 'Pending review' : value + '/100');
export function CandidateScorecard({ report }: { report: FinalReport }) {
  return (
    <div className="fh-report">
      <p>
        AI assessment score <strong>{displayScore(report.score)}</strong>
      </p>
      {report.questions.length > 0 && (
        <p className="text-sm text-[var(--muted)]">
          Open a question to review your answer and see what you could improve.
        </p>
      )}
      {report.questions.map((q, i) => (
        <details key={i}>
          <summary>
            <span>{i + 1}</span>
            {q.question}
            <ChevronDown aria-hidden="true" size={18} />
          </summary>
          <div>
            <h4>Your answer</h4>
            <p className="whitespace-pre-wrap">{q.answer || 'No answer recorded.'}</p>
            <h4>Coverage score · {displayScore(q.score)}</h4>
            {q.covered.length > 0 && (
              <>
                <h4>
                  <CheckCircle size={16} />
                  What you covered
                </h4>
                <ul>
                  {q.covered.map((point, index) => (
                    <li key={index}>{point}</li>
                  ))}
                </ul>
              </>
            )}
            {q.missing.length > 0 && (
              <>
                <h4>
                  <BookOpen size={16} />
                  Areas to review
                </h4>
                <ul>
                  {q.missing.map((point, index) => (
                    <li key={index}>{point}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
