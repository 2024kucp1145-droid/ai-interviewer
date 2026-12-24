import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { RichContent } from '@/components/shared/RichContent';
import { PageShell } from '@/components/layout/PageShell';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import { apiFetch } from '@/lib/api';
import { isSafeUrl } from '@/lib/sanitizeHtml';
import { useDocumentHead } from '@/lib/seo';

interface SitePagePayload {
  id: string;
  slug: string;
  title: string;
  content?: string;
  seo_title?: string;
  seo_description?: string;
  noindex?: number;
  link_url?: string;
  placement?: string;
  updated_at?: string;
}

export function CustomSitePage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [page, setPage] = useState<SitePagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentHead({
    noIndex: !!page?.noindex,
    title: page?.seo_title || (page ? `${page.title} | FlexHire` : 'Page | FlexHire'),
    description: page?.seo_description || page?.title || 'Published custom page on FlexHire.',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiFetch<{ page?: SitePagePayload }>(`/api/pages/${encodeURIComponent(slug)}`, {
      skipAuth: true,
    })
      .then((res) => {
        if (!active) return;
        const found = res.page || null;
        if (
          found?.link_url &&
          !String(found.content || '').trim() &&
          isSafeUrl(found.link_url, true, false)
        ) {
          window.location.replace(found.link_url);
          return;
        }
        setPage(found);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Page not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <PageShell>
      <section className="r1-section">
        <div className="r1-container max-w-[860px]">
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-mono text-[12px] text-[var(--muted)] no-underline hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to FlexHire
          </Link>

          {loading ? (
            <p className="mt-8 font-mono text-[14px] text-[var(--muted)]">Loading page…</p>
          ) : error || !page ? (
            <MagicBentoPanel className="mt-8" bodyClassName="p-8" radius={12}>
              <h1 className="font-display text-[36px]">Page not found</h1>
              <p className="mt-2 text-[var(--muted)]">
                {error || 'This page does not exist or is currently a draft.'}
              </p>
            </MagicBentoPanel>
          ) : (
            <article className="mt-6">
              <h1 className="font-display text-[42px] leading-[1.08] tracking-[-0.02em] md:text-[52px]">
                {page.title}
              </h1>
              <RichContent
                source={page.content || '<p>No content added yet.</p>'}
                className="mt-8"
              />
              {page.link_url && isSafeUrl(page.link_url, true, false) && (
                <div className="mt-8 border-t border-[var(--border)] pt-6">
                  <a
                    href={page.link_url}
                    target={/^https?:\/\//i.test(page.link_url) ? '_blank' : undefined}
                    rel={/^https?:\/\//i.test(page.link_url) ? 'noopener noreferrer' : undefined}
                    className="r1-btn-primary inline-flex no-underline"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Visit website
                  </a>
                </div>
              )}
            </article>
          )}
        </div>
      </section>
    </PageShell>
  );
}
