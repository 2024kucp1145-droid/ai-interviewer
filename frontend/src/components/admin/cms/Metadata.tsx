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
  } = model;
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
              className="font-mono text-[10px] text-[var(--accent)] hover:underline"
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
    </>
  );
}
