import { useSiteConfig } from './siteConfig';

export interface MainCopy {
  title: string;
  summary: string;
  content: string;
  seo_title?: string;
  seo_description?: string;
  noindex?: number;
  updated_at?: string;
}
export interface MainCollection {
  live: Record<string, MainCopy>;
  drafts: Record<string, MainCopy>;
}
export const mainDefaults: Record<string, MainCopy & { name: string }> = {
  '/': {
    name: 'Home',
    title: 'AI interviews by voice or text',
    summary: 'Send candidates one link. Review their answers and compare scores by skill.',
    content: '',
  },
  '/about': {
    name: 'About Us',
    title: 'Meet the person behind the résumé.',
    summary:
      'We build AI interviews that let candidates explain how they work and help hiring teams review the answers behind each score.',
    content:
      'A résumé might say “customer support.” It rarely tells you how someone handled a late delivery when a child’s birthday party was just hours away.\n\nWe built FlexHire to give more applicants a chance to tell that story. A first interview can happen without finding a time that works for two calendars.\n\nFor the hiring team, the important part is being able to revisit what a candidate actually said, ask a better follow-up question and make their own decision.',
  },
  '/pricing': {
    name: 'Pricing',
    title: 'Interview pricing',
    summary: 'Enter a quantity or compare packs. All prices are in USD.',
    content: '',
  },
  '/blog': {
    name: 'Blog',
    title: 'Hiring guides',
    summary: 'Practical advice for planning interviews and reviewing answers.',
    content: '',
  },
  '/careers': {
    name: 'Careers',
    title: 'Find open roles',
    summary: 'Paste a company careers link or enter the organization ID from the recruiter.',
    content: '',
  },
  '/privacy': {
    name: 'Privacy',
    title: 'Privacy Notice & Data Processing',
    summary: '',
    content: '',
  },
  '/terms': { name: 'Terms', title: 'Terms and Conditions', summary: '', content: '' },
};
export function useMainPage(path: string) {
  const config = useSiteConfig();
  return config.mainPages?.[path] ?? mainDefaults[path];
}
export function pageMeta(page?: MainCopy) {
  return page
    ? {
        ...(page.seo_title && { title: page.seo_title }),
        ...(page.seo_description && { description: page.seo_description }),
        noIndex: !!page.noindex,
      }
    : {};
}
