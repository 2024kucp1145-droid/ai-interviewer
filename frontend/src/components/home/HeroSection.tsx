import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const interview = new URL('../../assets/priya-interview.webp', import.meta.url).href;

export function HeroSection({ onStartTrial }: { onStartTrial: () => void }) {
  const { isAuthenticated } = useAuth();
  return (
    <section className="fh-hero" aria-labelledby="hero-heading">
      <div className="r1-container fh-hero-grid">
        <div className="fh-intro">
          <h1 id="hero-heading">
            Meet the person
            <br />
            <em>
              behind the{' '}
              <span>
                résumé.
                <svg viewBox="0 0 240 20" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M4 15Q94 -3 234 8Q136 3 30 16" />
                </svg>
              </span>
            </em>
          </h1>
          <p className="fh-hero-copy">
            FlexHire runs a short AI interview by voice or text. Read each candidate’s answers and
            decide who to meet next.
          </p>
          <div className="fh-hero-actions">
            <button type="button" onClick={onStartTrial} className="r1-btn-primary">
              {isAuthenticated ? 'Open workspace' : 'Start free trial'}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <a href="#inside-interview" className="fh-text-link">
              See an example <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
          <p className="fh-hero-invite">
            Have an invitation? <Link to="/interview">Join your interview</Link>
          </p>
        </div>
        <div className="fh-portrait">
          <img
            width="1402"
            height="1122"
            fetchPriority="high"
            alt="Priya answering an interview question at her kitchen table"
            src={interview}
          />
          <a className="fh-sample-note" href="#sample-scorecard">
            <span className="fh-note-score">
              86<small>/100</small>
            </span>
            <span>
              <small>Sample scorecard</small>Priya Nair
            </span>
            <ArrowUpRight aria-hidden="true" size={19} />
          </a>
        </div>
      </div>
    </section>
  );
}
