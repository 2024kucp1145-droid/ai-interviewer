import { RichContent } from '@/components/shared/RichContent';
import { isSafeUrl } from '@/lib/sanitizeHtml';
import type { ContentStudioModel } from './useContentStudio';
export function ArticlePreview({ model }: { model: ContentStudioModel }) {
  const {
    editorView,
    targetType,
    coverImage,
    title,
    category,
    resolvedSlug,
    readTime,
    readStats,
    summary,
    authorName,
    authorRole,
    content,
  } = model;
  return (
    <>
      {editorView === 'preview' && (
        <div className="mx-auto max-w-[820px] rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-10">
          {targetType === 'article' &&
            coverImage.trim() &&
            isSafeUrl(coverImage.trim(), false, false) && (
              <img
                src={coverImage.trim()}
                alt={title || 'Cover image'}
                className="mb-6 max-h-[340px] w-full rounded-[12px] border border-[var(--border)] object-cover"
              />
            )}
          <div className="flex flex-wrap items-center gap-3 font-mono text-[12px] uppercase text-[var(--accent)]">
            <span>
              {targetType === 'article'
                ? category || 'Guides'
                : `Page · /p/${resolvedSlug || 'slug'}`}
            </span>
            {targetType === 'article' && (
              <span className="text-[var(--muted)]">{readTime.trim() || readStats.readTime}</span>
            )}
          </div>
          <h1 className="mt-2 font-display text-[42px] leading-[1.08] tracking-[-0.02em]">
            {title.trim() || 'Untitled Document'}
          </h1>
          {targetType === 'article' && summary.trim() && (
            <p className="mt-3 text-[17px] text-[var(--muted)]">{summary}</p>
          )}
          {targetType === 'article' && authorName.trim() && (
            <p className="mt-3 border-b border-[var(--border)] pb-4 font-mono text-[12px] text-[var(--muted)]">
              By {authorName} {authorRole.trim() ? `· ${authorRole}` : ''}
            </p>
          )}
          <RichContent source={content || '<p>No body content added yet.</p>'} className="mt-6" />
        </div>
      )}
    </>
  );
}
