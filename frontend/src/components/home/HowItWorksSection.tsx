import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HeroSection } from './HeroSection';
import { InterviewDemoSection } from './InterviewDemoSection';

const steps = [
  {
    title: 'Pick a role',
    summary: 'Start with a template. Change the questions to fit the work your team does.',
    label: 'Browse roles',
    to: '/#capabilities',
  },
  {
    title: 'Send an invitation',
    summary: 'Share a link so candidates can interview when they have a quiet moment.',
    label: 'Join as a candidate',
    to: '/interview',
  },
  {
    title: 'Read the answers',
    summary: 'See how each person tackled the same problem. Choose what to ask next.',
    label: 'See a scorecard',
    to: '/#sample-scorecard',
  },
];

export function HowItWorksSection({ onStartTrial }: { onStartTrial: () => void }) {
  return (
    <div id="top">
      <HeroSection onStartTrial={onStartTrial} />
      <section id="how-it-works" className="fh-process" aria-labelledby="how-it-works-heading">
        <div className="r1-container">
          <h2 id="how-it-works-heading">How it works</h2>
          <ol>
            {steps.map((step, index) => (
              <li key={step.to}>
                <span aria-hidden="true">{index + 1}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.summary}</p>
                  {step.to.startsWith('/#') ? (
                    <a className="fh-text-link" href={step.to.slice(1)}>
                      {step.label} <ArrowRight size={15} aria-hidden="true" />
                    </a>
                  ) : (
                    <Link className="fh-text-link" to={step.to}>
                      {step.label} <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <InterviewDemoSection />
    </div>
  );
}
