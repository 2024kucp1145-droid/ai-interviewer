import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

export function FinalCtaSection({ onStartTrial }: { onStartTrial: () => void }) {
  const { isAuthenticated } = useAuth();
  return (
    <section className="fh-finale" aria-labelledby="cta-heading">
      <div className="r1-container">
        <h2 id="cta-heading">Who are you hiring?</h2>
        <p>Pick a role and read through the questions before you invite anyone.</p>
        <div className="flex flex-wrap justify-center items-center gap-4">
          <button type="button" onClick={onStartTrial} className="r1-btn-primary">
            {isAuthenticated ? 'Open workspace' : 'Start free trial'}{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <Link to="/pricing" className="fh-text-link">
            View pricing
          </Link>
        </div>
      </div>
    </section>
  );
}
