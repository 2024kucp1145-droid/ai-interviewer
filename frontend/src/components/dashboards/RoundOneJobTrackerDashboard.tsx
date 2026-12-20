'use client';
import React, { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { type WorkspaceSnapshot, type RoutePath } from './tracker/types';
import { readSnapshot } from './tracker/snapshot';
import { RoundOneJobDetails, JobsKanbanBoard } from './tracker/Jobs';
import { AiInterviewToolsHub } from './tracker/InterviewTools';
import { LegacyWorkspaceTabHost } from './tracker/LegacyWorkspace';
import { CandidatesContentView } from './tracker/Candidates';
import { NavContext } from './tracker/navigation';
import { R1Sidebar } from './tracker/Sidebar';
import { R1TopNavbar } from './tracker/TopNavbar';

export function RoundOneJobTrackerDashboard() {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(readSnapshot);
  const [pathname, setPathname] = useState<RoutePath>('/jobs');
  const [responsesCount, setResponsesCount] = useState<number>(0);
  const suppressTabSyncRef = useRef(false);

  const handleLegacySyncTrigger = React.useCallback(() => {
    suppressTabSyncRef.current = true;
    window.setTimeout(() => {
      suppressTabSyncRef.current = false;
    }, 60);
  }, []);

  useEffect(() => {
    const host = document.getElementById('react-dashboard-dock');
    if (host) host.setAttribute('data-react-mounted', '1');

    const sync = () => {
      setSnapshot(readSnapshot());
      const badgeEl = document.getElementById('responses-count-badge');
      const countNum = parseInt(badgeEl?.textContent || '0', 10);
      setResponsesCount(Number.isFinite(countNum) ? countNum : 0);
    };

    sync();

    const onAuth = () => sync();
    const onJobs = () => sync();
    const onInterviews = () => sync();
    const onTab = (e: Event) => {
      if (suppressTabSyncRef.current) return;
      const tab = (e as CustomEvent)?.detail?.tab;
      setPathname((curr) => {
        if (tab === 'candidates') return curr === '/invite' ? curr : '/invite';
        if (tab === 'keys') return '/keys';
        if (tab === 'metrics') return '/metrics';
        if (tab === 'jobs') return curr === '/classic-jobs' ? curr : '/jobs';
        return curr;
      });
    };

    const bodyObs = new MutationObserver(sync);
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    window.addEventListener('roundone:auth-state', onAuth);
    window.addEventListener('roundone:jobs-loaded', onJobs);
    window.addEventListener('roundone:interviews-loaded', onInterviews);
    window.addEventListener('roundone:dashboard-tab', onTab);

    return () => {
      bodyObs.disconnect();
      window.removeEventListener('roundone:auth-state', onAuth);
      window.removeEventListener('roundone:jobs-loaded', onJobs);
      window.removeEventListener('roundone:interviews-loaded', onInterviews);
      window.removeEventListener('roundone:dashboard-tab', onTab);
    };
  }, []);

  if (!snapshot.isAuthenticated) {
    return null;
  }

  let routeContent: ReactNode;
  if (pathname.startsWith('/jobs/')) {
    routeContent = (
      <RoundOneJobDetails jobId={pathname.slice('/jobs/'.length)} snapshot={snapshot} />
    );
  } else if (pathname === '/jobs') {
    routeContent = <JobsKanbanBoard snapshot={snapshot} responsesCount={responsesCount} />;
  } else if (pathname === '/tools') {
    routeContent = <AiInterviewToolsHub responsesCount={responsesCount} />;
  } else if (pathname === '/invite') {
    routeContent = (
      <LegacyWorkspaceTabHost
        key="invite"
        tabName="candidates"
        onSyncTrigger={handleLegacySyncTrigger}
      />
    );
  } else if (pathname === '/classic-jobs') {
    routeContent = (
      <LegacyWorkspaceTabHost
        key="classic-jobs"
        tabName="jobs"
        onSyncTrigger={handleLegacySyncTrigger}
      />
    );
  } else if (pathname === '/keys') {
    routeContent = (
      <LegacyWorkspaceTabHost key="keys" tabName="keys" onSyncTrigger={handleLegacySyncTrigger} />
    );
  } else if (pathname === '/metrics') {
    routeContent = (
      <LegacyWorkspaceTabHost
        key="metrics"
        tabName="metrics"
        onSyncTrigger={handleLegacySyncTrigger}
      />
    );
  } else {
    routeContent = <CandidatesContentView snapshot={snapshot} />;
  }

  return (
    <NavContext.Provider value={{ pathname, navigate: setPathname }}>
      <div className="tw-reset-scope">
        <TooltipProvider>
          <SidebarProvider
            defaultOpen
            className="jobtracker-dashboard h-svh min-h-0 overflow-hidden"
            style={
              {
                '--sidebar-width': '17rem',
                '--sidebar-width-icon': '3.5rem',
              } as CSSProperties
            }
          >
            <R1Sidebar snapshot={snapshot} responsesCount={responsesCount} />
            <SidebarInset className="h-svh overflow-hidden bg-background">
              <R1TopNavbar snapshot={snapshot} responsesCount={responsesCount} />
              <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">{routeContent}</div>
            </SidebarInset>
          </SidebarProvider>
        </TooltipProvider>
      </div>
    </NavContext.Provider>
  );
}

export default RoundOneJobTrackerDashboard;
