import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Check,
  Copy,
  Eye,
  FileText,
  Globe,
  Link2,
  Mic,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  JobActiveIcon,
  JobCustomerIcon,
  JobDraftIcon,
  JobTimeIcon,
  SearchIcon,
} from '@/components/dashboards/jobtracker-dashboard/assets/icons';
import { EstimatesContent } from '@/components/dashboards/jobtracker-dashboard/components/dashboard/job-details/estimates-content';
import { type WorkspaceSnapshot, type RoundOneJob } from './types';
import { useDashNav } from './navigation';
import { buildEstimateSectionsForJob } from './snapshot';
import { CandidateRowsTable } from './Candidates';

export function JobsKanbanBoard({
  snapshot,
  responsesCount,
}: {
  snapshot: WorkspaceSnapshot;
  responsesCount: number;
}) {
  const { navigate } = useDashNav();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return snapshot.jobs;
    return snapshot.jobs.filter(
      (j) =>
        String(j.title || '')
          .toLowerCase()
          .includes(q) ||
        String(j.skills || '')
          .toLowerCase()
          .includes(q) ||
        String(j.category || '')
          .toLowerCase()
          .includes(q),
    );
  }, [snapshot.jobs, query]);

  const completedJobIds = useMemo(() => {
    const set = new Set<string>();
    snapshot.interviews.forEach((iv) => {
      if (iv.job_id && iv.score !== null && iv.score !== undefined) {
        set.add(iv.job_id);
      }
    });
    return set;
  }, [snapshot.interviews]);

  const activeJobs = filtered.filter((j) => j.is_active !== 0 && !completedJobIds.has(j.id));
  const completedJobs = filtered.filter((j) => j.is_active !== 0 && completedJobIds.has(j.id));
  const archivedJobs = filtered.filter((j) => j.is_active === 0);

  const blueprintTemplates = [
    {
      id: 'tpl-backend',
      title: 'Senior Backend Engineer',
      category: 'Backend',
      mins: 25,
      skills: 'System Design, Distributed Cache, Python DSA',
    },
    {
      id: 'tpl-frontend',
      title: 'Staff Frontend Architect',
      category: 'Frontend',
      mins: 20,
      skills: 'React, State Architecture, Core Web Vitals',
    },
  ];

  return (
    <section className="@container min-w-0 px-4 pt-4 pb-8 sm:px-6 sm:pt-7 lg:px-10">
      {/* Header Row matching JobTracker */}
      <div className="flex flex-col gap-4 sm:gap-6 @4xl:flex-row @4xl:items-center @4xl:justify-between">
        <div className="flex items-center justify-between gap-3 @4xl:shrink-0">
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-3xl">AI Interviews</h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Launch voice + live coding rounds, share test links, and audit candidate evidence.
            </p>
          </div>
          <Button
            className="h-10 rounded-lg px-3 sm:hidden"
            onClick={() => (window as any).startInterviewCreationWizard?.()}
          >
            New
            <Plus className="size-4" />
          </Button>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row @4xl:w-auto">
          <div className="relative min-w-0 flex-1 sm:mr-auto sm:max-w-80 lg:max-w-96 @4xl:mr-0 @4xl:w-80 @4xl:flex-none">
            <SearchIcon className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-11 rounded-xl border-0 bg-muted pl-10 shadow-none md:text-base"
              placeholder="Search AI interview rounds..."
              aria-label="Search AI interview rounds"
            />
          </div>
          <Button
            size="lg"
            className="hidden h-11 rounded-xl px-4 text-base sm:inline-flex"
            onClick={() => (window as any).startInterviewCreationWizard?.()}
          >
            New Interview
            <Plus className="size-5" />
          </Button>
        </div>
      </div>

      {/* Quick AI-Interview Toolkit Bar */}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => (window as any).openQuestionBankModal?.()}
        >
          <BookOpen className="size-4 text-primary" />
          <span>4,111+ LeetCode Questions</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => (window as any).openResponsesDrawer?.()}
        >
          <FileText className="size-4 text-primary" />
          <span>Responses &amp; Scorecards ({responsesCount})</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => (window as any).openOrgCareersPage?.()}
        >
          <Globe className="size-4 text-primary" />
          <span>Careers Portal</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => navigate('/tools')}
        >
          <Mic className="size-4 text-primary" />
          <span>Voice &amp; Judge Lab</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => navigate('/classic-jobs')}
        >
          <Briefcase className="size-4 text-primary" />
          <span>100+ Role Library</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => navigate('/invite')}
        >
          <UserPlus className="size-4 text-primary" />
          <span>Bulk Invites</span>
        </Button>
      </div>

      {/* 4-Column JobTracker Kanban Board */}
      <div className="mt-6 grid items-start gap-3 sm:mt-7 @2xl:grid-cols-2 @4xl:grid-cols-3 @5xl:grid-cols-4">
        {/* Column 1: Blueprints / Draft Launch */}
        <div className="flex flex-col gap-3 rounded-2xl bg-muted/70 p-2">
          <div className="flex items-center justify-between px-2 pt-1.5">
            <span className="font-medium text-[#3283ff] dark:text-[#66a3ff]">Role Blueprints</span>
            <Badge
              variant="secondary"
              className="size-6 rounded-full bg-[#3283ff]/10 p-0 text-xs text-[#3283ff]"
            >
              {blueprintTemplates.length}
            </Badge>
          </div>
          {blueprintTemplates.map((tpl) => (
            <Card
              key={tpl.id}
              className="cursor-pointer gap-3 rounded-xl border bg-card py-4 transition-colors hover:border-primary/40"
              onClick={() =>
                (window as any).startInterviewCreationWizardWithRole?.(tpl.title, tpl.category)
              }
            >
              <CardHeader className="gap-1.5 px-4 pb-0">
                <div className="flex items-center justify-between gap-2">
                  <Badge className="rounded-full bg-[#3283ff]/10 text-[#3283ff] hover:bg-[#3283ff]/15">
                    <JobDraftIcon className="size-3.5" /> Blueprint
                  </Badge>
                  <span className="text-xs text-muted-foreground">{tpl.mins}m</span>
                </div>
                <CardTitle className="mt-1 text-base font-medium leading-snug">
                  {tpl.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 text-xs text-muted-foreground">
                <p className="line-clamp-2">{tpl.skills}</p>
                <div className="mt-3 flex items-center justify-between font-semibold text-primary">
                  <span>1-Click Launch</span>
                  <Plus className="size-3.5" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Column 2: Active Screening */}
        <div className="flex flex-col gap-3 rounded-2xl bg-muted/70 p-2">
          <div className="flex items-center justify-between px-2 pt-1.5">
            <span className="font-medium text-[#ff5600] dark:text-[#ff7a38]">Active Screening</span>
            <Badge
              variant="secondary"
              className="size-6 rounded-full bg-[#ff5600]/10 p-0 text-xs text-[#ff5600]"
            >
              {activeJobs.length}
            </Badge>
          </div>
          {activeJobs.map((job) => (
            <RoundOneJobCard
              key={job.id}
              job={job}
              status="active"
              onOpen={() => navigate(`/jobs/${job.id}`)}
            />
          ))}
          {activeJobs.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
              <span>No active screening rounds</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => (window as any).startInterviewCreationWizard?.()}
              >
                Create Round
              </Button>
            </div>
          )}
        </div>

        {/* Column 3: Completed / Has Scored Candidates */}
        <div className="flex flex-col gap-3 rounded-2xl bg-muted/70 p-2">
          <div className="flex items-center justify-between px-2 pt-1.5">
            <span className="font-medium text-[#00c238] dark:text-[#35d968]">Scored Rounds</span>
            <Badge
              variant="secondary"
              className="size-6 rounded-full bg-[#00c238]/10 p-0 text-xs text-[#00c238]"
            >
              {completedJobs.length}
            </Badge>
          </div>
          {completedJobs.map((job) => (
            <RoundOneJobCard
              key={job.id}
              job={job}
              status="complete"
              onOpen={() => navigate(`/jobs/${job.id}`)}
            />
          ))}
          {completedJobs.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Rounds appear here once scored
            </div>
          )}
        </div>

        {/* Column 4: Archived / Paused */}
        <div className="flex flex-col gap-3 rounded-2xl bg-muted/70 p-2">
          <div className="flex items-center justify-between px-2 pt-1.5">
            <span className="font-medium text-[#c57d00] dark:text-[#e4a83e]">Paused / Closed</span>
            <Badge
              variant="secondary"
              className="size-6 rounded-full bg-[#fef6e7] p-0 text-xs text-[#c57d00]"
            >
              {archivedJobs.length}
            </Badge>
          </div>
          {archivedJobs.map((job) => (
            <RoundOneJobCard
              key={job.id}
              job={job}
              status="closed"
              onOpen={() => navigate(`/jobs/${job.id}`)}
            />
          ))}
          {archivedJobs.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">No paused rounds</div>
          )}
        </div>
      </div>
    </section>
  );
}

function RoundOneJobCard({
  job,
  status,
  onOpen,
}: {
  job: RoundOneJob;
  status: 'active' | 'complete' | 'closed';
  onOpen: () => void;
}) {
  return (
    <Card
      className="cursor-pointer gap-3 rounded-xl border bg-card py-4 transition-colors hover:border-primary/50"
      onClick={onOpen}
    >
      <CardHeader className="gap-2 px-4 pb-0">
        <div className="flex items-center justify-between gap-2">
          <Badge
            variant="secondary"
            className={cn(
              'h-6 rounded-full px-2.5 font-normal',
              status === 'active'
                ? 'bg-[#ff5600]/10 text-[#ff5600]'
                : status === 'complete'
                  ? 'bg-[#00c238]/10 text-[#00c238]'
                  : 'bg-[#fef6e7] text-[#c57d00]',
            )}
          >
            {status === 'active' ? (
              <JobActiveIcon className="size-3.5" />
            ) : (
              <Check className="size-3.5" />
            )}
            {status === 'active' ? 'Active' : status === 'complete' ? 'Scored' : 'Closed'}
          </Badge>
          <span className="text-xs font-medium text-muted-foreground">#{job.id.slice(-5)}</span>
        </div>
        <CardTitle className="text-base font-medium leading-snug">{job.title}</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="space-y-2 px-4 text-xs">
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <JobCustomerIcon className="size-3.5 text-[#15803d]" /> Category
          </span>
          <span className="font-medium text-foreground">{job.category || 'Engineering'}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <JobTimeIcon className="size-3.5 text-[#7c3aed]" /> Format
          </span>
          <span className="font-medium text-foreground">
            {job.max_minutes || 15}m &middot; {job.max_questions || 6} Qs
          </span>
        </div>
        <div className="flex items-center gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 flex-1 rounded-lg text-xs"
            onClick={() =>
              (window as any).openShareModalForJob?.(job.id, encodeURIComponent(job.title))
            }
          >
            <Link2 className="size-3" /> Share Link
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-lg px-2 text-xs"
            onClick={() =>
              (window as any).previewJobQuestions?.(job.id, encodeURIComponent(job.title))
            }
            title="Preview AI Questions"
          >
            <Eye className="size-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function RoundOneJobDetails({
  jobId,
  snapshot,
}: {
  jobId: string;
  snapshot: WorkspaceSnapshot;
}) {
  const { navigate } = useDashNav();
  const job = snapshot.jobs.find((j) => j.id === jobId) || snapshot.jobs[0];
  const [copied, setCopied] = useState(false);

  if (!job) {
    return (
      <section className="px-4 py-8 sm:px-6 lg:px-10">
        <Button variant="outline" size="sm" onClick={() => navigate('/jobs')}>
          <ArrowLeft className="size-4" /> Back to AI Interviews
        </Button>
        <div className="mt-6 rounded-xl border border-dashed p-10 text-center text-muted-foreground">
          Select an interview round or create a new AI Interview to inspect its rubric pipeline.
        </div>
      </section>
    );
  }

  const candidateUrl = `${window.location.origin}/interview.html?job=${encodeURIComponent(job.id)}`;
  const roleCandidates = snapshot.interviews.filter((iv) => iv.job_id === job.id);

  return (
    <section className="@container min-w-0 px-4 pt-4 pb-8 sm:px-6 sm:pt-7 lg:px-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => navigate('/jobs')}
          >
            <ArrowLeft className="size-4" /> All Rounds
          </Button>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{job.title}</h2>
            <p className="text-xs text-muted-foreground">
              {job.max_minutes || 15} mins &middot; {job.max_questions || 6} AI Questions &middot;{' '}
              {job.category || 'Engineering'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              navigator.clipboard?.writeText(candidateUrl).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
          >
            <Copy className="size-3.5" />
            <span>{copied ? 'Link Copied!' : 'Copy Test Link'}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() =>
              (window as any).openShareModalForJob?.(job.id, encodeURIComponent(job.title))
            }
          >
            <Link2 className="size-3.5" /> Share &amp; Invite
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() =>
              (window as any).previewJobQuestions?.(job.id, encodeURIComponent(job.title))
            }
          >
            <Eye className="size-3.5" /> Questions
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => (window as any).editInterview?.(job.id)}
          >
            <Pencil className="size-3.5" /> Edit
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="rounded-xl"
            onClick={() => (window as any).deleteInterview?.(job.id, encodeURIComponent(job.title))}
          >
            <Trash2 className="size-3.5" /> Delete
          </Button>
        </div>
      </div>

      <Tabs defaultValue="rubric" className="gap-0">
        <TabsList variant="line" className="h-12 w-full justify-start gap-0 border-b p-0">
          <TabsTrigger
            value="rubric"
            className="h-full flex-none px-4 text-sm font-medium data-[state=active]:text-primary"
          >
            Rubric &amp; Cost Matrix
          </TabsTrigger>
          <TabsTrigger
            value="candidates"
            className="h-full flex-none px-4 text-sm font-medium data-[state=active]:text-primary"
          >
            Candidates ({roleCandidates.length})
          </TabsTrigger>
          <TabsTrigger
            value="preview"
            className="h-full flex-none px-4 text-sm font-medium data-[state=active]:text-primary"
          >
            Candidate Test Room
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rubric" className="mt-6">
          <EstimatesContent key={job.id} sections={buildEstimateSectionsForJob(job)} />
        </TabsContent>

        <TabsContent value="candidates" className="mt-6">
          {roleCandidates.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-12 text-center text-muted-foreground">
              <span>No candidates screened yet for this role.</span>
              <Button size="sm" onClick={() => (window as any).selectJobForCandidates?.(job.id)}>
                Invite Candidates
              </Button>
            </div>
          ) : (
            <CandidateRowsTable rows={roleCandidates} />
          )}
        </TabsContent>

        <TabsContent value="preview" className="mt-6">
          <Card className="rounded-2xl border p-6">
            <h3 className="text-base font-semibold">Direct Candidate Screening Link</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Share this unique encrypted room link with candidates or test your interview setup
              live.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Input readOnly value={candidateUrl} className="max-w-xl font-mono text-xs" />
              <Button asChild>
                <a href={candidateUrl} target="_blank" rel="noopener noreferrer">
                  Launch Candidate Room
                </a>
              </Button>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </section>
  );
}
