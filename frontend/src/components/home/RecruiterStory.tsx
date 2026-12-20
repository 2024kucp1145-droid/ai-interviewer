import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { CalendarClock, Sparkles } from 'lucide-react';
const scene = new URL('../../assets/recruiter-story.webp', import.meta.url).href;

export function RecruiterIllustration({ assisted = true }: { assisted?: boolean }) {
  return (
    <div className="fh-scene">
      <img
        src={scene}
        width="1774"
        height="887"
        data-assisted={assisted}
        alt={
          assisted
            ? 'A recruiter reviewing a completed scorecard over coffee.'
            : 'A recruiter juggling résumés, interview calls and a crowded schedule.'
        }
      />
    </div>
  );
}

export function RecruiterStory() {
  const reduceMotion = useReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (reduceMotion || choice !== null) return;
    const timer = window.setTimeout(() => setReady(true), 3500);
    return () => window.clearTimeout(timer);
  }, [choice, reduceMotion]);
  const assisted = choice ?? ready;
  return (
    <figure className="fh-story">
      <RecruiterIllustration assisted={assisted} />
      <div role="group" aria-label="Compare screening workflows" className="fh-switch">
        <button type="button" aria-pressed={!assisted} onClick={() => setChoice(false)}>
          <CalendarClock size={16} />
          Manual
        </button>
        <button type="button" aria-pressed={assisted} onClick={() => setChoice(true)}>
          <Sparkles size={16} />
          With FlexHire
        </button>
      </div>
      <figcaption className="sr-only">
        {assisted
          ? 'Candidates interview on their own time. You review their answers together.'
          : 'Schedule every call, repeat each question and take notes by hand.'}
      </figcaption>
    </figure>
  );
}
