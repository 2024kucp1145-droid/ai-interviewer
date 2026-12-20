import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { RoleTemplates, templates } from '@/components/shared/RoleTemplates';
const featured = templates.filter((item) =>
  ['Data Analyst', 'UI/UX Designer', 'Sales Executive'].includes(item.title),
);

export function CapabilitiesSection() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const destination = (path: string) =>
    isAuthenticated ? path : '/signup?next=' + encodeURIComponent(path);
  return (
    <section
      id="capabilities"
      className="r1-section bg-[var(--surface)] border-b border-[var(--border)]"
      aria-labelledby="capabilities-heading"
    >
      <div className="r1-container">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="capabilities-heading" className="fh-heading">
              Start with a role
            </h2>
            <p className="mt-3 text-[var(--muted)]">
              Edit the skills and questions before you send an invitation.
            </p>
          </div>
          <Link className="r1-btn-secondary" to={destination('/app/templates')}>
            Browse all {templates.length} templates
          </Link>
        </div>
        <RoleTemplates
          items={featured}
          columns={3}
          action={isAuthenticated ? 'View template' : 'Start with this role'}
          onChoose={(item) =>
            navigate(destination('/app/templates?role=' + encodeURIComponent(item.title)))
          }
        />
      </div>
    </section>
  );
}
