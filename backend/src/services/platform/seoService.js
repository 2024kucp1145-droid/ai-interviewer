/**
 * SEO & Crawler Configuration Service
 * Generates standards-compliant robots.txt and dynamic XML sitemaps
 * covering static marketing pages, published blog articles, and published CMS pages.
 */

export const DEFAULT_CANONICAL_SITE_URL = 'https://www.flexhire.live';

export const STATIC_SITEMAP_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/pricing', changefreq: 'weekly', priority: '0.9' },
  { path: '/blog', changefreq: 'daily', priority: '0.9' },
  { path: '/about', changefreq: 'monthly', priority: '0.7' },
  { path: '/careers', changefreq: 'weekly', priority: '0.7' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.4' },
  { path: '/terms', changefreq: 'yearly', priority: '0.4' },
];

export function normalizeBaseUrl(rawUrl) {
  const candidate = String(
    rawUrl || process.env.CANONICAL_SITE_URL || DEFAULT_CANONICAL_SITE_URL,
  ).trim();
  return candidate.replace(/\/+$/, '') || DEFAULT_CANONICAL_SITE_URL;
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatIsoDate(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(raw)
    ? raw.replace(' ', 'T') + 'Z'
    : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

export function buildRobotsTxt(baseUrl = DEFAULT_CANONICAL_SITE_URL) {
  const origin = normalizeBaseUrl(baseUrl);
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /api/resources',
    'Allow: /api/resources/',
    'Allow: /api/site/config',
    'Allow: /api/pages/',
    'Allow: /public/careers/',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /admin.html',
    'Disallow: /app',
    'Disallow: /app/',
    'Disallow: /auth/',
    'Disallow: /billing',
    'Disallow: /billing/',
    'Disallow: /candidates',
    'Disallow: /health',
    'Disallow: /interview',
    'Disallow: /interview/',
    'Disallow: /interview.html',
    'Disallow: /interviews',
    'Disallow: /jobs',
    'Disallow: /org',
    'Disallow: /portal/',
    'Disallow: /question-bank',
    'Disallow: /results.html',
    'Disallow: /share',
    'Disallow: /share/',
    'Disallow: /share.html',
    'Disallow: /signin',
    'Disallow: /signup',
    'Disallow: /usage',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml({
  baseUrl = DEFAULT_CANONICAL_SITE_URL,
  mainPages = {},
  resources = [],
  pages = [],
} = {}) {
  const origin = normalizeBaseUrl(baseUrl);
  const seen = new Set();
  const entries = [];

  const pushEntry = ({ loc, lastmod = '', changefreq = 'weekly', priority = '0.7' }) => {
    if (!loc || seen.has(loc)) return;
    seen.add(loc);
    entries.push({ loc, lastmod: formatIsoDate(lastmod), changefreq, priority });
  };

  for (const route of STATIC_SITEMAP_ROUTES) {
    if (Number(mainPages[route.path]?.noindex) === 1) continue;
    pushEntry({
      loc: `${origin}${route.path}`,
      changefreq: route.changefreq,
      priority: route.priority,
    });
  }

  for (const article of resources) {
    if (Number(article?.noindex) === 1) continue;
    const slug = String(article?.slug || '')
      .trim()
      .replace(/^\/+/, '');
    if (!slug) continue;
    pushEntry({
      loc: `${origin}/blog/${encodeURIComponent(slug)}`,
      lastmod: article.updated_at || article.created_at,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const page of pages) {
    if (Number(page?.noindex) === 1) continue;
    const slug = String(page?.slug || '')
      .trim()
      .replace(/^\/+/, '');
    const hasContent = Boolean(String(page?.content || '').trim());
    if (!slug || !hasContent) continue;
    pushEntry({
      loc: `${origin}/p/${encodeURIComponent(slug)}`,
      lastmod: page.updated_at || page.created_at,
      changefreq: 'monthly',
      priority: '0.7',
    });
  }

  const body = entries
    .map(
      (entry) =>
        `  <url>\n` +
        `    <loc>${escapeXml(entry.loc)}</loc>\n` +
        (entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n` : '') +
        `    <changefreq>${escapeXml(entry.changefreq)}</changefreq>\n` +
        `    <priority>${escapeXml(entry.priority)}</priority>\n` +
        `  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
