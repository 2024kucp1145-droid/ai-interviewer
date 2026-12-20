import { ArrowUpRight } from 'lucide-react';
import { RevealBlock } from './RevealBlock';

export function FinalCtaSection({ onStartTrial }: { onStartTrial: () => void }) {
  return (
    <section className="fh-finale" aria-labelledby="cta-heading">
      <RevealBlock>
        <h2 id="cta-heading">Ready for your first interview?</h2>
        <div className="fh-actions">
          <button type="button" onClick={onStartTrial} className="fh-start">
            Set up an interview <ArrowUpRight size={18} />
          </button>
          <a href="#sample-scorecard" className="fh-watch">
            See sample scorecard
          </a>
        </div>
      </RevealBlock>
    </section>
  );
}
