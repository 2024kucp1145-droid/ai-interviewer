import { SectionLink } from '../layout/SectionLink';
import { useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { bindPages } from './pageTurn';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { HowItWorksSection } from './HowItWorksSection';
import { InterviewDemoSection } from './InterviewDemoSection';
import { WorkspaceTour } from './WorkspaceTour';
import { CapabilitiesSection } from './CapabilitiesSection';
import { FinalCtaSection } from './FinalCtaSection';

const chapters = [
  { id: 'how-it-works', title: 'How it works', view: HowItWorksSection },
  { id: 'inside-interview', title: 'Sample interview', view: InterviewDemoSection },
  { id: 'workspace-tour', title: 'Workspace', view: WorkspaceTour },
  { id: 'capabilities', title: 'Role templates', view: CapabilitiesSection },
  { id: 'get-started', title: 'Get started', view: FinalCtaSection },
];

export function InterviewStory({ onStartTrial }: { onStartTrial: () => void }) {
  const book = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    if (book.current && !reduced) return bindPages(book.current);
  }, [reduced]);

  return (
    <div className="fh-desk">
      <div className="fh-book" ref={book}>
        {chapters.map(({ id, title, view: View }, index) => {
          const previous = chapters[index - 1];
          const next = chapters[index + 1];
          return (
            <div id={id} key={id} className="fh-page" style={{ zIndex: chapters.length - index }}>
              <div className="fh-rail">
                <div className="fh-leaf">
                  {next && (
                    <div className="fh-paper-edges" aria-hidden="true">
                      {chapters
                        .slice(index + 1)
                        .reverse()
                        .map((chapter, i) => {
                          const depth = chapters.length - index - i - 1;
                          return (
                            <i
                              key={chapter.id}
                              style={{ insetInline: depth * 1.5 + '%', top: -6 * depth }}
                            />
                          );
                        })}
                    </div>
                  )}
                  <div className="fh-sheet">
                    <div className="fh-folio">
                      <span>{title}</span>
                      <span>
                        {index + 1} / {chapters.length}
                      </span>
                    </div>
                    <View onStartTrial={onStartTrial} />
                    <div className="fh-page-links">
                      <SectionLink section={previous?.id ?? 'top'}>
                        <ArrowUp size={15} />
                        {previous ? 'Previous' : 'Film'}
                      </SectionLink>
                      <SectionLink section={next?.id ?? 'pricing'}>
                        {next?.title ?? 'Pricing'}
                        <ArrowDown size={15} />
                      </SectionLink>
                    </div>
                  </div>
                  {next && (
                    <div className="fh-fold" aria-hidden="true">
                      <div />
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
