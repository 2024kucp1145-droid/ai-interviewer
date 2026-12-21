import { BookOpen, Check, Copy, FilePlus2, HelpCircle, Plus } from 'lucide-react';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import { WORKFLOW_STEPS } from '../cmsPresets';
import type { ContentStudioModel } from './useContentStudio';
export function StudioHeader({ model }: { model: ContentStudioModel }) {
  const {
    editingId,
    isPublished,
    targetType,
    resetToNew,
    setEditingId,
    setSlugLocked,
    setTitle,
    onNotice,
    setShowInstructions,
    showInstructions,
    guideCategories,
    setGuideCategory,
    guideCategory,
    filteredGuideItems,
    insertHtmlSnippet,
    handleCopyText,
    copiedId,
  } = model;
  return (
    <>
      <MagicBentoPanel bodyClassName="p-5 sm:p-6" radius={14}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--accent)]">
                Content Writing &amp; HTML Studio
              </span>
              {editingId ? (
                <span
                  className="rounded-full px-2.5 py-0.5 font-mono text-[11px]"
                  style={{
                    backgroundColor: isPublished
                      ? 'var(--status-green-bg)'
                      : 'var(--status-amber-bg)',
                    color: isPublished ? 'var(--status-green-text)' : 'var(--status-amber-text)',
                  }}
                >
                  Editing {targetType === 'article' ? 'Article' : 'Site Page'} ·{' '}
                  {isPublished ? 'Published' : 'Draft'}
                </span>
              ) : (
                <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--muted)]">
                  New {targetType === 'article' ? 'Blog Article' : 'Custom Site Page'}
                </span>
              )}
            </div>
            <p className="mt-1 text-[14px] text-[var(--muted)]">
              Create and edit rich HTML articles (<span className="font-mono">/blog/:slug</span>)
              and custom pages (<span className="font-mono">/p/:slug</span>) with full headings,
              font sizing, colors, layouts, and live preview.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => resetToNew(targetType)}
              className="r1-btn-secondary h-9 px-3 text-[13px]"
            >
              <FilePlus2 className="h-4 w-4" />
              New {targetType === 'article' ? 'Article' : 'Page'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setSlugLocked(false);
                  setTitle((prev) => (prev ? `${prev} (Copy)` : 'Copy'));
                  onNotice({ kind: 'ok', text: 'Duplicated into a new unsaved draft.' });
                }}
                className="r1-btn-secondary h-9 px-3 text-[13px]"
              >
                <Copy className="h-4 w-4" />
                Duplicate
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowInstructions((v) => !v)}
              aria-expanded={showInstructions}
              className="r1-btn-secondary h-9 px-3 text-[13px]"
            >
              <HelpCircle className="h-4 w-4 text-[var(--accent)]" />
              {showInstructions ? 'Hide Instructions & HTML Guide' : 'Instructions & HTML Guide'}
            </button>
          </div>
        </div>

        {/* Collapsible Setup Instructions & Clickable HTML Cheat Sheet */}
        {showInstructions && (
          <div className="mt-5 space-y-5 border-t border-[var(--border)] pt-5">
            <div>
              <h2 className="flex items-center gap-2 font-sans text-[15px] font-semibold text-[var(--text)]">
                <BookOpen className="h-4 w-4 text-[var(--accent)]" />
                Setup Instructions — How to Write &amp; Customize Content
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {WORKFLOW_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3.5"
                  >
                    <p className="text-[13px] font-semibold text-[var(--text)]">{item.step}</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--muted)]">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-sans text-[14px] font-semibold text-[var(--text)]">
                    HTML Customization Reference (Click Insert to add directly at your cursor)
                  </h3>
                  <p className="text-[12px] text-[var(--muted)]">
                    Supported safely: headings (h1–h6), px font-size, colors, highlights, alignment,
                    spacing/padding, grids, tables, images, links/buttons, code &amp; details
                    accordions. Scripts are stripped automatically.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {guideCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGuideCategory(cat)}
                      className="rounded-full border px-2.5 py-1 font-mono text-[11px]"
                      style={{
                        backgroundColor: guideCategory === cat ? 'var(--accent-tint)' : 'var(--bg)',
                        borderColor: guideCategory === cat ? 'var(--accent)' : 'var(--border)',
                        color: guideCategory === cat ? 'var(--accent)' : 'var(--muted)',
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {filteredGuideItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text)]">
                          {item.label}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--accent)]">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--muted)]">{item.description}</p>
                      <pre className="mt-2 overflow-x-auto rounded-[6px] border border-[var(--border)] bg-[var(--code-surface)] p-2 font-mono text-[11px] text-[var(--code-text)]">
                        <code>{item.syntax}</code>
                      </pre>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => insertHtmlSnippet(item.insertHtml)}
                        className="r1-btn-secondary h-7 px-2.5 text-[11px]"
                      >
                        <Plus className="h-3 w-3 text-[var(--accent)]" />
                        Insert
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyText(`guide_${item.id}`, item.insertHtml)}
                        className="r1-btn-secondary h-7 px-2.5 text-[11px]"
                      >
                        {copiedId === `guide_${item.id}` ? (
                          <Check className="h-3 w-3 text-[var(--status-green-text)]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedId === `guide_${item.id}` ? 'Copied' : 'Copy HTML'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </MagicBentoPanel>
    </>
  );
}
