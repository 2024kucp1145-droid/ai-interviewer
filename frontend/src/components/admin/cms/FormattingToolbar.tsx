import { getNumericFontSize } from './fontSize';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table as TableIcon,
  Type,
  Underline,
  Undo2,
} from 'lucide-react';
import {
  COLOR_SWATCHES,
  FONT_FAMILY_PRESETS,
  FONT_SIZE_PRESETS,
  HIGHLIGHT_SWATCHES,
  LINE_HEIGHT_PRESETS,
} from '../cmsPresets';
import type { ContentStudioModel } from './useContentStudio';
export function FormattingToolbar({ model }: { model: ContentStudioModel }) {
  const {
    editorView,
    handleUndo,
    undoStack,
    handleRedo,
    redoStack,
    applyHeadingOrBlock,
    selectedFontSize,
    applyFontSizePx,
    setSelectedFontSize,
    applyInlineStyleSpan,
    applyLineHeight,
    applyVisualCommand,
    applyInlineTag,
    textColor,
    setTextColor,
    highlightColor,
    setHighlightColor,
    applyTextAlign,
    setActivePopover,
    insertHtmlSnippet,
    activePopover,
    linkBuilder,
    setLinkBuilder,
    handleInsertLinkBuilder,
    imgBuilder,
    setImgBuilder,
    handleInsertImageBuilder,
    tableBuilder,
    setTableBuilder,
    handleInsertTableBuilder,
  } = model;
  return (
    <>
      {editorView !== 'preview' && (
        <div className="@container space-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
          {/* Toolbar Row 1: Headings, Font Size, Font Family, Line Height, Inline Formats, Undo/Redo */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!undoStack.length}
                title="Undo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!redoStack.length}
                title="Redo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] disabled:opacity-40"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Headings */}
            <div className="flex flex-wrap items-center gap-1 border-[var(--border)] @min-[17rem]:border-r @min-[17rem]:pr-2 @max-[17rem]:[&>button]:px-1">
              <button
                type="button"
                onClick={() => applyHeadingOrBlock('h1')}
                title="Heading 1 (H1)"
                className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] font-semibold hover:border-[var(--accent)]"
              >
                <Heading1 className="h-3.5 w-3.5 text-[var(--accent)]" />
                H1
              </button>
              <button
                type="button"
                onClick={() => applyHeadingOrBlock('h2')}
                title="Heading 2 (H2)"
                className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] font-semibold hover:border-[var(--accent)]"
              >
                <Heading2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                H2
              </button>
              <button
                type="button"
                onClick={() => applyHeadingOrBlock('h3')}
                title="Heading 3 (H3)"
                className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] font-semibold hover:border-[var(--accent)]"
              >
                <Heading3 className="h-3.5 w-3.5" />
                H3
              </button>
              <button
                type="button"
                onClick={() => applyHeadingOrBlock('h4')}
                title="Heading 4 (H4)"
                className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] font-semibold hover:border-[var(--accent)]"
              >
                H4
              </button>
              <button
                type="button"
                onClick={() => applyHeadingOrBlock('p')}
                title="Normal Paragraph"
                className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] hover:border-[var(--accent)]"
              >
                <Type className="h-3.5 w-3.5" />P
              </button>
            </div>

            {/* Font Size Presets + Custom px Stepper */}
            <div className="grid w-full grid-cols-4 items-center gap-1 border-[var(--border)] @min-[22rem]:flex @min-[22rem]:w-auto @min-[22rem]:border-r @min-[22rem]:pr-2 [&>button]:justify-center">
              <select
                aria-label="Font size preset"
                value={`${selectedFontSize}px`}
                onChange={(e) => applyFontSizePx(e.target.value)}
                className="col-span-full h-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px]"
              >
                {FONT_SIZE_PRESETS.map((fs) => (
                  <option key={fs.value} value={fs.value}>
                    {fs.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                title="Decrease font size by 2px"
                onClick={() =>
                  applyFontSizePx(String(Math.max(10, getNumericFontSize(selectedFontSize) - 2)))
                }
                className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[11px] hover:border-[var(--accent)]"
              >
                A-
              </button>
              <input
                type="number"
                aria-label="Custom font size in px"
                min={8}
                max={120}
                value={selectedFontSize}
                onChange={(e) => setSelectedFontSize(e.target.value)}
                className="h-8 w-full min-w-0 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-1.5 text-center font-mono text-[12px] @min-[22rem]:w-14"
              />
              <button
                type="button"
                title="Apply exact px font size"
                onClick={() => applyFontSizePx(selectedFontSize)}
                className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[11px] text-[var(--accent)] hover:border-[var(--accent)]"
              >
                px
              </button>
              <button
                type="button"
                title="Increase font size by 2px"
                onClick={() =>
                  applyFontSizePx(String(Math.min(120, getNumericFontSize(selectedFontSize) + 2)))
                }
                className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[11px] hover:border-[var(--accent)]"
              >
                A+
              </button>
            </div>

            {/* Font Family & Line Height */}
            <div className="grid w-full items-center gap-1 border-[var(--border)] @min-[22rem]:flex @min-[22rem]:w-auto @min-[22rem]:border-r @min-[22rem]:pr-2">
              <select
                aria-label="Font family"
                defaultValue=""
                onChange={(e) =>
                  applyInlineStyleSpan(
                    'fontFamily',
                    'font-family',
                    e.target.value,
                    'Styled font text',
                  )
                }
                className="h-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px]"
              >
                {FONT_FAMILY_PRESETS.map((ff) => (
                  <option key={ff.label} value={ff.value}>
                    {ff.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Line height"
                defaultValue="1.7"
                onChange={(e) => applyLineHeight(e.target.value)}
                className="h-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px]"
              >
                {LINE_HEIGHT_PRESETS.map((lh) => (
                  <option key={lh.value} value={lh.value}>
                    LH {lh.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Inline Text Styles */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => applyVisualCommand('bold')}
                title="Bold"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyVisualCommand('italic')}
                title="Italic"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyVisualCommand('underline')}
                title="Underline"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Underline className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyVisualCommand('strikeThrough')}
                title="Strikethrough"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Strikethrough className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyInlineTag('code', 'codeSnippet')}
                title="Inline Code"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Code className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyVisualCommand('removeFormat')}
                title="Clear formatting"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <RemoveFormatting className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Toolbar Row 2: Text Color, Highlight, Alignment, Lists, Quote, Code Block, Link, Image, Table, Components */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2">
            {/* Text Color & Swatches */}
            <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
              <Palette className="h-3.5 w-3.5 text-[var(--muted)]" />
              <input
                type="color"
                aria-label="Pick text color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="h-7 w-7 cursor-pointer rounded border border-[var(--border)] bg-transparent p-0"
              />
              <button
                type="button"
                onClick={() => applyInlineStyleSpan('color', 'color', textColor, 'Colored text')}
                className="h-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] font-medium hover:border-[var(--accent)]"
              >
                Text Color
              </button>
              {COLOR_SWATCHES.slice(0, 5).map((sw) => (
                <button
                  key={sw.value}
                  type="button"
                  title={`Apply ${sw.label}`}
                  onClick={() => {
                    setTextColor(sw.value);
                    applyInlineStyleSpan('color', 'color', sw.value, 'Colored text');
                  }}
                  className="h-5 w-5 rounded-full border border-[var(--border-strong)]"
                  style={{ backgroundColor: sw.value }}
                />
              ))}
            </div>

            {/* Highlight Swatches */}
            <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
              <Highlighter className="h-3.5 w-3.5 text-[var(--muted)]" />
              <button
                type="button"
                onClick={() =>
                  applyInlineStyleSpan(
                    'backgroundColor',
                    'background-color',
                    highlightColor,
                    'Highlighted text',
                  )
                }
                className="h-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] font-medium hover:border-[var(--accent)]"
              >
                Highlight
              </button>
              {HIGHLIGHT_SWATCHES.slice(0, 4).map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  title={`Highlight: ${sw.label}`}
                  onClick={() => {
                    setHighlightColor(sw.value);
                    applyInlineStyleSpan(
                      'backgroundColor',
                      'background-color',
                      sw.value,
                      'Highlighted text',
                    );
                  }}
                  className="h-5 w-5 rounded-[4px] border border-[var(--border-strong)]"
                  style={{ backgroundColor: sw.value }}
                />
              ))}
            </div>

            {/* Alignment */}
            <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
              <button
                type="button"
                onClick={() => applyTextAlign('left')}
                title="Align Left"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <AlignLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyTextAlign('center')}
                title="Align Center"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <AlignCenter className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyTextAlign('right')}
                title="Align Right"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <AlignRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyTextAlign('justify')}
                title="Justify"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <AlignJustify className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Lists, Quote, Divider, Code Block */}
            <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
              <button
                type="button"
                onClick={() => applyVisualCommand('insertUnorderedList')}
                title="Bullet List"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyVisualCommand('insertOrderedList')}
                title="Numbered List"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <ListOrdered className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyHeadingOrBlock('blockquote')}
                title="Blockquote"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Quote className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyHeadingOrBlock('pre')}
                title="Code Block"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Code2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyVisualCommand('insertHorizontalRule')}
                title="Divider Line (<hr>)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Interactive Popover Builders & Structured Blocks */}
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setActivePopover((p) => (p === 'link' ? 'none' : 'link'))}
                className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] hover:border-[var(--accent)]"
              >
                <Link2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                Link / Button
              </button>
              <button
                type="button"
                onClick={() => setActivePopover((p) => (p === 'image' ? 'none' : 'image'))}
                className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] hover:border-[var(--accent)]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[var(--accent)]" />
                Image
              </button>
              <button
                type="button"
                onClick={() => setActivePopover((p) => (p === 'table' ? 'none' : 'table'))}
                className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] hover:border-[var(--accent)]"
              >
                <TableIcon className="h-3.5 w-3.5 text-[var(--accent)]" />
                Table
              </button>
              <button
                type="button"
                onClick={() =>
                  insertHtmlSnippet(
                    '<div style="padding: 16px 20px; border-left: 4px solid var(--accent); background-color: rgba(31, 135, 95, 0.12); border-radius: 8px; margin: 16px 0;"><strong>Highlight Callout:</strong> Write important guidance or summary here.</div>\n',
                  )
                }
                className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] hover:border-[var(--accent)]"
              >
                + Callout
              </button>
              <button
                type="button"
                onClick={() =>
                  insertHtmlSnippet(
                    '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin: 16px 0;">\n  <div style="padding: 16px; border: 1px solid rgba(86, 116, 102, 0.35); border-radius: 12px;"><h3 style="margin-top: 0;">Card One</h3><p style="margin-bottom: 0;">Customize content and style.</p></div>\n  <div style="padding: 16px; border: 1px solid rgba(86, 116, 102, 0.35); border-radius: 12px;"><h3 style="margin-top: 0;">Card Two</h3><p style="margin-bottom: 0;">Customize content and style.</p></div>\n</div>\n',
                  )
                }
                className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] hover:border-[var(--accent)]"
              >
                + 2-Col Grid
              </button>
              <button
                type="button"
                onClick={() =>
                  insertHtmlSnippet(
                    '<details style="margin: 12px 0;">\n  <summary>Frequently Asked Question?</summary>\n  <p style="margin-top: 8px; margin-bottom: 0;">Write the full answer here.</p>\n</details>\n',
                  )
                }
                className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] hover:border-[var(--accent)]"
              >
                + FAQ Item
              </button>
            </div>
          </div>

          {/* Inline Builder Drawers */}
          {activePopover === 'link' && (
            <div className="flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-2.5">
              <div className="min-w-[160px] flex-1">
                <label className="mb-1 block text-[11px] text-[var(--muted)]">Link Label</label>
                <input
                  type="text"
                  value={linkBuilder.text}
                  onChange={(e) => setLinkBuilder((p) => ({ ...p, text: e.target.value }))}
                  className="h-9 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[13px]"
                />
              </div>
              <div className="min-w-[200px] flex-1">
                <label className="mb-1 block text-[11px] text-[var(--muted)]">
                  URL (https://, /path, or #section)
                </label>
                <input
                  type="text"
                  value={linkBuilder.url}
                  onChange={(e) => setLinkBuilder((p) => ({ ...p, url: e.target.value }))}
                  className="h-9 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-[12px]"
                />
              </div>
              <label className="inline-flex h-9 items-center gap-1.5 px-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={linkBuilder.newTab}
                  onChange={(e) => setLinkBuilder((p) => ({ ...p, newTab: e.target.checked }))}
                />
                New tab
              </label>
              <label className="inline-flex h-9 items-center gap-1.5 px-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={linkBuilder.buttonStyle}
                  onChange={(e) => setLinkBuilder((p) => ({ ...p, buttonStyle: e.target.checked }))}
                />
                Pill CTA button
              </label>
              <button
                type="button"
                onClick={handleInsertLinkBuilder}
                className="r1-btn-primary h-9 px-3 text-[12px]"
              >
                Insert Link
              </button>
              <button
                type="button"
                onClick={() => setActivePopover('none')}
                className="r1-btn-secondary h-9 px-3 text-[12px]"
              >
                Cancel
              </button>
            </div>
          )}

          {activePopover === 'image' && (
            <div className="flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-2.5">
              <div className="min-w-[220px] flex-1">
                <label className="mb-1 block text-[11px] text-[var(--muted)]">
                  Image URL (https:// or /assets/...)
                </label>
                <input
                  type="text"
                  value={imgBuilder.url}
                  onChange={(e) => setImgBuilder((p) => ({ ...p, url: e.target.value }))}
                  placeholder="https://images.unsplash.com/..."
                  className="h-9 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-[12px]"
                />
              </div>
              <div className="min-w-[140px]">
                <label className="mb-1 block text-[11px] text-[var(--muted)]">Alt Text</label>
                <input
                  type="text"
                  value={imgBuilder.alt}
                  onChange={(e) => setImgBuilder((p) => ({ ...p, alt: e.target.value }))}
                  placeholder="Describe image"
                  className="h-9 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[13px]"
                />
              </div>
              <div className="min-w-[140px]">
                <label className="mb-1 block text-[11px] text-[var(--muted)]">
                  Caption (optional)
                </label>
                <input
                  type="text"
                  value={imgBuilder.caption}
                  onChange={(e) => setImgBuilder((p) => ({ ...p, caption: e.target.value }))}
                  placeholder="Caption below image"
                  className="h-9 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--muted)]">Width</label>
                <select
                  value={imgBuilder.width}
                  onChange={(e) => setImgBuilder((p) => ({ ...p, width: e.target.value }))}
                  className="h-9 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px]"
                >
                  <option value="100%">Full (100%)</option>
                  <option value="75%">Large (75%)</option>
                  <option value="50%">Half (50%)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleInsertImageBuilder}
                className="r1-btn-primary h-9 px-3 text-[12px]"
              >
                Insert Image
              </button>
              <button
                type="button"
                onClick={() => setActivePopover('none')}
                className="r1-btn-secondary h-9 px-3 text-[12px]"
              >
                Cancel
              </button>
            </div>
          )}

          {activePopover === 'table' && (
            <div className="flex flex-wrap items-end gap-3 border-t border-[var(--border)] pt-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--muted)]">Columns (1–6)</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={tableBuilder.cols}
                  onChange={(e) =>
                    setTableBuilder((p) => ({ ...p, cols: parseInt(e.target.value, 10) || 2 }))
                  }
                  className="h-9 w-20 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-center font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--muted)]">
                  Body Rows (1–8)
                </label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={tableBuilder.rows}
                  onChange={(e) =>
                    setTableBuilder((p) => ({ ...p, rows: parseInt(e.target.value, 10) || 2 }))
                  }
                  className="h-9 w-20 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-center font-mono text-[13px]"
                />
              </div>
              <button
                type="button"
                onClick={handleInsertTableBuilder}
                className="r1-btn-primary h-9 px-3 text-[12px]"
              >
                Insert Table
              </button>
              <button
                type="button"
                onClick={() => setActivePopover('none')}
                className="r1-btn-secondary h-9 px-3 text-[12px]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
