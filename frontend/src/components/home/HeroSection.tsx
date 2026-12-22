import { SectionLink } from '../layout/SectionLink';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, Pause, Play } from 'lucide-react';
import { useReducedMotion } from './useReducedMotion';
import { useAuth } from '@/contexts/AuthContext';

const movie = new URL('../../assets/first-interviews.mp4', import.meta.url).href;
const queue = new URL('../../assets/interview-line.webp', import.meta.url).href;
const conversation = new URL('../../assets/interview-at-home.webp', import.meta.url).href;

// The film is 24 fps. The sheet covers the whole scene between the two shots.
const openingEnd = 2.65;
const cut = 3.62;
const lastFrame = 191 / 24;

export function HeroSection({ onStartTrial }: { onStartTrial: () => void }) {
  const { isAuthenticated } = useAuth();
  const reduced = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [second, setSecond] = useState(false);
  const [failed, setFailed] = useState(false);
  const manual = useRef(false);

  useEffect(() => {
    const video = player.current;
    const root = section.current;
    if (!video || !root) return;
    if (video.error) setFailed(true);
    let frame = 0;
    let opening = true;
    let lastProgress = -1;
    let start = 0;
    let watchedUntil = 0;

    function sync() {
      if (!root || !video) return;
      frame = 0;
      const top = root.getBoundingClientRect().top;
      const travel = root.offsetHeight - root.children[0].clientHeight;
      const progress = reduced ? 0 : Math.min(1, Math.max(0, (67 - top) / Math.max(1, travel)));
      if (progress === lastProgress) return;
      // After a visitor presses Play, scrolling down should never rewind the film.
      // Keep the watched frame until the scroll catches up or they scroll back.
      if (manual.current) watchedUntil = Math.min(video.currentTime, lastFrame);
      if (progress < lastProgress) watchedUntil = 0;
      lastProgress = progress;
      if (!progress && opening) return;
      const wasOpening = opening;
      opening = false;
      manual.current = false;
      video.pause();
      // Never strand the visitor on a close-up of blank stationery.
      if (wasOpening) start = Math.min(openingEnd, video.currentTime);
      const scrollTime =
        progress < 0.36
          ? start + (progress / 0.36) * (3.29 - start)
          : 3.97 + ((progress - 0.36) / 0.64) * (lastFrame - 3.97);
      const target = Math.max(watchedUntil, scrollTime);
      setSecond(target >= cut);
      if (!failed && video.readyState >= 1 && Math.abs(video.currentTime - target) > 1 / 48) {
        video.currentTime = target;
      }
    }

    function tick() {
      if (!frame) frame = requestAnimationFrame(sync);
    }

    function ready() {
      lastProgress = -1;
      sync();
      if (opening && !reduced && !manual.current && !failed) void video?.play().catch(() => {});
    }

    function advance() {
      if (!video || video.paused) return;
      if (opening && !manual.current && video.currentTime >= openingEnd) video.pause();
      setSecond(video.currentTime >= cut);
    }

    video.addEventListener('timeupdate', advance);
    if (video.readyState) ready();
    else video.addEventListener('loadedmetadata', ready);
    if (reduced) {
      if (!manual.current) video.pause();
    } else {
      window.addEventListener('scroll', tick, { passive: true });
      window.addEventListener('resize', tick);
      sync();
    }
    return () => {
      cancelAnimationFrame(frame);
      video.removeEventListener('timeupdate', advance);
      video.removeEventListener('loadedmetadata', ready);
      window.removeEventListener('scroll', tick);
      window.removeEventListener('resize', tick);
    };
  }, [failed, reduced]);

  function toggleFilm() {
    const video = player.current;
    if (!video) return;
    if (!video.paused) return video.pause();
    if (video.ended || video.currentTime >= lastFrame - 0.05) {
      video.currentTime = 0;
      setSecond(false);
    }
    manual.current = true;
    void video.play().catch((error) => {
      // Scrolling or pressing pause can interrupt play before the first frame.
      if (error.name !== 'AbortError') setFailed(true);
    });
  }

  return (
    <section
      id="top"
      className="fh-film"
      ref={section}
      aria-labelledby="hero-heading"
      data-scene={second ? 'interview' : 'queue'}
    >
      <div className="fh-film-stage">
        <div className="fh-intro r1-container">
          <h1 id="hero-heading">
            {second ? 'Their answers, ' : 'Your first round, '}
            <em>{second ? 'your decision' : 'by voice or text'}</em>
          </h1>
          <div className="fh-intro-actions">
            <p className="fh-hero-copy">
              {second
                ? 'Priya interviews from home. Her recruiter reviews each answer alongside its score.'
                : 'Share one link. FlexHire’s AI interviews each candidate and gives you their answers and a scorecard.'}
            </p>
            <div className="fh-hero-actions">
              <button type="button" onClick={onStartTrial} className="r1-btn-primary">
                {isAuthenticated ? 'Open workspace' : 'Start free trial'}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <SectionLink section="inside-interview" className="fh-text-link">
                See an example
              </SectionLink>
            </div>
          </div>
        </div>
        <div className="fh-film-frame">
          <video
            ref={player}
            muted
            playsInline
            preload={reduced ? 'none' : 'auto'}
            width="1600"
            height="580"
            poster={queue}
            src={movie}
            aria-label="A recruiter interviews a long line of applicants. Priya then takes a voice interview from home while the recruiter reviews her answers."
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setSecond(true)}
            onError={() => setFailed(true)}
            hidden={failed}
          />
          {failed && (
            <img
              width="1600"
              height="580"
              src={second ? conversation : queue}
              alt={
                second
                  ? 'Priya speaking with the AI interviewer'
                  : 'Candidates waiting to talk to a recruiter'
              }
            />
          )}
        </div>
        <div className="fh-film-controls r1-container">
          {!failed && (
            <button type="button" onClick={toggleFilm}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? 'Pause film' : second ? 'Watch film' : 'Play film'}
            </button>
          )}
          <SectionLink section="how-it-works">
            <ArrowDown size={17} /> {reduced ? 'How it works' : 'Scroll to explore'}
          </SectionLink>
          <Link to="/interview">
            Join interview <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
