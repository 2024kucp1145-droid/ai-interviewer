import { ArrowRight } from 'lucide-react';

const steps = [
  ['Pick a role', 'Choose a template and edit the questions for your team.'],
  ['Send one link', 'Candidates can speak or type when they’re ready. No app to install.'],
  [
    'Read their answers',
    'Review the transcript and suggested scores before you decide who to call.',
  ],
];

export function HowItWorksSection() {
  return (
    <section className="fh-process" aria-labelledby="how-it-works-heading">
      <div>
        <h2 id="how-it-works-heading">
          From a job description <em>to a first conversation.</em>
        </h2>
        <ol>
          {steps.map(([title, summary], index) => (
            <li key={title}>
              <span aria-hidden="true">{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{summary}</p>
              </div>
            </li>
          ))}
        </ol>
        <a className="fh-text-link" href="#capabilities">
          Browse roles <ArrowRight size={16} />
        </a>
      </div>
      <figure className="fh-invite">
        <img
          width="1402"
          height="1122"
          alt="Priya answering the first interview question at home"
          src={new URL('../../assets/priya-interview.webp', import.meta.url).href}
        />
        <figcaption>
          <span aria-hidden="true" className="fh-sound">
            {[6, 14, 24, 12, 18, 8, 22, 16, 6].map((height, i) => (
              <i key={i} style={{ height, animationDelay: i * -0.13 + 's' }} />
            ))}
          </span>
          <span>
            <small>Priya’s interview</small>Customer support
          </span>
        </figcaption>
      </figure>
    </section>
  );
}
