import { AudioLines, FileText } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export function CandidateNav() {
  return (
    <nav aria-label="Candidate options" className="fh-candidate-nav">
      <NavLink to="/interview" end>
        <AudioLines size={17} aria-hidden="true" /> Join interview
      </NavLink>
      <NavLink to="/portal/profile">
        <FileText size={17} aria-hidden="true" /> My reports
      </NavLink>
    </nav>
  );
}
