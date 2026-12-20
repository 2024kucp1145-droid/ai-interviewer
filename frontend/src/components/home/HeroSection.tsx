import { ArrowRight, CirclePlay, AudioLines } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { RecruiterStory } from './RecruiterStory';

export function HeroSection({ onStartTrial }: { onStartTrial: () => void }) {
  const { isAuthenticated } = useAuth();
  return (
    <section id="top" aria-labelledby="hero-heading" className="fh-hero">
      <div className="r1-container fh-intro">
        <div>
          <div className="fh-label">
            <AudioLines size={21} /> First-round screening
          </div>
          <h1 id="hero-heading">
            AI interviews.
            <br />
            Human{' '}
            <span>
              decisions.
              <svg viewBox="0 0 290 18" preserveAspectRatio="none" aria-hidden="true">
                <path
                  d="M3 14 Q130 -4 285 10"
                  fill="none"
                  stroke="#ff964f"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p>
            Share a link. FlexHire interviews candidates by voice or text and shows the answers
            behind each score. You choose who moves forward.
          </p>
          <div className="fh-actions">
            <button type="button" onClick={onStartTrial} className="r1-btn-primary">
              {isAuthenticated ? 'Open workspace' : 'Start free trial'} <ArrowRight size={18} />
            </button>
            <a href="#inside-interview" className="r1-btn-secondary">
              <CirclePlay size={18} />
              See demo
            </a>
          </div>
        </div>
        <RecruiterStory />
      </div>
    </section>
  );
}
