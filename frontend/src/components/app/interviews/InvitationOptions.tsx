import { Link } from 'react-router-dom';

// Personal invitations require the original private token. A response ID
// cannot be used to reconstruct a candidate's link.
export function InvitationOptions({ jobId, onClick }: { jobId?: string; onClick?: () => void }) {
  return (
    <Link
      className="r1-btn-secondary text-[13px] no-underline"
      onClick={onClick}
      to={jobId ? `/app/interviews/${encodeURIComponent(jobId)}?invite=1` : '/app/interviews'}
    >
      {jobId ? 'Invitation options' : 'View interviews'}
    </Link>
  );
}
