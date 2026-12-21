import { Link } from 'react-router-dom';
import { InterviewArt } from '@/components/shared/InterviewArt';
import {
  ArrowDown,
  ArrowUpRight,
  AudioLines,
  CheckCheck,
  CirclePlay,
  Mic,
  Send,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ScoreRing, SkillBars, VoicePrint } from './InterviewDemoSection';

export function HeroSection({ onStartTrial }: { onStartTrial: () => void }) {
  const { isAuthenticated } = useAuth();
  return (
    <section aria-labelledby="hero-heading" className="fh-hero">
      <div className="fh-orbit" aria-hidden="true">
        <div className="fh-orbit-card fh-video">
          <div className="fh-glass">
            <InterviewArt scene="ai" />
            <span className="fh-live">Interview</span>
            <div>
              AI interviewer <Mic size={18} />
            </div>
          </div>
        </div>
        <div className="fh-orbit-card fh-result">
          <div className="fh-glass">
            <div>
              <ScoreRing />
              <strong>
                AI scorecard<small>Product designer</small>
              </strong>
            </div>
            <SkillBars />
          </div>
        </div>
        <div className="fh-orbit-card fh-note">
          <div className="fh-glass">
            <span>
              <Send size={21} />
            </span>
            <strong>
              Invite sent<small>To Maya Rao</small>
            </strong>
            <CheckCheck size={19} />
          </div>
        </div>
        <div className="fh-orbit-card fh-sound">
          <div className="fh-glass">
            <div>
              <AudioLines size={19} /> Voice answer <small>0:24</small>
            </div>
            <VoicePrint />
          </div>
        </div>
      </div>
      <div className="fh-title">
        <h1 id="hero-heading">FlexHire</h1>
        <p>AI interviews. Human decisions.</p>
        <div className="fh-actions">
          <button type="button" onClick={onStartTrial} className="fh-start">
            {isAuthenticated ? 'Open workspace' : 'Start free trial'} <ArrowUpRight size={18} />
          </button>
          <a href="#inside-interview" className="fh-watch">
            <CirclePlay size={19} />
            See demo
          </a>
        </div>
        <Link className="fh-invitation" to="/interview">
          Have an invitation? <span>Join interview</span>{' '}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <a className="fh-explore" href="#how-it-works">
        <ArrowDown size={18} />
        Scroll to explore
      </a>
    </section>
  );
}
