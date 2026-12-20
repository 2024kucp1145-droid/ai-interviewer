import { questionCount } from '@/components/shared/QuestionCount';
import { useState } from 'react';
import { BriefcaseBusiness, FileCheck2, Send, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import type { JobRecord } from '@/types/app';

interface WorkshopProps {
  jobs: JobRecord[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onCreate: () => void;
  onInvite: (job: JobRecord) => void;
}

export function HiringWorkshop({
  jobs,
  loading,
  error,
  onRetry,
  onCreate,
  onInvite,
}: WorkshopProps) {
  const [roleId, setRoleId] = useState('');
  const role = jobs.find((job) => job.id === roleId) ?? jobs[0];
  const path = role ? `/app/interviews/${encodeURIComponent(role.id)}` : '';
  return (
    <section aria-label="Hiring workshop" className="r1-workbench">
      <MagicBentoPanel radius={18} bodyClassName="r1-workbench-layout">
        <div className="r1-workbench-role">
          <span className="fh-workshop-label">
            <BriefcaseBusiness size={18} aria-hidden="true" /> Hiring workspace
          </span>
          <h2>{role ? 'Interview setup' : 'Create your first interview'}</h2>
          {loading ? (
            <p role="status">Loading roles…</p>
          ) : error ? (
            <div role="alert">
              <p>{error}</p>
              <button className="r1-btn-secondary" onClick={onRetry}>
                Retry
              </button>
            </div>
          ) : role ? (
            <>
              <label htmlFor="workshop-role">Choose a role</label>
              <select
                id="workshop-role"
                value={role.id}
                onChange={(event) => setRoleId(event.target.value)}
              >
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
              </select>
              <p>
                {[
                  role.max_minutes && `${role.max_minutes} min`,
                  role.max_questions && `${questionCount(role.max_questions)} questions`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </>
          ) : (
            <p>Choose a role template or write your own questions.</p>
          )}
          <button type="button" className="r1-btn-primary" onClick={onCreate}>
            {role ? 'New interview' : 'Create interview'}
          </button>
          <Link to="/app/templates">Browse templates</Link>
        </div>
        <div className="r1-workbench-tasks" key={role?.id}>
          <h2>{role ? 'Next steps' : 'How it works'}</h2>
          <ol>
            <li>
              <SlidersHorizontal aria-hidden="true" />
              <div>
                <h3>Prepare the interview</h3>
                <p>Choose skills and edit questions.</p>
              </div>
              {role && !loading && !error && (
                <Link to={path} className="r1-btn-secondary">
                  Edit interview
                </Link>
              )}
            </li>
            <li>
              <Send aria-hidden="true" />
              <div>
                <h3>Invite candidates</h3>
                <p>Send an email or share a link.</p>
              </div>
              {role && !loading && !error && (
                <button type="button" className="r1-btn-secondary" onClick={() => onInvite(role)}>
                  Invite
                </button>
              )}
            </li>
            <li>
              <FileCheck2 aria-hidden="true" />
              <div>
                <h3>Review results</h3>
                <p>Compare scores and read interview answers.</p>
              </div>
              {role && !loading && !error && (
                <Link to={`${path}/results`} className="r1-btn-secondary">
                  View results
                </Link>
              )}
            </li>
          </ol>
        </div>
      </MagicBentoPanel>
    </section>
  );
}
