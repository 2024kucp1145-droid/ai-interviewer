import { Link } from 'react-router-dom';
import { ArrowRight, AudioLines, FileCheck2, ListChecks } from 'lucide-react';
import { PageShell } from '@/components/layout/PageShell';
import { SectionLink } from '@/components/layout/SectionLink';
import { useDocumentHead } from '@/lib/seo';
import './about.css';

const illustration = new URL('../../assets/interview-at-home.webp', import.meta.url).href;
const sample = new URL('../../assets/sample/listening.mp3', import.meta.url).href;

const steps = [
  {
    icon: ListChecks,
    title: 'Choose what matters',
    detail:
      'The hiring team chooses the skills for the role and reviews the questions before sharing an interview link.',
  },
  {
    icon: AudioLines,
    title: 'Give candidates time',
    detail:
      'Candidates open the link when they’re ready, check their device and answer by voice or text. Technical roles can include a coding exercise.',
  },
  {
    icon: FileCheck2,
    title: 'Review the evidence',
    detail:
      'Recruiters can check suggested scores against the transcript and submitted work. The hiring team decides who moves forward.',
  },
];

export function AboutPage() {
  useDocumentHead({
    title: 'About FlexHire | AI interviews and candidate scorecards',
    description:
      'Why we built FlexHire, how our AI interviews work and how hiring teams review the answers behind each score.',
    canonicalPath: '/about',
  });

  return (
    <PageShell>
      <article className="fh-about">
        <section className="r1-container about-intro">
          <p className="about-label">About FlexHire</p>
          <h1>
            Meet the person <em>behind the résumé.</em>
          </h1>
          <p className="about-lead">
            We build AI interviews that let candidates explain how they work and help hiring teams
            review the answers behind each score.
          </p>
          <img
            src={illustration}
            width="1600"
            height="580"
            alt="A candidate speaking from home and a recruiter reviewing her interview."
            fetchPriority="high"
          />
        </section>
        <section className="about-story">
          <div className="r1-container about-columns">
            <div>
              <p className="about-label">Our story</p>
              <h2>Why we built FlexHire</h2>
              <p>
                A résumé might say “customer support.” It rarely tells you how someone handled a
                late delivery when a child’s birthday party was just hours away.
              </p>
              <p>
                We built FlexHire to give more applicants a chance to tell that story. A first
                interview can happen without finding a time that works for two calendars.
              </p>
              <p>
                For the hiring team, the important part is being able to revisit what a candidate
                actually said, ask a better follow-up question and make their own decision.
              </p>
            </div>
            <figure className="about-sample">
              <figcaption className="about-label">
                <AudioLines size={18} aria-hidden="true" /> Sample interview · Customer support
              </figcaption>
              <h3>Tell me about a time a delivery went wrong.</h3>
              <blockquote>
                “A dad called because his daughter’s birthday gift was still at the depot. I asked
                what time the party started.{' '}
                <mark>He needed it by four, not just by the end of the day.</mark>”
              </blockquote>
              <audio
                controls
                preload="none"
                src={sample}
                aria-label="Listen to Priya’s sample interview answer"
              />
              <SectionLink section="inside-interview" className="about-link">
                See how this answer is scored <ArrowRight size={16} aria-hidden="true" />
              </SectionLink>
            </figure>
          </div>
        </section>
        <section className="r1-container about-process">
          <p className="about-label">Our approach</p>
          <h2>How a first round works</h2>
          <ol>
            {steps.map(({ icon: Icon, title, detail }) => (
              <li key={title}>
                <Icon aria-hidden="true" size={26} strokeWidth={1.6} />
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
          <div className="about-actions">
            <Link to="/signup" className="r1-btn-primary">
              Create a workspace <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link to="/pricing" className="about-link">
              View pricing
            </Link>
            <Link to="/interview" className="about-link">
              Join an interview
            </Link>
          </div>
        </section>
        <section className="r1-container about-contact">
          <h2>Questions about FlexHire?</h2>
          <a href="mailto:support@flexhire.live" className="about-link">
            support@flexhire.live
          </a>
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of service</Link>
          <Link to="/careers">Open roles</Link>
        </section>
      </article>
    </PageShell>
  );
}
