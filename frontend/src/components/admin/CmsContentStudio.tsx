import {
  Check,
  Code,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FilePlus2,
  Globe,
  Save,
  Sparkles,
} from 'lucide-react';
import { RichContent } from '@/components/shared/RichContent';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import PillNav from '@/components/reactbits/PillNav';
import { STARTER_TEMPLATES, toSlug, type CmsEditorView, type CmsTargetType } from './cmsPresets';
import { StudioHeader } from './cms/StudioHeader';
import { Metadata } from './cms/Metadata';
import { FormattingToolbar } from './cms/FormattingToolbar';
import { ArticlePreview } from './cms/ArticlePreview';
import { ContentLibrary } from './cms/ContentLibrary';
import { useContentStudio, type CmsContentStudioProps } from './cms/useContentStudio';
export function CmsContentStudio(props: CmsContentStudioProps) {
  const model = useContentStudio(props);
  const {
    targetType,
    setTargetType,
    setEditingId,
    livePreviewUrl,
    handleCopyText,
    copiedId,
    isPublished,
    setIsPublished,
    saving,
    handleSave,
    editingId,
    title,
    setTitle,
    slugLocked,
    setSlug,
    setCategory,
    summary,
    setSummary,
    lastSyncedVisualHtmlRef,
    updateContentWithHistory,
    setSyncNonce,
    onNotice,
    editorView,
    setEditorView,
    visualRef,
    syncFromVisual,
    captureVisualSelection,
    htmlTextareaRef,
    content,
    setContent,
    readStats,
  } = model;

  return (
    <div className="space-y-6">
      {/* Top Studio Header & Instructions Toggle */}
      <StudioHeader model={model} />

      {/* Main Writing Workspace Card */}
      <MagicBentoPanel bodyClassName="p-5 sm:p-6 space-y-5" radius={14}>
        {/* Target Switcher + Live URL + Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
            <PillNav
              ariaLabel="Content destination"
              tabs
              size="sm"
              surface="solid"
              layout="joined"
              intro={false}
              activeValue={targetType}
              items={[
                {
                  value: 'article',
                  label: 'Blog Article (/blog)',
                  icon: <FilePlus2 className="h-3.5 w-3.5" />,
                },
                {
                  value: 'page',
                  label: 'Custom Site Page (/p/)',
                  icon: <Globe className="h-3.5 w-3.5" />,
                },
              ]}
              onValueChange={(next) => {
                const nextType = next as CmsTargetType;
                setTargetType(nextType);
                setEditingId(null);
              }}
            />
            {livePreviewUrl && (
              <div className="flex min-w-0 max-w-full items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted)]">
                <span className="truncate max-w-[220px]">{livePreviewUrl}</span>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText('live_url', `${window.location.origin}${livePreviewUrl}`)
                  }
                  title="Copy URL"
                  className="hover:text-[var(--text)]"
                >
                  {copiedId === 'live_url' ? (
                    <Check className="h-3 w-3 text-[var(--status-green-text)]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
                <a
                  href={livePreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open live page"
                  className="text-[var(--accent)] hover:opacity-80"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-[12px] font-medium">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
              />
              Publish live
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="r1-btn-secondary h-10 px-3.5 text-[13px]"
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="r1-btn-primary h-10 px-4 text-[13px]"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving…' : editingId ? 'Update & Publish' : 'Publish Live'}
            </button>
          </div>
        </div>

        {/* Metadata Grid */}
        <Metadata model={model} />

        {/* Starter Templates Strip & View Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Starter layouts:
            </span>
            {STARTER_TEMPLATES.filter((t) => t.target === 'both' || t.target === targetType).map(
              (tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    if (!title.trim()) {
                      setTitle(tpl.title);
                      if (!slugLocked) setSlug(toSlug(tpl.title));
                    }
                    if (tpl.category && targetType === 'article') setCategory(tpl.category);
                    if (!summary.trim() && targetType === 'article') setSummary(tpl.summary);
                    lastSyncedVisualHtmlRef.current = '';
                    updateContentWithHistory(tpl.content);
                    setSyncNonce((n) => n + 1);
                    onNotice({ kind: 'ok', text: `Loaded "${tpl.name}" template.` });
                  }}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11.5px] font-medium hover:border-[var(--accent)]"
                >
                  {tpl.name}
                </button>
              ),
            )}
          </div>

          <PillNav
            ariaLabel="Editor view mode"
            tabs
            size="sm"
            surface="solid"
            layout="joined"
            intro={false}
            activeValue={editorView}
            items={[
              { value: 'visual', label: 'Visual', icon: <Edit3 className="h-3.5 w-3.5" /> },
              { value: 'split', label: 'HTML + Preview', icon: <Code2 className="h-3.5 w-3.5" /> },
              { value: 'html', label: 'HTML Source', icon: <Code className="h-3.5 w-3.5" /> },
              { value: 'preview', label: 'Preview', icon: <Eye className="h-3.5 w-3.5" /> },
            ]}
            onValueChange={(v) => setEditorView(v as CmsEditorView)}
          />
        </div>

        {/* Full Rich HTML Customization Toolbar */}
        <FormattingToolbar model={model} />

        {/* Editor Surfaces: Visual / HTML + Preview Split / HTML Code / Full Preview */}
        {editorView === 'visual' && (
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
            <div
              ref={visualRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Visual HTML content editor"
              data-placeholder="Start typing here, or click H1, H2, px font size, colors, or starter layouts above…"
              onInput={() => syncFromVisual(false)}
              onMouseUp={captureVisualSelection}
              onKeyUp={captureVisualSelection}
              onBlur={() => {
                captureVisualSelection();
                syncFromVisual(true);
              }}
              className="r1-rich-content r1-cms-visual-editor min-h-[380px] w-full"
            />
          </div>
        )}

        {editorView === 'html' && (
          <textarea
            ref={htmlTextareaRef}
            rows={18}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onBlur={(e) => updateContentWithHistory(e.target.value)}
            placeholder="Write semantic HTML (<h1>, <h2>, <p style='font-size: 20px'>, <div>, <table>...) or Markdown…"
            className="min-h-[400px] w-full rounded-[12px] border border-[var(--border)] bg-[var(--code-surface)] p-4 font-mono text-[13px] leading-[1.6] text-[var(--code-text)]"
          />
        )}

        {editorView === 'split' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <p className="mb-1.5 font-mono text-[11px] uppercase text-[var(--muted)]">
                HTML / Markdown Source
              </p>
              <textarea
                ref={htmlTextareaRef}
                rows={18}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onBlur={(e) => updateContentWithHistory(e.target.value)}
                placeholder="Write or paste custom HTML here and watch the live preview update on the right…"
                className="min-h-[420px] w-full rounded-[12px] border border-[var(--border)] bg-[var(--code-surface)] p-4 font-mono text-[13px] leading-[1.6] text-[var(--code-text)]"
              />
            </div>
            <div>
              <p className="mb-1.5 font-mono text-[11px] uppercase text-[var(--muted)]">
                Live Sanitized Preview
              </p>
              <div className="min-h-[420px] rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-5 sm:p-6">
                {title.trim() && (
                  <h1 className="mb-4 border-b border-[var(--border)] pb-3 font-display text-[36px] leading-tight">
                    {title}
                  </h1>
                )}
                {content.trim() ? (
                  <RichContent source={content} className="mt-0" />
                ) : (
                  <p className="text-[14px] text-[var(--muted)]">
                    Live preview will appear here as you write.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <ArticlePreview model={model} />

        {/* Footer Telemetry Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 font-mono text-[11px] text-[var(--muted)]">
          <span>
            {readStats.words} words · {readStats.chars} chars · est. {readStats.readTime}
          </span>
          <span>
            {content.trim()
              ? /<[a-z][\s\S]*>/i.test(content)
                ? 'Rendering as Rich HTML (sanitized)'
                : 'Rendering as Markdown'
              : 'Empty draft'}
          </span>
        </div>
      </MagicBentoPanel>

      {/* Published & Draft Library: Blog Articles & Custom Site Pages */}
      <ContentLibrary model={model} />
    </div>
  );
}
