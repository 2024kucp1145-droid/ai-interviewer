import { useEffect } from 'react';

const CANONICAL_ORIGIN = 'https://www.flexhire.live';
const PRIVATE_ROUTE_PREFIXES = [
  '/admin',
  '/app',
  '/signin',
  '/signup',
  '/auth',
  '/interview',
  '/portal',
  '/share',
  '/results',
];

const HTML_ALIAS_MAP: Record<string, string> = {
  '/index.html': '/',
  '/pricing.html': '/pricing',
  '/blog.html': '/blog',
  '/careers.html': '/careers',
  '/privacy.html': '/privacy',
  '/terms.html': '/terms',
  '/admin.html': '/admin',
  '/interview.html': '/interview',
  '/share.html': '/share',
  '/results.html': '/app/interviews',
};

function upsertMeta(selector: string, createAttr: ['name' | 'property', string], content: string) {
  let tag = document.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(createAttr[0], createAttr[1]);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function resolveCanonicalPath(explicitPath?: string): string {
  if (explicitPath) return explicitPath.startsWith('/') ? explicitPath : `/${explicitPath}`;
  const rawPath = window.location.pathname || '/';
  if (rawPath === '/blog.html') {
    const slug = new URLSearchParams(window.location.search).get('slug')?.trim();
    if (slug) return `/blog/${encodeURIComponent(slug)}`;
  }
  return HTML_ALIAS_MAP[rawPath] ?? rawPath;
}

interface SeoMeta {
  title: string;
  description: string;
  canonicalPath?: string;
  noIndex?: boolean;
}

export function useDocumentHead({ title, description, canonicalPath, noIndex }: SeoMeta) {
  useEffect(() => {
    document.title = title;
    upsertMeta('meta[name="description"]', ['name', 'description'], description);
    upsertMeta('meta[property="og:title"]', ['property', 'og:title'], title);
    upsertMeta('meta[property="og:description"]', ['property', 'og:description'], description);

    const path = resolveCanonicalPath(canonicalPath);
    const canonicalUrl = `${CANONICAL_ORIGIN}${path === '/' ? '/' : path}`;

    let canonicalTag = document.querySelector('link[rel="canonical"]');
    if (!canonicalTag) {
      canonicalTag = document.createElement('link');
      canonicalTag.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.setAttribute('href', canonicalUrl);
    upsertMeta('meta[property="og:url"]', ['property', 'og:url'], canonicalUrl);

    const isPrivate =
      noIndex ??
      PRIVATE_ROUTE_PREFIXES.some(
        (prefix) =>
          path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}.`),
      );
    upsertMeta(
      'meta[name="robots"]',
      ['name', 'robots'],
      isPrivate ? 'noindex, nofollow' : 'index, follow',
    );
  }, [title, description, canonicalPath, noIndex]);
}
