import { useState } from 'react';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  FileChartColumn,
  Users,
  Check,
  Clock,
  LayoutGrid,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { RevealBlock } from './RevealBlock';
import { CandidateAvatar, SkillBars, ScoreRing } from './InterviewDemoSection';

const views = [
  {
    title: 'Interviews',
    Icon: BriefcaseBusiness,
    caption: 'Choose a role, adjust the questions and set a time limit.',
    path: '/app/interviews',
  },
  {
    title: 'Candidates',
    Icon: Users,
    caption: 'Check who received an invite and who finished their interview.',
    path: '/app/candidates',
  },
  {
    title: 'Reports',
    Icon: FileChartColumn,
    caption: 'Compare skills and read each answer before you decide.',
    path: '/app',
  },
];

function Example({ view }: { view: string }) {
  if (view === 'Reports')
    return (
      <div className="fh-tour-report">
        <div className="fh-person">
          <CandidateAvatar />
          <div>
            <strong>Maya Rao</strong>
            <p>Product designer</p>
          </div>
          <ScoreRing />
        </div>
        <SkillBars />
      </div>
    );
  const rows =
    view === 'Interviews'
      ? [
          ['Product designer', '6 questions', '15 min'],
          ['Sales executive', '5 questions', '12 min'],
          ['Data analyst', '6 questions', '20 min'],
        ]
      : [
          ['Maya Rao', 'Product designer', 'Complete'],
          ['Alex Yu', 'Sales executive', 'Invited'],
          ['Riya Das', 'Data analyst', 'Invited'],
        ];
  return (
    <ul>
      {rows.map(([name, detail, status], index) => (
        <li key={name}>
          {view === 'Interviews' ? (
            <span className="fh-tour-icon">
              <BriefcaseBusiness size={20} />
            </span>
          ) : index === 0 ? (
            <CandidateAvatar />
          ) : (
            <span className="fh-tour-icon">{name.charAt(0)}</span>
          )}
          <div>
            <strong>{name}</strong>
            <p>{detail}</p>
          </div>
          <span>
            {status === 'Complete' ? <Check size={16} /> : <Clock size={15} />}
            {status}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function WorkspaceTour() {
  const [selected, setSelected] = useState(0);
  const view = views[selected];
  const { isAuthenticated } = useAuth();
  return (
    <section id="workspace-tour" className="fh-tour" aria-labelledby="dashboard-heading">
      <div className="r1-container">
        <RevealBlock>
          <span className="fh-kicker">
            <LayoutGrid size={17} /> Recruiter dashboard
          </span>
          <h2 id="dashboard-heading">Your hiring workspace.</h2>
          <div role="group" aria-label="Explore dashboard views" className="fh-views">
            {views.map(({ title, Icon }, index) => (
              <button
                key={title}
                type="button"
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
              >
                <Icon size={18} />
                {title}
              </button>
            ))}
          </div>
        </RevealBlock>
        <RevealBlock className="fh-desk" delayIndex={2}>
          <div className="fh-glass">
            <div className="fh-window-label">
              <view.Icon />
              {view.title}
              <small>Sample workspace</small>
            </div>
            <div className="fh-view" key={selected}>
              <Example view={view.title} />
            </div>
          </div>
        </RevealBlock>
        <p aria-live="polite">{view.caption}</p>
        <Link to={isAuthenticated ? view.path : '/signup'} className="fh-start">
          {isAuthenticated ? 'Open workspace' : 'Start free trial'}
          <ArrowUpRight size={18} />
        </Link>
      </div>
    </section>
  );
}
