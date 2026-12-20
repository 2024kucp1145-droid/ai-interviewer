import {
  AudioLines,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  Mic,
  Send,
  Sparkles,
} from 'lucide-react';

const waveform = [
  12, 22, 38, 58, 35, 20, 45, 75, 96, 56, 33, 19, 15, 25, 17, 36, 22, 68, 89, 61, 42, 26, 17, 25,
  42, 68, 94, 73, 36, 23, 38, 55, 30, 16, 23, 11,
];
export function VoicePrint() {
  return (
    <span className="fh-voiceprint" aria-hidden="true">
      {waveform.map((peak, index) => (
        <i key={index} style={{ height: peak + '%', animationDelay: -index * 0.17 + 's' }} />
      ))}
    </span>
  );
}

export function CandidatePhoto() {
  return <span className="fh-maya" aria-hidden="true" />;
}

export function ScoreRing() {
  return (
    <span className="fh-score-ring">
      <strong>88</strong>
      <small>/100</small>
    </span>
  );
}

export function SkillBars() {
  return (
    <div className="fh-bars">
      {(
        [
          ['Research', 90],
          ['Prototyping', 86],
          ['Communication', 88],
        ] as const
      ).map(([label, score]) => (
        <div key={label}>
          <span>{label}</span>
          <b>{score}</b>
          <i>
            <span style={{ width: score + '%' }} />
          </i>
        </div>
      ))}
    </div>
  );
}

export function InterviewDemoSection() {
  return (
    <>
      <div className="fh-window-label">
        <AudioLines /> FlexHire interviewer <small>3 of 6</small>
      </div>
      <p className="fh-prompt">How did user research change a design you shipped?</p>
      <div className="fh-reply">
        <div className="fh-person">
          <CandidatePhoto />
          <strong>Maya Rao</strong>
          <VoicePrint />
        </div>
        <p>
          “I watched five shoppers miss the guest checkout link. We moved it above the form, and{' '}
          <mark>completed orders rose 12%</mark> in our A/B test.”
        </p>
      </div>
    </>
  );
}

export function CalendarDemo() {
  return (
    <>
      <div className="fh-window-label">
        <CalendarDays /> Monday <small>Recruiter calendar</small>
      </div>
      <div className="fh-calendar">
        <span
          className="fh-recruiter"
          role="img"
          aria-label="A recruiter juggling a busy day of interviews"
        />
        <div>
          {['Screening call', 'Reschedule', 'Screening call', 'Write up notes'].map(
            (item, index) => (
              <div key={index}>
                <Clock3 size={15} /> {9 + index}:00 <strong>{item}</strong>
              </div>
            ),
          )}
        </div>
      </div>
    </>
  );
}

export function InviteDemo() {
  return (
    <>
      <div className="fh-window-label">
        <Send /> Interview invitation{' '}
        <small>
          <CheckCheck size={17} /> Sent
        </small>
      </div>
      <div className="fh-person">
        <CandidatePhoto />
        <div>
          <strong>Maya Rao</strong>
          <p>Product designer</p>
        </div>
      </div>
      <div className="fh-reply">
        <strong>Hi Maya,</strong>
        <p>
          We’d love to hear about your design process. Open your interview link and answer six
          questions when you’re ready.
        </p>
        <span className="fh-format">
          <Mic size={15} /> Voice or text <Check size={16} /> Browser link
        </span>
      </div>
    </>
  );
}

export function ScorecardDemo() {
  return (
    <>
      <div className="fh-window-label">
        <Sparkles /> Sample scorecard <small>6 answers</small>
      </div>
      <div className="fh-person">
        <CandidatePhoto />
        <div>
          <strong>Maya Rao</strong>
          <p>Product designer</p>
        </div>
        <ScoreRing />
      </div>
      <SkillBars />
      <p className="fh-evidence">
        Maya spotted a checkout problem in five sessions and tested a change that increased orders
        by 12%.
      </p>
    </>
  );
}
