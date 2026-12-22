import { toSlug } from '../cmsPresets';
import type { ContentStudioModel } from './useContentStudio';
export function Metadata({ model }: { model: ContentStudioModel }) {
  const {
    targetType,
    title,
    setTitle,
    slugLocked,
    setSlug,
    setSlugLocked,
    resolvedSlug,
    sortOrder,
    setSortOrder,
    category,
    setCategory,
    authorName,
    setAuthorName,
    authorRole,
    setAuthorRole,
    readTime,
    setReadTime,
    readStats,
    summary,
    setSummary,
    coverImage,
    setCoverImage,
    tags,
    setTags,
    placement,
    setPlacement,
    linkUrl,
    setLinkUrl,
    seoTitle,
    setSeoTitle,
    seoDescription,
    setSeoDescription,
    noindex,
    setNoindex,
  } = model;

  const effectiveSeoTitle = seoTitle.trim() || title.trim() || 'Untitled FlexHire Page';
  const effectiveSeoDesc =
    seoDescription.trim() ||
    summary.trim() ||
    'Read guides, interview playbooks, and hiring scorecards on FlexHire.';
  const previewPath =
    targetType === 'article' ? `/blog/${resolvedSlug || 'article-slug'}` : `/p/${resolvedSlug || 'page-slug'}`;
  return (
    <>
      <div className="grid gap-3 md:grid-cols-12">
        <div className="md:col-span-6">
          <label
            htmlFor="cms-title"
            className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
          >
            {targetType === 'article' ? 'Article Title (H1)' : 'Page Title (H1)'} *
          </label>
          <input
            id="cms-title"
            type="text"
            required
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugLocked) setSlug(toSlug(e.target.value));
            }}
            placeholder={
              targetType === 'article'
                ? 'e.g. How to Structure a 20-Minute Technical Screen'
                : 'e.g. Campus Hiring Guide'
            }
            className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
          />
        </div>

        <div className="md:col-span-4">
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="cms-slug" className="text-[12px] font-medium text-[var(--muted)]">
              URL Slug
            </label>
            <button
              type="button"
              onClick={() => {
                if (slugLocked) {
                  setSlugLocked(false);
                  setSlug(toSlug(title));
                } else {
                  setSlugLocked(true);
                }
              }}
              className="font-mono text-xs text-[var(--accent)] hover:underline"
            >
              {slugLocked ? 'Auto-sync from title' : 'Customize slug'}
            </button>
          </div>
          <input
            id="cms-slug"
            type="text"
            value={resolvedSlug}
            onChange={(e) => {
              setSlugLocked(true);
              setSlug(e.target.value);
            }}
            placeholder="custom-url-slug"
            className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px]"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="cms-sort"
            className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
          >
            Sort Order
          </label>
          <input
            id="cms-sort"
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px]"
          />
        </div>

        {targetType === 'article' ? (
          <>
            <div className="md:col-span-3">
              <label
                htmlFor="cms-category"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Category
              </label>
              <input
                id="cms-category"
                type="text"
                list="cms-category-suggestions"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Guides"
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              />
              <datalist id="cms-category-suggestions">
                <option value="Guides" />
                <option value="Engineering" />
                <option value="Comparisons" />
                <option value="Playbooks" />
                <option value="Product Updates" />
              </datalist>
            </div>
            <div className="md:col-span-3">
              <label
                htmlFor="cms-author"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Author Name
              </label>
              <input
                id="cms-author"
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              />
            </div>
            <div className="md:col-span-3">
              <label
                htmlFor="cms-author-role"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Author Role
              </label>
              <input
                id="cms-author-role"
                type="text"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              />
            </div>
            <div className="md:col-span-3">
              <label
                htmlFor="cms-readtime"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Read Time
              </label>
              <input
                id="cms-readtime"
                type="text"
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder={`Auto (${readStats.readTime})`}
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              />
            </div>
            <div className="md:col-span-5">
              <label
                htmlFor="cms-summary"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Summary / Meta Description
              </label>
              <input
                id="cms-summary"
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Short description shown on the /blog index card and search results"
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              />
            </div>
            <div className="md:col-span-4">
              <label
                htmlFor="cms-cover"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Cover Image URL (optional)
              </label>
              <input
                id="cms-cover"
                type="text"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://... or /assets/..."
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[12px]"
              />
            </div>
            <div className="md:col-span-3">
              <label
                htmlFor="cms-tags"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Tags (comma-separated)
              </label>
              <input
                id="cms-tags"
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Hiring, Rubrics, Voice"
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              />
            </div>
          </>
        ) : (
          <>
            <div className="md:col-span-4">
              <label
                htmlFor="cms-placement"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Website Navigation Placement
              </label>
              <select
                id="cms-placement"
                value={placement}
                onChange={(e) => setPlacement(e.target.value as typeof placement)}
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px]"
              >
                <option value="header">Header Navigation</option>
                <option value="footer">Footer Links</option>
                <option value="both">Both Header &amp; Footer</option>
                <option value="hidden">Hidden (Direct URL /p/{resolvedSlug || 'slug'} only)</option>
              </select>
            </div>
            <div className="md:col-span-8">
              <label
                htmlFor="cms-linkurl"
                className="mb-1 block text-[12px] font-medium text-[var(--muted)]"
              >
                Optional External / Action Link URL (leave blank for normal HTML page; if body is
                empty, /p/{resolvedSlug || 'slug'} redirects here)
              </label>
              <input
                id="cms-linkurl"
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://... or /pricing"
                className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[12px]"
              />
            </div>
          </>
        )}
      </div>

      {/* Neatly Distributed On-Page SEO & Google Search Preview */}
      <div className="mt-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
          <div>
            <h3 className="text-[13px] font-semibold text-[var(--text)]">
              On-Page SEO &amp; Search Visibility
            </h3>
            <p className="text-[11px] text-[var(--muted)]">
              Customize how this {targetType === 'article' ? 'article' : 'page'} appears in Google Search and control sitemap indexing.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-medium">
            <input
              type="checkbox"
              checked={noindex}
              onChange={(e) => setNoindex(e.target.checked)}
            />
            Hide from Google (noindex)
          </label>
        </div>

        <div className="mt-3 grid gap-4 md:grid-cols-12">
          <div className="space-y-3 md:col-span-7">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="cms-seo-title" className="text-[12px] font-medium text-[var(--muted)]">
                  SEO Title (optional, defaults to H1 Title)
                </label>
                <span
                  className={`font-mono text-[11px] ${effectiveSeoTitle.length > 60 ? 'text-amber-500' : 'text-[var(--muted)]'}`}
                >
                  {effectiveSeoTitle.length} / 60
                </span>
              </div>
              <input
                id="cms-seo-title"
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder={title.trim() || 'e.g. Technical Screening Guide | FlexHire'}
                className="h-9 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="cms-seo-desc" className="text-[12px] font-medium text-[var(--muted)]">
                  Meta Description (optional, defaults to Summary)
                </label>
                <span
                  className={`font-mono text-[11px] ${effectiveSeoDesc.length > 160 ? 'text-amber-500' : 'text-[var(--muted)]'}`}
                >
                  {effectiveSeoDesc.length} / 160
                </span>
              </div>
              <textarea
                id="cms-seo-desc"
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder={summary.trim() || 'Concise 1-2 sentence summary for search engines...'}
                className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[12px]"
              />
            </div>
          </div>

          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3.5 md:col-span-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                Google Search Preview
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${noindex ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-500'}`}
              >
                {noindex ? 'Hidden (noindex)' : 'Indexed in Sitemap'}
              </span>
            </div>
            <p className="mt-2 truncate font-mono text-[11px] text-[var(--muted)]">
              https://www.flexhire.live{previewPath}
            </p>
            <p className="mt-0.5 line-clamp-1 text-[15px] font-semibold text-blue-500">
              {effectiveSeoTitle}
            </p>
            <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-[var(--muted)]">
              {effectiveSeoDesc}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
