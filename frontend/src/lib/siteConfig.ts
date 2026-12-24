import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface PublicSitePageLink {
  id: string;
  slug: string;
  title: string;
  link_url: string;
  placement: string;
  sort_order: number;
  has_content: number;
}

export interface PublicSiteConfig {
  mainPages?: Record<string, import('./mainPages').MainCopy>;
  brandName?: string;
  tagline?: string;
  supportEmail?: string;
  pages?: PublicSitePageLink[];
}

let pending: Promise<PublicSiteConfig> | undefined;
export function useSiteConfig() {
  const [config, setConfig] = useState<PublicSiteConfig>({});
  useEffect(() => {
    let active = true;
    pending ??= apiFetch<PublicSiteConfig>('/api/site/config', { skipAuth: true }).finally(() => {
      pending = undefined;
    });
    pending
      .then((result) => {
        if (active && result) setConfig(result);
      })
      .catch(() => {
        /* Static content stays available offline. */
      });
    return () => {
      active = false;
    };
  }, []);
  return config;
}
export function useSitePages() {
  const { pages } = useSiteConfig();
  return Array.isArray(pages) ? pages : [];
}
