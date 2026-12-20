import { FileSliders, Send, ClipboardCheck } from 'lucide-react';
import { SampleScorecardSection } from './SampleScorecardSection';
import BlurText from '@/components/reactbits/BlurText';

const steps = [
  {
    icon: FileSliders,
    title: 'Pick a role',
    copy: 'Start with a template and choose the skills and questions that matter.',
  },
  {
    icon: Send,
    title: 'Share an interview link',
    copy: 'Candidates respond by voice or text. AI asks follow-up questions based on their answers.',
  },
  {
    icon: ClipboardCheck,
    title: 'Review the evidence',
    copy: 'Compare scorecards, check the original answers and decide who to invite back.',
  },
];
export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="fh-how r1-section" aria-labelledby="how-heading">
      <div className="r1-container fh-steps">
        <div>
          <BlurText
            as="h2"
            id="how-heading"
            text="How it works"
            delay={60}
            stepDuration={0.17}
            className="fh-heading"
          />
          <ol>
            {steps.map(({ icon: Icon, title, copy }) => (
              <li key={title}>
                <span>
                  <Icon size={22} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <SampleScorecardSection />
      </div>
    </section>
  );
}
