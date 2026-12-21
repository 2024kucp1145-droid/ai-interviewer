import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowRight, Users, ListChecks, NotebookPen } from 'lucide-react';

const views = [
  { id: 'people', label: 'Compare answers', icon: Users },
  { id: 'skills', label: 'Choose skills', icon: ListChecks },
  { id: 'notes', label: 'Plan a follow-up', icon: NotebookPen },
] as const;
const applicants = [
  ['Priya Nair', 'He needed it by four, not just by the end of the day.', 86],
  ['Rhea Shah', 'I stayed on the phone while she checked the replacement order.', 83],
  ['Kabir Ali', 'I asked the courier to call me when the parcel arrived.', 78],
] as const;

export function WorkspaceTour() {
  const { isAuthenticated } = useAuth();
  const [view, setView] = useState<(typeof views)[number]['id']>('people');

  const destination =
    view === 'skills' ? '/app/interviews' : view === 'people' ? '/app/candidates' : '/app';
  return (
    <section
      id="workspace-tour"
      className="fh-tour r1-section"
      aria-labelledby="workspace-tour-heading"
    >
      <div className="r1-container">
        <div>
          <h2 id="workspace-tour-heading">Your side of the interview</h2>
          <p className="fh-subtitle">
            Explore a sample hiring workspace. Your team decides who moves forward.
          </p>
          <div role="group" aria-label="Workspace views" className="fh-tour-actions">
            {views.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <Link className="fh-text-link mt-4" to={isAuthenticated ? destination : '/signup'}>
            {isAuthenticated ? 'Open workspace' : 'Start free trial'}{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="fh-tour-preview" aria-live="polite">
          <p>Customer support · Sample role</p>
          {view === 'people' && (
            <ul>
              {applicants.map(([name, quote, score]) => (
                <li key={name}>
                  <h3>
                    {name}
                    <span>{score}/100</span>
                  </h3>
                  <p>“{quote}”</p>
                </li>
              ))}
            </ul>
          )}
          {view === 'skills' && (
            <ul>
              <li>
                <h3>Listening</h3>
                <p>Did they find out why the delivery mattered?</p>
              </li>
              <li>
                <h3>Problem solving</h3>
                <p>Could the customer actually use the solution they offered?</p>
              </li>
              <li>
                <h3>Follow-through</h3>
                <p>How did they check that the problem was resolved?</p>
              </li>
            </ul>
          )}
          {view === 'notes' && (
            <ul>
              <li>
                <h3>Priya Nair</h3>
                <p>“I called the nearest shop and asked them to hold the same toy.”</p>
              </li>
              <li>
                <h3>Recruiter’s note</h3>
                <p>
                  Priya found a local solution under pressure. I’d like to hear how she handles a
                  situation she can’t fix straight away.
                </p>
              </li>
              <li>
                <h3>Ask on the next call</h3>
                <p>“What would you have tried if that shop had sold out?”</p>
              </li>
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
