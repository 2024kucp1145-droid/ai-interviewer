import { useMemo, useState } from 'react';
import { EllipsisVertical, FileText, Plus, UserPlus, Users } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { SearchIcon } from '@/components/dashboards/jobtracker-dashboard/assets/icons';
import { type RoundOneInterview, type WorkspaceSnapshot } from './types';
import { useDashNav } from './navigation';

export function CandidateRowsTable({ rows }: { rows: RoundOneInterview[] }) {
  return (
    <Table className="min-w-[44rem] table-fixed text-sm">
      <colgroup>
        <col className="w-[26%]" />
        <col className="w-[26%]" />
        <col className="w-[24%]" />
        <col className="w-[14%]" />
        <col className="w-[10%]" />
      </colgroup>
      <TableHeader className="[&_tr]:border-0">
        <TableRow className="bg-muted hover:bg-muted!">
          <TableHead className="h-11 px-4 font-normal text-muted-foreground first:rounded-l-xl">
            Candidate
          </TableHead>
          <TableHead className="h-11 px-4 font-normal text-muted-foreground">Email</TableHead>
          <TableHead className="h-11 px-4 font-normal text-muted-foreground">
            Interview Role
          </TableHead>
          <TableHead className="h-11 px-4 font-normal text-muted-foreground">
            Score &amp; Status
          </TableHead>
          <TableHead className="h-11 px-4 text-center font-normal text-muted-foreground last:rounded-r-xl">
            Tools
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((cand) => {
          const name = cand.candidate_name || 'Candidate';
          const scoreLabel =
            cand.score !== null && cand.score !== undefined
              ? `${cand.score}/100`
              : cand.state || 'Invited';
          return (
            <TableRow key={cand.id} className="h-16 hover:bg-muted/30">
              <TableCell className="px-4 font-medium">
                <div className="flex items-center gap-3">
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-primary/15 text-xs font-bold text-primary">
                      {name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate">{name}</span>
                </div>
              </TableCell>
              <TableCell className="truncate px-4 text-muted-foreground">
                {cand.candidate_email || 'N/A'}
              </TableCell>
              <TableCell className="truncate px-4 text-muted-foreground">
                {cand.job_title || 'AI Screening'}
              </TableCell>
              <TableCell className="px-4">
                <Badge
                  variant="secondary"
                  className={cn(
                    'rounded-full font-medium',
                    cand.score != null && cand.score >= 70
                      ? 'bg-[#00c238]/10 text-[#00c238]'
                      : 'bg-primary/10 text-primary',
                  )}
                >
                  {scoreLabel}
                </Badge>
              </TableCell>
              <TableCell className="px-4 text-center">
                <DropdownMenu>
                  <DropdownMenuTrigger
                    className={cn(
                      buttonVariants({ variant: 'ghost', size: 'icon-lg' }),
                      'rounded-full text-muted-foreground',
                    )}
                    aria-label={`Actions for ${name}`}
                  >
                    <EllipsisVertical className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => (window as any).openResponsesDrawer?.()}>
                      <FileText /> View Scorecard
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => (window as any).switchTab?.('candidates')}>
                      <Users /> Open in Full Roster
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          );
        })}
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
              No candidates found yet. Send invites to begin autonomous AI screening.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function CandidatesContentView({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const { navigate } = useDashNav();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return snapshot.interviews;
    return snapshot.interviews.filter(
      (c) =>
        String(c.candidate_name || '')
          .toLowerCase()
          .includes(q) ||
        String(c.candidate_email || '')
          .toLowerCase()
          .includes(q) ||
        String(c.job_title || '')
          .toLowerCase()
          .includes(q),
    );
  }, [snapshot.interviews, query]);

  return (
    <section className="@container min-w-0 px-4 pt-4 pb-8 sm:px-6 sm:pt-7 lg:px-10">
      <div className="flex flex-col gap-4 sm:gap-6 @4xl:flex-row @4xl:items-center @4xl:justify-between">
        <div className="flex items-center justify-between gap-3 @4xl:shrink-0">
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-3xl">Candidates</h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Track live AI interviews, evidence scores, and invite links across cohorts.
            </p>
          </div>
          <Button className="h-10 rounded-lg px-3 sm:hidden" onClick={() => navigate('/invite')}>
            Invite <Plus className="size-4" />
          </Button>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row @4xl:w-auto">
          <div className="relative min-w-0 flex-1 sm:mr-auto sm:max-w-80 lg:max-w-96 @4xl:mr-0 @4xl:w-80 @4xl:flex-none">
            <SearchIcon className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-11 rounded-xl border-0 bg-muted pl-10 shadow-none md:text-base"
              placeholder="Search candidates, email, role..."
              aria-label="Search candidates"
            />
          </div>
          <Button
            size="lg"
            className="hidden h-11 rounded-xl px-4 text-base sm:inline-flex"
            onClick={() => navigate('/invite')}
          >
            Invite Candidates <UserPlus className="size-4" />
          </Button>
        </div>
      </div>

      <div className="mt-6 sm:mt-8">
        <CandidateRowsTable rows={filtered} />
      </div>
    </section>
  );
}
