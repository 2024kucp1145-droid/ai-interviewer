import React from 'react';
import {
  BookOpen,
  Briefcase,
  CreditCard,
  FileText,
  Globe,
  KeyRound,
  LogOut,
  Plus,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import {
  CustomersIcon,
  JobsIcon,
  MenuIcon,
  NotificationIcon,
} from '@/components/dashboards/jobtracker-dashboard/assets/icons';
import { type WorkspaceSnapshot } from './types';
import { useDashNav } from './navigation';

export function R1TopNavbar({
  snapshot,
  responsesCount,
}: {
  snapshot: WorkspaceSnapshot;
  responsesCount: number;
}) {
  const isMobile = useIsMobile();
  const { pathname, navigate } = useDashNav();

  const meta: { label: string; icon: React.ComponentType<any> } = pathname.startsWith('/jobs')
    ? { label: 'AI Interviews', icon: JobsIcon }
    : pathname === '/tools'
      ? { label: 'AI Interview Studio Tools', icon: Sparkles }
      : pathname === '/invite'
        ? { label: 'Send Invites & Cohort', icon: UserPlus }
        : pathname === '/classic-jobs'
          ? { label: '100+ Role Templates', icon: Briefcase }
          : pathname === '/keys'
            ? { label: 'Team & API Vault', icon: KeyRound }
            : pathname === '/metrics'
              ? { label: 'Usage, Credits & Billing', icon: CreditCard }
              : { label: 'Candidates & Pipeline', icon: CustomersIcon };

  const PageIcon = meta.icon;
  const userName =
    snapshot.user?.full_name || snapshot.user?.fullName || snapshot.user?.email || 'Recruiter';
  const userEmail = snapshot.user?.email || 'recruiter@example.com';
  const initials =
    userName
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'FH';
  const credits =
    snapshot.org?.credits !== undefined
      ? snapshot.org.credits
      : snapshot.org?.included_interviews !== undefined
        ? snapshot.org.included_interviews
        : 10;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border/60 px-4 sm:px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger size="icon-lg" className="md:hidden" aria-label="Toggle sidebar" />
        <PageIcon className="hidden size-5 shrink-0 text-primary md:block" />
        <span className="truncate text-lg font-semibold tracking-tight">{meta.label}</span>
        <Badge
          variant="secondary"
          className="hidden sm:inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium"
        >
          {credits} Credits Ready
        </Badge>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="hidden h-9 rounded-full px-3 lg:inline-flex"
          onClick={() => (window as any).openQuestionBankModal?.()}
        >
          <BookOpen className="size-4 text-primary" />
          <span>4,111+ Bank</span>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          className="relative rounded-full"
          aria-label="Open responses and scorecards"
          onClick={() => (window as any).openResponsesDrawer?.()}
          title="Responses & AI Scorecards"
        >
          <NotificationIcon className="size-5" />
          {responsesCount > 0 && (
            <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {responsesCount > 9 ? '9+' : responsesCount}
            </span>
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'lg' }),
              'gap-1.5 rounded-full p-1 pr-2',
            )}
            aria-label="Open recruiter menu"
          >
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary/15 font-bold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <MenuIcon className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align={isMobile ? 'center' : 'end'}
            sideOffset={8}
            collisionPadding={isMobile ? 16 : 8}
            className="w-72 rounded-xl p-2"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2">
                <Avatar className="size-9">
                  <AvatarFallback className="bg-primary/15 font-bold text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{userName}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {userEmail}
                  </span>
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="rounded-lg"
                onClick={() => (window as any).startInterviewCreationWizard?.()}
              >
                <Plus />
                New AI Interview Round
              </DropdownMenuItem>
              <DropdownMenuItem
                className="rounded-lg"
                onClick={() => (window as any).openResponsesDrawer?.()}
              >
                <FileText />
                Responses &amp; Scorecards ({responsesCount})
              </DropdownMenuItem>
              <DropdownMenuItem
                className="rounded-lg"
                onClick={() => (window as any).openQuestionBankModal?.()}
              >
                <BookOpen />
                4,111+ LeetCode Bank
              </DropdownMenuItem>
              <DropdownMenuItem
                className="rounded-lg"
                onClick={() => (window as any).openOrgCareersPage?.()}
              >
                <Globe />
                Public Careers Portal
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg" onClick={() => navigate('/keys')}>
                <KeyRound />
                Team &amp; API Key Vault
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg" onClick={() => navigate('/metrics')}>
                <CreditCard />
                Usage &amp; Billing ({credits} credits)
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="rounded-lg"
              onClick={() => (window as any).roundOneSignOut?.(false)}
            >
              <LogOut />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
