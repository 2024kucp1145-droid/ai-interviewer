import { TermsLink } from '@/components/layout/PrivacyLink';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

export function FinalCtaSection({ onStartTrial }: { onStartTrial: () => void }) {
  const { isAuthenticated } = useAuth();
  return (
    <section className="fh-finale" aria-labelledby="cta-heading">
      <div className="r1-container">
        <svg
          className="fh-plane"
          viewBox="0 0 320 112"
          fill="none"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 90C95 117 111 25 70 49S133 139 209 54" strokeDasharray="5 7" />
          <g>
            <path d="M190 38L296 9L265 84L237 61L219 74L218 52Z" fill="var(--marker)" />
            <path d="M219 74L218 52L296 9L230 56Z" fill="var(--surface)" />
            <path d="M230 56L237 61M212 16L239 11M276 91L285 67" />
          </g>
        </svg>
        <h2 id="cta-heading">
          Create your <em>first interview</em>
        </h2>
        <p>Choose a role, review the questions and test the link before sharing it.</p>
        <div className="flex flex-wrap justify-center items-center gap-4">
          <button type="button" onClick={onStartTrial} className="r1-btn-primary">
            {isAuthenticated ? 'Open workspace' : 'Start for free'}{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <TermsLink />
          <Link to="/pricing" className="fh-text-link">
            View pricing
          </Link>
        </div>
      </div>
    </section>
  );
}
