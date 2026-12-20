import { Edit3, ExternalLink, Search, Trash2 } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import PillNav from '@/components/reactbits/PillNav';
import { type CmsTargetType } from '../cmsPresets';
import type { ContentStudioModel } from './useContentStudio';
export function ContentLibrary({ model }: { model: ContentStudioModel }) {
  const {
    libraryTab,
    resources,
    pages,
    setLibraryTab,
    librarySearch,
    setLibrarySearch,
    libraryStatusFilter,
    setLibraryStatusFilter,
    filteredResources,
    loadResourceForEdit,
    togglePublishItem,
    deleteItem,
    filteredPages,
    loadPageForEdit,
  } = model;
  return (
    <>
      <MagicBentoPanel bodyClassName="p-5 sm:p-6" radius={14}>
        <div className="flex flex-col justify-between gap-3 border-b border-[var(--border)] pb-4 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-sans text-[16px] font-semibold">Content Library</h2>
            <PillNav
              ariaLabel="Content library tabs"
              tabs
              size="sm"
              surface="solid"
              layout="joined"
              intro={false}
              activeValue={libraryTab}
              items={[
                { value: 'article', label: `Blog Articles (${resources.length})` },
                { value: 'page', label: `Custom Site Pages (${pages.length})` },
              ]}
              onValueChange={(v) => setLibraryTab(v as CmsTargetType)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="search"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search title or slug…"
                className="h-9 w-52 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] pr-2.5 pl-8 text-[13px]"
              />
            </div>
            <select
              aria-label="Filter by publish status"
              value={libraryStatusFilter}
              onChange={(e) => setLibraryStatusFilter(e.target.value as typeof libraryStatusFilter)}
              className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[13px]"
            >
              <option value="all">All status</option>
              <option value="published">Published only</option>
              <option value="draft">Drafts only</option>
            </select>
          </div>
        </div>

        {libraryTab === 'article' ? (
          <div className="mt-3 divide-y divide-[var(--border)]">
            {filteredResources.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[14px] font-semibold">{r.title}</p>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[10px] uppercase"
                      style={{
                        backgroundColor: r.is_published
                          ? 'var(--status-green-bg)'
                          : 'var(--status-amber-bg)',
                        color: r.is_published
                          ? 'var(--status-green-text)'
                          : 'var(--status-amber-text)',
                      }}
                    >
                      {r.is_published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--muted)]">
                    /blog/{r.slug} · {r.category} {r.read_time ? `· ${r.read_time}` : ''}
                    {typeof r.views_count === 'number' ? ` · ${r.views_count} views` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => loadResourceForEdit(r)}
                    className="r1-btn-secondary h-8 px-2.5 text-[12px]"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void togglePublishItem('article', r.id, !r.is_published)}
                    className="r1-btn-secondary h-8 px-2.5 text-[12px]"
                  >
                    {r.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                  {Boolean(r.is_published) && (
                    <a
                      href={`/blog/${encodeURIComponent(r.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="r1-btn-secondary h-8 px-2.5 text-[12px] no-underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteItem('article', r.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] text-[var(--status-red-text)] hover:border-[var(--status-red-text)]"
                    aria-label={`Delete article ${r.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {filteredResources.length === 0 && (
              <p className="py-6 text-center text-[13px] text-[var(--muted)]">
                No blog articles match this filter. Click &ldquo;New Article&rdquo; above to write
                one.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[var(--border)]">
            {filteredPages.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[14px] font-semibold">{p.title}</p>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[10px] uppercase"
                      style={{
                        backgroundColor: p.is_published
                          ? 'var(--status-green-bg)'
                          : 'var(--status-amber-bg)',
                        color: p.is_published
                          ? 'var(--status-green-text)'
                          : 'var(--status-amber-text)',
                      }}
                    >
                      {p.is_published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--muted)]">
                    /p/{p.slug} · Placement: {p.placement}
                    {p.link_url ? ` · Link: ${p.link_url}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => loadPageForEdit(p)}
                    className="r1-btn-secondary h-8 px-2.5 text-[12px]"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void togglePublishItem('page', p.id, !p.is_published)}
                    className="r1-btn-secondary h-8 px-2.5 text-[12px]"
                  >
                    {p.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                  {Boolean(p.is_published) && (
                    <a
                      href={`/p/${encodeURIComponent(p.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="r1-btn-secondary h-8 px-2.5 text-[12px] no-underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteItem('page', p.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] text-[var(--status-red-text)] hover:border-[var(--status-red-text)]"
                    aria-label={`Delete page ${p.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {filteredPages.length === 0 && (
              <p className="py-6 text-center text-[13px] text-[var(--muted)]">
                No custom site pages yet. Switch target to &ldquo;Custom Site Page (/p/)&rdquo;
                above to build one.
              </p>
            )}
          </div>
        )}
      </MagicBentoPanel>
    </>
  );
}
