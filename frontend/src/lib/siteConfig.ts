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
  brandName?: string;
  tagline?: string;
  supportEmail?: string;
  pages?: PublicSitePageLink[];
}

export function useSitePages() {
  const [pages, setPages] = useState<PublicSitePageLink[]>([]);

  useEffect(() => {
    let active = true;
    apiFetch<PublicSiteConfig>('/api/site/config', { skipAuth: true })
      .then((res) => {
        if (active && Array.isArray(res?.pages)) {
          setPages(res.pages);
        }
      })
      .catch(() => {
        // Non-fatal: static navigation remains intact
      });
    return () => {
      active = false;
    };
  }, []);

  return pages;
}
