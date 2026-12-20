import React from 'react';
import {
  BookOpen,
  Briefcase,
  CreditCard,
  FileText,
  Globe,
  KeyRound,
  Moon,
  Plus,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import {
  CustomersIcon,
  JobsIcon,
  LogoutIcon,
  SettingsIcon,
} from '@/components/dashboards/jobtracker-dashboard/assets/icons';
import { Logo } from '@/components/dashboards/jobtracker-dashboard/assets/logo';
import { useRoundOneTheme } from '@/components/micro/useRoundOneTheme';
import { type WorkspaceSnapshot, type RoutePath } from './types';
import { useDashNav } from './navigation';

export function R1Sidebar({
  snapshot,
  responsesCount,
}: {
  snapshot: WorkspaceSnapshot;
  responsesCount: number;
}) {
  const { pathname, navigate } = useDashNav();
  const { isMobile, setOpenMobile } = useSidebar();
  const { isDark } = useRoundOneTheme();

  const navItems: {
    label: string;
    href: RoutePath;
    icon: React.ComponentType<any>;
    badge?: number;
  }[] = [
    {
      label: 'AI Interviews',
      href: '/jobs',
      icon: JobsIcon,
      badge: snapshot.jobs.length || undefined,
    },
    {
      label: 'Candidates',
      href: '/',
      icon: CustomersIcon,
      badge: snapshot.interviews.length || undefined,
    },
    { label: 'AI Studio Tools', href: '/tools', icon: Sparkles },
    { label: 'Send Invites', href: '/invite', icon: UserPlus },
    { label: '100+ Role Bank', href: '/classic-jobs', icon: Briefcase },
    { label: 'Team & API Keys', href: '/keys', icon: KeyRound },
    { label: 'Usage & Billing', href: '/metrics', icon: CreditCard },
  ];

  const handleNav = (href: RoutePath) => {
    navigate(href);
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="offcanvas" className="border-none">
      <SidebarHeader className="gap-5 p-3 transition-[padding] duration-200">
        <div className="flex items-center justify-between px-2 pt-1">
          <a
            href="#jobs"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/jobs');
            }}
            className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Logo className="size-6 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate text-lg font-bold tracking-tight">
              ROUND<span className="text-primary">ONE</span>
            </span>
          </a>
          <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px] font-semibold">
            STUDIO
          </Badge>
        </div>

        <Button
          type="button"
          className="h-10 w-full justify-start gap-2 rounded-xl font-semibold shadow-sm"
          onClick={() => (window as any).startInterviewCreationWizard?.()}
        >
          <Plus className="size-4" />
          <span>New AI Interview</span>
        </Button>

        <SidebarMenu className="gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={item.label}
                  className={cn(
                    'h-10 gap-3 rounded-xl px-3 text-sm font-medium tracking-tight text-muted-foreground',
                    active && 'bg-background text-primary shadow-xs',
                    !active && 'hover:!bg-background hover:!text-foreground',
                  )}
                  onClick={() => handleNav(item.href)}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                      {item.badge}
                    </span>
                  )}
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-3 py-2">
        <div className="rounded-xl border border-border/60 bg-background/70 p-3 text-xs">
          <div className="flex items-center justify-between font-semibold">
            <span className="text-muted-foreground">Responses Drawer</span>
            <span className="text-primary">{responsesCount}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2 h-8 w-full justify-start gap-2 rounded-lg text-xs"
            onClick={() => (window as any).openResponsesDrawer?.()}
          >
            <FileText className="size-3.5 text-primary" />
            <span>View Scorecards</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-1.5 h-8 w-full justify-start gap-2 rounded-lg text-xs"
            onClick={() => (window as any).openQuestionBankModal?.()}
          >
            <BookOpen className="size-3.5 text-primary" />
            <span>4,111+ LeetCode Bank</span>
          </Button>
        </div>
      </SidebarContent>

      <SidebarFooter className="p-3">
        <SidebarMenu className="gap-1.5">
          <SidebarMenuItem className="flex items-center gap-1">
            <SidebarMenuButton
              className="h-10 flex-1 gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:!bg-background hover:!text-foreground"
              onClick={() => (window as any).openOrgCareersPage?.()}
            >
              <Globe className="size-4" />
              <span className="truncate">Careers Portal</span>
            </SidebarMenuButton>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-10 shrink-0 rounded-xl text-muted-foreground hover:!bg-background hover:!text-foreground"
              onClick={(e) => (window as any).toggleTheme?.(e)}
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
              title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-10 gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:!bg-background hover:!text-foreground"
              onClick={() => (window as any).togglePublicShowcase?.('home')}
            >
              <SettingsIcon className="size-4" />
              <span className="truncate">Public Showcase</span>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-10 gap-3 rounded-xl px-3 text-sm font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => (window as any).roundOneSignOut?.(false)}
            >
              <LogoutIcon className="size-4" />
              <span className="truncate">Sign Out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
