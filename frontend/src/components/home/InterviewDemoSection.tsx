import { useState } from 'react';
import { ArrowLeft, ArrowRight, AudioLines, Highlighter, ListChecks } from 'lucide-react';

const samples = [
  {
    skill: 'Listening',
    prompt: 'Tell me about a time a delivery went wrong.',
    answer:
      'A dad called because his daughter’s birthday gift was still at the depot. I asked what time the party started. ',
    key: 'He needed it by four, not just by the end of the day.',
    score: 90,
    observation: 'Priya found out what mattered to the customer before offering a fix.',
    followUp: 'How did you keep him updated while you checked on the gift?',
  },
  {
    skill: 'Problem solving',
    prompt: 'What did you do once you knew the deadline?',
    answer: 'The driver had already left. ',
    key: 'I called the nearest shop and asked them to hold the same toy.',
    after: ' He picked it up on the way to the party.',
    score: 86,
    observation: 'Priya checked stock locally and gave the customer a way to get the gift on time.',
    followUp: 'What would you have tried if that shop had sold out?',
  },
  {
    skill: 'Follow-through',
    prompt: 'How did you make sure the issue was resolved?',
    answer: 'I stopped the original delivery, then ',
    key: 'checked his account the next day to make sure he’d only been charged once.',
    score: 82,
    observation:
      'Priya checked the payment. We still don’t know if she confirmed the outcome with the customer.',
    followUp: 'What did you tell the customer after you checked his account?',
  },
];

export function InterviewDemoSection() {
  const [index, setIndex] = useState(0);
  const item = samples[index];
  return (
    <section aria-labelledby="example-heading" className="fh-example r1-section">
      <div className="r1-container">
        <h2 id="example-heading">What would you ask Priya next?</h2>
        <ul className="fh-feature-key" aria-label="Interview features">
          <li>
            <AudioLines size={19} aria-hidden="true" />
            Voice or text answers
          </li>
          <li>
            <Highlighter size={18} aria-hidden="true" />
            Transcript highlights
          </li>
          <li>
            <ListChecks size={20} aria-hidden="true" />
            Scores by skill
          </li>
        </ul>
        <div className="fh-conversation">
          <div id="sample-answer">
            <div className="fh-question-controls">
              <strong>
                Question {index + 1} of {samples.length}
              </strong>
              <button
                type="button"
                disabled={!index}
                aria-label="Previous question"
                onClick={() => setIndex(index - 1)}
              >
                <ArrowLeft size={18} />
              </button>
              <button
                type="button"
                disabled={index === samples.length - 1}
                aria-label="Next question"
                onClick={() => setIndex(index + 1)}
              >
                <ArrowRight size={18} />
              </button>
            </div>
            <div aria-live="polite" aria-atomic="true">
              <div key={item.skill} className="fh-response">
                <h3>{item.prompt}</h3>
                <p>Priya’s answer</p>
                <blockquote>
                  “{item.answer}
                  <mark>{item.key}</mark>
                  {item.after}”
                </blockquote>
              </div>
            </div>
          </div>
          <aside id="sample-scorecard" aria-labelledby="sample-scorecard-heading">
            <div className="fh-review-title">
              <h3 id="sample-scorecard-heading">Priya’s scorecard</h3>
              <span>
                86<small> / 100</small>
              </span>
            </div>
            <div className="fh-ratings">
              {samples.map((question, i) => (
                <button
                  type="button"
                  key={question.skill}
                  aria-pressed={index === i}
                  onClick={() => setIndex(i)}
                >
                  {question.skill} <span>{question.score}</span>
                </button>
              ))}
            </div>
            <div className="fh-review-note" aria-live="polite">
              <strong>What the AI picked up</strong>
              <p>{item.observation}</p>
              <strong>One question for your next call</strong>
              <p>{item.followUp}</p>
            </div>
            <a className="fh-text-link fh-answer-link" href="#sample-answer">
              Read Priya’s answer to question {index + 1}
            </a>
          </aside>
        </div>
      </div>
    </section>
  );
}
