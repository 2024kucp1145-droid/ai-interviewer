import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  Check,
  Code,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FilePlus2,
  Globe,
  Heading1,
  Heading2,
  Heading3,
  HelpCircle,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Plus,
  Quote,
  Redo2,
  RemoveFormatting,
  Save,
  Search,
  Sparkles,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Type,
  Underline,
  Undo2,
} from 'lucide-react';
import { RichContent } from '@/components/RichContent';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';
import PillNav from '@/components/reactbits/PillNav';
import { ApiError, apiFetch } from '@/lib/api';
import { isSafeUrl, sanitizeRichHtml } from '@/lib/sanitizeHtml';
import {
  COLOR_SWATCHES,
  estimateReadStats,
  FONT_FAMILY_PRESETS,
  FONT_SIZE_PRESETS,
  HIGHLIGHT_SWATCHES,
  HTML_CUSTOMIZATION_GUIDE,
  LINE_HEIGHT_PRESETS,
  STARTER_TEMPLATES,
  toSlug,
  WORKFLOW_STEPS,
  type CmsEditorView,
  type CmsPageRow,
  type CmsResourceRow,
  type CmsTargetType,
} from './cmsPresets';

interface CmsContentStudioProps {
  adminToken: string;
  resources: CmsResourceRow[];
  pages: CmsPageRow[];
  onRefresh: () => void;
  onNotice: (notice: { kind: 'ok' | 'err'; text: string }) => void;
}

function getNumericFontSize(sizeStr: string): number {
  const parsed = parseInt(sizeStr, 10);
  return Number.isFinite(parsed) && parsed >= 8 && parsed <= 120 ? parsed : 18;
}

function findBlockAncestor(node: Node | null, root: HTMLElement): HTMLElement | null {
  let curr: Node | null = node;
  while (curr && curr !== root) {
    if (curr instanceof HTMLElement) {
      const tag = curr.tagName;
      if (['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DIV', 'BLOCKQUOTE', 'LI', 'PRE', 'TD', 'TH'].includes(tag)) {
        return curr;
      }
    }
    curr = curr.parentNode;
  }
  return null;
}

export function CmsContentStudio({
  adminToken,
  resources,
  pages,
  onRefresh,
  onNotice,
}: CmsContentStudioProps) {
  // Active document target & ID
  const [targetType, setTargetType] = useState<CmsTargetType>('article');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Shared title / slug / publish fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugLocked, setSlugLocked] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [sortOrder, setSortOrder] = useState('0');
  const [content, setContent] = useState('');

  // Blog article fields
  const [category, setCategory] = useState('Guides');
  const [summary, setSummary] = useState('');
  const [authorName, setAuthorName] = useState('FlexHire Team');
  const [authorRole, setAuthorRole] = useState('Technical Recruitment');
  const [readTime, setReadTime] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [tags, setTags] = useState('');

  // Custom site page fields
  const [placement, setPlacement] = useState<'header' | 'footer' | 'both' | 'hidden'>('header');
  const [linkUrl, setLinkUrl] = useState('');

  // Studio UI controls
  const [editorView, setEditorView] = useState<CmsEditorView>('visual');
  const [showInstructions, setShowInstructions] = useState(true);
  const [guideCategory, setGuideCategory] = useState<string>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Inline builder drawers (Link / Image / Table / Color)
  const [activePopover, setActivePopover] = useState<'none' | 'link' | 'image' | 'table'>('none');
  const [linkBuilder, setLinkBuilder] = useState({ text: 'Learn more', url: '/signup', newTab: false, buttonStyle: false });
  const [imgBuilder, setImgBuilder] = useState({ url: '', alt: '', caption: '', width: '100%' });
  const [tableBuilder, setTableBuilder] = useState({ cols: 3, rows: 3 });

  // Typography & colors state
  const [selectedFontSize, setSelectedFontSize] = useState('18');
  const [textColor, setTextColor] = useState('#818cf8');
  const [highlightColor, setHighlightColor] = useState('rgba(250, 204, 21, 0.28)');

  // History for undo / redo inside studio
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Library filtering
  const [libraryTab, setLibraryTab] = useState<CmsTargetType>('article');
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryStatusFilter, setLibraryStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  // Editor DOM refs
  const visualRef = useRef<HTMLDivElement | null>(null);
  const htmlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastSyncedVisualHtmlRef = useRef<string>('');
  const lastSyncedNonceRef = useRef<number>(-1);
  const [syncNonce, setSyncNonce] = useState(0);

  const resolvedSlug = slugLocked ? toSlug(slug) : toSlug(title);
  const readStats = useMemo(() => estimateReadStats(content), [content]);
  const livePreviewUrl = useMemo(() => {
    if (!resolvedSlug) return '';
    return targetType === 'article' ? `/blog/${resolvedSlug}` : `/p/${resolvedSlug}`;
  }, [resolvedSlug, targetType]);

  const updateContentWithHistory = useCallback((nextHtml: string) => {
    setContent((prev) => {
      if (prev === nextHtml) return prev;
      setUndoStack((u) => [...u.slice(-24), prev]);
      setRedoStack([]);
      return nextHtml;
    });
  }, []);

  // Keep Visual contentEditable synchronized only when entering visual view or loading/inserting externally
  useEffect(() => {
    if (editorView !== 'visual' || !visualRef.current) return;
    if (syncNonce !== lastSyncedNonceRef.current || content !== lastSyncedVisualHtmlRef.current) {
      const safe = sanitizeRichHtml(content);
      visualRef.current.innerHTML = safe || '<p><br></p>';
      lastSyncedVisualHtmlRef.current = visualRef.current.innerHTML;
      lastSyncedNonceRef.current = syncNonce;
    }
  }, [editorView, content, syncNonce]);

  const captureVisualSelection = useCallback(() => {
    const root = visualRef.current;
    if (!root) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (root.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreVisualSelection = useCallback((): Range | null => {
    const root = visualRef.current;
    if (!root) return null;
    root.focus();
    const sel = window.getSelection();
    if (!sel) return null;
    if (savedRangeRef.current && root.contains(savedRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return savedRangeRef.current;
    }
    const range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    savedRangeRef.current = range.cloneRange();
    return range;
  }, []);

  const syncFromVisual = useCallback(
    (recordHistory = true) => {
      const root = visualRef.current;
      if (!root) return;
      const html = root.innerHTML;
      lastSyncedVisualHtmlRef.current = html;
      if (recordHistory) {
        updateContentWithHistory(html);
      } else {
        setContent(html);
      }
    },
    [updateContentWithHistory],
  );

  // Wrap or replace selection inside HTML textarea
  const applyTextareaWrap = useCallback(
    (before: string, after: string, fallbackInner: string) => {
      const ta = htmlTextareaRef.current;
      if (!ta) {
        updateContentWithHistory((content ? `${content}\n` : '') + before + fallbackInner + after);
        return;
      }
      const start = ta.selectionStart ?? content.length;
      const end = ta.selectionEnd ?? content.length;
      const selected = content.slice(start, end);
      const inner = selected || fallbackInner;
      const next = content.slice(0, start) + before + inner + after + content.slice(end);
      updateContentWithHistory(next);
      requestAnimationFrame(() => {
        ta.focus();
        const innerStart = start + before.length;
        ta.setSelectionRange(innerStart, innerStart + inner.length);
      });
    },
    [content, updateContentWithHistory],
  );

  const insertHtmlSnippet = useCallback(
    (snippet: string) => {
      if (editorView === 'visual' && visualRef.current) {
        const range = restoreVisualSelection();
        if (!range) return;
        const safe = sanitizeRichHtml(snippet);
        const frag = range.createContextualFragment(safe);
        const lastChild = frag.lastChild;
        range.deleteContents();
        range.insertNode(frag);
        if (lastChild) {
          range.setStartAfter(lastChild);
          range.collapse(true);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
          savedRangeRef.current = range.cloneRange();
        }
        syncFromVisual(true);
        return;
      }
      applyTextareaWrap('', '', snippet);
      if (editorView === 'preview') {
        setEditorView('split');
      }
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const applyHeadingOrBlock = useCallback(
    (tag: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'blockquote' | 'pre') => {
      if (editorView === 'visual' && visualRef.current) {
        restoreVisualSelection();
        document.execCommand('formatBlock', false, tag === 'pre' ? 'pre' : `<${tag}>`);
        syncFromVisual(true);
        return;
      }
      const labels: Record<typeof tag, string> = {
        h1: 'Main Heading',
        h2: 'Section Heading',
        h3: 'Subsection Title',
        h4: 'Detail Heading',
        p: 'Write your paragraph here.',
        blockquote: 'Add a highlighted customer or candidate quote.',
        pre: '<code>// code snippet</code>',
      };
      if (tag === 'pre') {
        applyTextareaWrap('<pre>', '</pre>\n', labels.pre);
      } else {
        applyTextareaWrap(`<${tag}>`, `</${tag}>\n`, labels[tag]);
      }
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const applyInlineStyleSpan = useCallback(
    (cssProp: 'fontSize' | 'color' | 'backgroundColor' | 'fontFamily', cssName: string, value: string, fallbackText: string) => {
      if (editorView === 'visual' && visualRef.current) {
        const range = restoreVisualSelection();
        if (!range) return;

        // If the parent is already a span wrapping just the selection, update it directly
        const parentEl =
          range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
            ? (range.commonAncestorContainer as HTMLElement)
            : range.commonAncestorContainer.parentElement;

        if (
          parentEl &&
          parentEl.tagName === 'SPAN' &&
          visualRef.current.contains(parentEl) &&
          parentEl.textContent === range.toString() &&
          range.toString().length > 0
        ) {
          if (value) {
            parentEl.style[cssProp] = value;
          } else {
            parentEl.style.removeProperty(cssName);
          }
          syncFromVisual(true);
          return;
        }

        const span = document.createElement('span');
        if (value) {
          span.style[cssProp] = value;
        }

        if (!range.collapsed) {
          const frag = range.extractContents();
          span.appendChild(frag);
          range.insertNode(span);
        } else {
          span.textContent = fallbackText;
          range.insertNode(span);
        }

        const nextRange = document.createRange();
        nextRange.selectNodeContents(span);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
        savedRangeRef.current = nextRange.cloneRange();
        syncFromVisual(true);
        return;
      }

      if (!value) return;
      applyTextareaWrap(`<span style="${cssName}: ${value};">`, '</span>', fallbackText);
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const applyInlineTag = useCallback(
    (tag: 'code' | 'mark', fallbackText: string) => {
      if (editorView === 'visual' && visualRef.current) {
        const range = restoreVisualSelection();
        if (!range) return;
        const el = document.createElement(tag);
        if (!range.collapsed) {
          el.appendChild(range.extractContents());
          range.insertNode(el);
        } else {
          el.textContent = fallbackText;
          range.insertNode(el);
        }
        const nextRange = document.createRange();
        nextRange.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
        savedRangeRef.current = nextRange.cloneRange();
        syncFromVisual(true);
        return;
      }
      applyTextareaWrap(`<${tag}>`, `</${tag}>`, fallbackText);
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const applyFontSizePx = useCallback(
    (pxInput: string) => {
      const num = getNumericFontSize(pxInput);
      const val = `${num}px`;
      setSelectedFontSize(String(num));
      applyInlineStyleSpan('fontSize', 'font-size', val, 'Sized text');
    },
    [applyInlineStyleSpan],
  );

  const applyLineHeight = useCallback(
    (lh: string) => {
      if (editorView === 'visual' && visualRef.current) {
        const range = restoreVisualSelection();
        const block = findBlockAncestor(range?.commonAncestorContainer ?? null, visualRef.current);
        if (block) {
          block.style.lineHeight = lh;
          syncFromVisual(true);
          return;
        }
      }
      applyTextareaWrap(`<p style="line-height: ${lh};">`, '</p>\n', 'Paragraph with custom line height.');
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const applyTextAlign = useCallback(
    (align: 'left' | 'center' | 'right' | 'justify') => {
      if (editorView === 'visual' && visualRef.current) {
        const range = restoreVisualSelection();
        const block = findBlockAncestor(range?.commonAncestorContainer ?? null, visualRef.current);
        if (block) {
          block.style.textAlign = align;
          syncFromVisual(true);
          return;
        }
        const cmdMap = {
          left: 'justifyLeft',
          center: 'justifyCenter',
          right: 'justifyRight',
          justify: 'justifyFull',
        } as const;
        document.execCommand(cmdMap[align], false);
        syncFromVisual(true);
        return;
      }
      applyTextareaWrap(`<div style="text-align: ${align};">\n  `, '\n</div>\n', '<p>Aligned text block</p>');
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const applyVisualCommand = useCallback(
    (cmd: 'bold' | 'italic' | 'underline' | 'strikeThrough' | 'insertUnorderedList' | 'insertOrderedList' | 'removeFormat' | 'insertHorizontalRule') => {
      if (editorView === 'visual' && visualRef.current) {
        restoreVisualSelection();
        document.execCommand(cmd, false);
        syncFromVisual(true);
        return;
      }
      const wrapMap: Record<typeof cmd, [string, string, string]> = {
        bold: ['<strong>', '</strong>', 'bold text'],
        italic: ['<em>', '</em>', 'italic text'],
        underline: ['<u>', '</u>', 'underlined text'],
        strikeThrough: ['<s>', '</s>', 'strikethrough text'],
        insertUnorderedList: ['<ul>\n  <li>', '</li>\n  <li>Second item</li>\n</ul>\n', 'First list item'],
        insertOrderedList: ['<ol>\n  <li>', '</li>\n  <li>Second step</li>\n</ol>\n', 'First step'],
        removeFormat: ['', '', ''],
        insertHorizontalRule: ['', '', '<hr />\n'],
      };
      const [before, after, fb] = wrapMap[cmd];
      if (!before && !after && !fb) return;
      applyTextareaWrap(before, after, fb);
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r.slice(-24), content]);
    lastSyncedVisualHtmlRef.current = '';
    setContent(prev);
    setSyncNonce((n) => n + 1);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u.slice(-24), content]);
    lastSyncedVisualHtmlRef.current = '';
    setContent(next);
    setSyncNonce((n) => n + 1);
  };

  const resetToNew = (nextType: CmsTargetType = targetType) => {
    setTargetType(nextType);
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugLocked(false);
    setIsPublished(true);
    setSortOrder('0');
    setContent('');
    setCategory('Guides');
    setSummary('');
    setAuthorName('FlexHire Team');
    setAuthorRole('Technical Recruitment');
    setReadTime('');
    setCoverImage('');
    setTags('');
    setPlacement('header');
    setLinkUrl('');
    setUndoStack([]);
    setRedoStack([]);
    lastSyncedVisualHtmlRef.current = '';
    setSyncNonce((n) => n + 1);
  };

  const loadResourceForEdit = (row: CmsResourceRow) => {
    setTargetType('article');
    setEditingId(row.id);
    setTitle(row.title || '');
    setSlug(row.slug || '');
    setSlugLocked(true);
    setCategory(row.category || 'Guides');
    setSummary(row.summary || '');
    setContent(row.content || '');
    setAuthorName(row.author_name || 'RoundOne Team');
    setAuthorRole(row.author_role || 'Technical Recruitment');
    setReadTime(row.read_time || '');
    setCoverImage(row.cover_image || '');
    setTags(row.tags || '');
    setSortOrder(String(row.sort_order ?? 0));
    setIsPublished(Number(row.is_published) !== 0);
    setUndoStack([]);
    setRedoStack([]);
    lastSyncedVisualHtmlRef.current = '';
    setSyncNonce((n) => n + 1);
    onNotice({ kind: 'ok', text: `Loaded article "${row.title}" into editor.` });
  };

  const loadPageForEdit = (row: CmsPageRow) => {
    setTargetType('page');
    setEditingId(row.id);
    setTitle(row.title || '');
    setSlug(row.slug || '');
    setSlugLocked(true);
    setContent(row.content || '');
    setLinkUrl(row.link_url || '');
    const p = row.placement;
    setPlacement(p === 'header' || p === 'footer' || p === 'both' || p === 'hidden' ? p : 'header');
    setSortOrder(String(row.sort_order ?? 0));
    setIsPublished(Number(row.is_published) !== 0);
    setUndoStack([]);
    setRedoStack([]);
    lastSyncedVisualHtmlRef.current = '';
    setSyncNonce((n) => n + 1);
    onNotice({ kind: 'ok', text: `Loaded page "${row.title}" into editor.` });
  };

  const handleSave = async (publishOverride?: boolean) => {
    if (!title.trim()) {
      onNotice({ kind: 'err', text: 'Title is required before saving.' });
      return;
    }
    if (!resolvedSlug) {
      onNotice({ kind: 'err', text: 'Please provide a valid URL slug (letters, numbers, hyphens).' });
      return;
    }
    const effectivePublish = publishOverride ?? isPublished;

    if (targetType === 'article' && coverImage.trim() && !isSafeUrl(coverImage.trim(), false, false)) {
      onNotice({ kind: 'err', text: 'Cover image URL must start with https://, http://, or /.' });
      return;
    }
    if (targetType === 'page' && linkUrl.trim() && !isSafeUrl(linkUrl.trim(), true, false)) {
      onNotice({ kind: 'err', text: 'External/action URL must start with /, http://, https://, or mailto:.' });
      return;
    }

    setSaving(true);
    try {
      if (targetType === 'article') {
        const payload = {
          title: title.trim(),
          slug: resolvedSlug,
          category: category.trim() || 'Guides',
          summary: summary.trim(),
          content,
          authorName: authorName.trim() || 'FlexHire Team',
          authorRole: authorRole.trim() || 'Technical Recruitment',
          readTime: readTime.trim() || readStats.readTime,
          coverImage: coverImage.trim(),
          tags: tags.trim(),
          sortOrder: parseInt(sortOrder, 10) || 0,
          isPublished: effectivePublish,
        };
        const res = editingId
          ? await apiFetch<{ resource?: CmsResourceRow }>(`/api/admin/resources/${encodeURIComponent(editingId)}`, {
              method: 'PUT',
              tokenOverride: adminToken,
              body: JSON.stringify(payload),
            })
          : await apiFetch<{ resource?: CmsResourceRow }>('/api/admin/resources', {
              method: 'POST',
              tokenOverride: adminToken,
              body: JSON.stringify(payload),
            });
        if (res.resource) {
          setEditingId(res.resource.id);
          setSlug(res.resource.slug);
          setSlugLocked(true);
          setIsPublished(Number(res.resource.is_published) !== 0);
        }
        onNotice({
          kind: 'ok',
          text: effectivePublish
            ? `Published blog article at /blog/${res.resource?.slug || resolvedSlug}.`
            : `Saved draft article (${res.resource?.slug || resolvedSlug}).`,
        });
      } else {
        const payload = {
          title: title.trim(),
          slug: resolvedSlug,
          content,
          linkUrl: linkUrl.trim(),
          placement,
          sortOrder: parseInt(sortOrder, 10) || 0,
          isPublished: effectivePublish,
        };
        const res = editingId
          ? await apiFetch<{ page?: CmsPageRow }>(`/api/admin/pages/${encodeURIComponent(editingId)}`, {
              method: 'PUT',
              tokenOverride: adminToken,
              body: JSON.stringify(payload),
            })
          : await apiFetch<{ page?: CmsPageRow }>('/api/admin/pages', {
              method: 'POST',
              tokenOverride: adminToken,
              body: JSON.stringify(payload),
            });
        if (res.page) {
          setEditingId(res.page.id);
          setSlug(res.page.slug);
          setSlugLocked(true);
          setIsPublished(Number(res.page.is_published) !== 0);
        }
        onNotice({
          kind: 'ok',
          text: effectivePublish
            ? `Published site page at /p/${res.page?.slug || resolvedSlug}.`
            : `Saved draft page (${res.page?.slug || resolvedSlug}).`,
        });
      }
      onRefresh();
    } catch (err) {
      onNotice({ kind: 'err', text: err instanceof ApiError ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const togglePublishItem = async (kind: CmsTargetType, id: string, nextPublish: boolean) => {
    try {
      const endpoint =
        kind === 'article'
          ? `/api/admin/resources/${encodeURIComponent(id)}`
          : `/api/admin/pages/${encodeURIComponent(id)}`;
      await apiFetch(endpoint, {
        method: 'PUT',
        tokenOverride: adminToken,
        body: JSON.stringify({ isPublished: nextPublish }),
      });
      if (editingId === id && targetType === kind) {
        setIsPublished(nextPublish);
      }
      onNotice({ kind: 'ok', text: nextPublish ? 'Item published.' : 'Moved item to drafts.' });
      onRefresh();
    } catch (err) {
      onNotice({ kind: 'err', text: err instanceof ApiError ? err.message : 'Status update failed.' });
    }
  };

  const deleteItem = async (kind: CmsTargetType, id: string) => {
    try {
      const endpoint =
        kind === 'article'
          ? `/api/admin/resources/${encodeURIComponent(id)}`
          : `/api/admin/pages/${encodeURIComponent(id)}`;
      await apiFetch(endpoint, { method: 'DELETE', tokenOverride: adminToken });
      if (editingId === id && targetType === kind) {
        resetToNew(kind);
      }
      onNotice({ kind: 'ok', text: kind === 'article' ? 'Article deleted.' : 'Custom page deleted.' });
      onRefresh();
    } catch (err) {
      onNotice({ kind: 'err', text: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  };

  const handleCopyText = async (id: string, textToCopy: string) => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      onNotice({ kind: 'err', text: 'Clipboard unavailable in this browser.' });
    }
  };

  const handleInsertLinkBuilder = () => {
    const safeHref = linkBuilder.url.trim();
    if (!isSafeUrl(safeHref, true, true)) {
      onNotice({ kind: 'err', text: 'Link URL must start with https://, http://, /, #, or mailto:.' });
      return;
    }
    const label = (linkBuilder.text.trim() || safeHref)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const escHref = safeHref.replace(/"/g, '&quot;');
    const targetAttr = linkBuilder.newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
    const styleAttr = linkBuilder.buttonStyle
      ? ' style="display: inline-block; padding: 10px 20px; border-radius: 999px; background-color: #818cf8; color: #111827; font-weight: 600; text-decoration: none;"'
      : '';
    insertHtmlSnippet(`<a href="${escHref}"${targetAttr}${styleAttr}>${label}</a>`);
    setActivePopover('none');
  };

  const handleInsertImageBuilder = () => {
    const src = imgBuilder.url.trim();
    if (!isSafeUrl(src, false, false)) {
      onNotice({ kind: 'err', text: 'Image URL must start with https://, http://, or /.' });
      return;
    }
    const escSrc = src.replace(/"/g, '&quot;');
    const escAlt = (imgBuilder.alt.trim() || 'Article visual')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;');
    const escCaption = imgBuilder.caption
      .trim()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const widthStyle = imgBuilder.width ? `width: ${imgBuilder.width}; ` : '';
    const snippet = escCaption
      ? `<figure style="margin: 18px 0;"><img src="${escSrc}" alt="${escAlt}" style="${widthStyle}max-width: 100%; border-radius: 12px;" /><figcaption>${escCaption}</figcaption></figure>\n`
      : `<img src="${escSrc}" alt="${escAlt}" style="${widthStyle}max-width: 100%; border-radius: 12px;" />\n`;
    insertHtmlSnippet(snippet);
    setActivePopover('none');
  };

  const handleInsertTableBuilder = () => {
    const cols = Math.min(6, Math.max(1, tableBuilder.cols));
    const rows = Math.min(8, Math.max(1, tableBuilder.rows));
    const headerCells = Array.from({ length: cols }, (_, i) => `      <th>Column ${i + 1}</th>`).join('\n');
    const bodyRows = Array.from(
      { length: rows },
      (_, r) =>
        `    <tr>\n${Array.from({ length: cols }, (__, c) => `      <td>Row ${r + 1}, Col ${c + 1}</td>`).join('\n')}\n    </tr>`,
    ).join('\n');
    const tableHtml = `<table>\n  <thead>\n    <tr>\n${headerCells}\n    </tr>\n  </thead>\n  <tbody>\n${bodyRows}\n  </tbody>\n</table>\n`;
    insertHtmlSnippet(tableHtml);
    setActivePopover('none');
  };

  const filteredGuideItems = useMemo(() => {
    if (guideCategory === 'All') return HTML_CUSTOMIZATION_GUIDE;
    return HTML_CUSTOMIZATION_GUIDE.filter((item) => item.category === guideCategory);
  }, [guideCategory]);

  const guideCategories = useMemo(
    () => ['All', ...Array.from(new Set(HTML_CUSTOMIZATION_GUIDE.map((item) => item.category)))],
    [],
  );

  const filteredResources = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return resources.filter((r) => {
      if (libraryStatusFilter === 'published' && !r.is_published) return false;
      if (libraryStatusFilter === 'draft' && r.is_published) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [resources, librarySearch, libraryStatusFilter]);

  const filteredPages = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return pages.filter((p) => {
      if (libraryStatusFilter === 'published' && !p.is_published) return false;
      if (libraryStatusFilter === 'draft' && p.is_published) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.placement.toLowerCase().includes(q)
      );
    });
  }, [pages, librarySearch, libraryStatusFilter]);

  return (
    <div className="space-y-6">
      {/* Top Studio Header & Instructions Toggle */}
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
                    backgroundColor: isPublished ? 'var(--status-green-bg)' : 'var(--status-amber-bg)',
                    color: isPublished ? 'var(--status-green-text)' : 'var(--status-amber-text)',
                  }}
                >
                  Editing {targetType === 'article' ? 'Article' : 'Site Page'} · {isPublished ? 'Published' : 'Draft'}
                </span>
              ) : (
                <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--muted)]">
                  New {targetType === 'article' ? 'Blog Article' : 'Custom Site Page'}
                </span>
              )}
            </div>
            <p className="mt-1 text-[14px] text-[var(--muted)]">
              Create and edit rich HTML articles (<span className="font-mono">/blog/:slug</span>) and custom pages (
              <span className="font-mono">/p/:slug</span>) with full headings, font sizing, colors, layouts, and live preview.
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
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--muted)]">{item.detail}</p>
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
                    Supported safely: headings (h1–h6), px font-size, colors, highlights, alignment, spacing/padding, grids, tables, images, links/buttons, code &amp; details accordions. Scripts are stripped automatically.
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

              <div className="mt-3 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {filteredGuideItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text)]">{item.label}</span>
                        <span className="font-mono text-[10px] text-[var(--accent)]">{item.category}</span>
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--muted)]">{item.description}</p>
                      <pre className="mt-2 overflow-x-auto rounded-[6px] border border-[var(--border)] bg-[var(--code-surface)] p-2 font-mono text-[11px] text-[var(--code-text)]">
                        <code>{item.syntax}</code>
                      </pre>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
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

      {/* Main Writing Workspace Card */}
      <MagicBentoPanel bodyClassName="p-5 sm:p-6 space-y-5" radius={14}>
        {/* Target Switcher + Live URL + Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <PillNav
              ariaLabel="Content destination"
              tabs
              size="sm"
              surface="solid"
              layout="joined"
              intro={false}
              activeValue={targetType}
              items={[
                { value: 'article', label: 'Blog Article (/blog)', icon: <FilePlus2 className="h-3.5 w-3.5" /> },
                { value: 'page', label: 'Custom Site Page (/p/)', icon: <Globe className="h-3.5 w-3.5" /> },
              ]}
              onValueChange={(next) => {
                const nextType = next as CmsTargetType;
                setTargetType(nextType);
                setEditingId(null);
              }}
            />
            {livePreviewUrl && (
              <div className="flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted)]">
                <span className="truncate max-w-[220px]">{livePreviewUrl}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyText('live_url', `${window.location.origin}${livePreviewUrl}`)}
                  title="Copy URL"
                  className="hover:text-[var(--text)]"
                >
                  {copiedId === 'live_url' ? <Check className="h-3 w-3 text-[var(--status-green-text)]" /> : <Copy className="h-3 w-3" />}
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
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <label htmlFor="cms-title" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
              placeholder={targetType === 'article' ? 'e.g. How to Structure a 20-Minute Technical Screen' : 'e.g. Campus Hiring Guide'}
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
            <label htmlFor="cms-sort" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-category" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-author" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-author-role" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-readtime" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-summary" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-cover" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-tags" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-placement" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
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
                <label htmlFor="cms-linkurl" className="mb-1 block text-[12px] font-medium text-[var(--muted)]">
                  Optional External / Action Link URL (leave blank for normal HTML page; if body is empty, /p/{resolvedSlug || 'slug'} redirects here)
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

        {/* Starter Templates Strip & View Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Starter layouts:
            </span>
            {STARTER_TEMPLATES.filter((t) => t.target === 'both' || t.target === targetType).map((tpl) => (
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
            ))}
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
        {editorView !== 'preview' && (
          <div className="space-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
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
              <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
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
                  <Type className="h-3.5 w-3.5" />
                  P
                </button>
              </div>

              {/* Font Size Presets + Custom px Stepper */}
              <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
                <select
                  aria-label="Font size preset"
                  value={`${selectedFontSize}px`}
                  onChange={(e) => applyFontSizePx(e.target.value)}
                  className="h-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px]"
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
                  onClick={() => applyFontSizePx(String(Math.max(10, getNumericFontSize(selectedFontSize) - 2)))}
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
                  className="h-8 w-14 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-1.5 text-center font-mono text-[12px]"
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
                  onClick={() => applyFontSizePx(String(Math.min(120, getNumericFontSize(selectedFontSize) + 2)))}
                  className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[11px] hover:border-[var(--accent)]"
                >
                  A+
                </button>
              </div>

              {/* Font Family & Line Height */}
              <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
                <select
                  aria-label="Font family"
                  defaultValue=""
                  onChange={(e) =>
                    applyInlineStyleSpan('fontFamily', 'font-family', e.target.value, 'Styled font text')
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
                <button type="button" onClick={() => applyVisualCommand('bold')} title="Bold" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Bold className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyVisualCommand('italic')} title="Italic" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Italic className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyVisualCommand('underline')} title="Underline" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Underline className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyVisualCommand('strikeThrough')} title="Strikethrough" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Strikethrough className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyInlineTag('code', 'codeSnippet')} title="Inline Code" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Code className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyVisualCommand('removeFormat')} title="Clear formatting" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><RemoveFormatting className="h-3.5 w-3.5" /></button>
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
                  onClick={() => applyInlineStyleSpan('backgroundColor', 'background-color', highlightColor, 'Highlighted text')}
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
                      applyInlineStyleSpan('backgroundColor', 'background-color', sw.value, 'Highlighted text');
                    }}
                    className="h-5 w-5 rounded-[4px] border border-[var(--border-strong)]"
                    style={{ backgroundColor: sw.value }}
                  />
                ))}
              </div>

              {/* Alignment */}
              <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
                <button type="button" onClick={() => applyTextAlign('left')} title="Align Left" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><AlignLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyTextAlign('center')} title="Align Center" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><AlignCenter className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyTextAlign('right')} title="Align Right" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><AlignRight className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyTextAlign('justify')} title="Justify" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><AlignJustify className="h-3.5 w-3.5" /></button>
              </div>

              {/* Lists, Quote, Divider, Code Block */}
              <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
                <button type="button" onClick={() => applyVisualCommand('insertUnorderedList')} title="Bullet List" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><List className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyVisualCommand('insertOrderedList')} title="Numbered List" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><ListOrdered className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyHeadingOrBlock('blockquote')} title="Blockquote" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Quote className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyHeadingOrBlock('pre')} title="Code Block" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Code2 className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => applyVisualCommand('insertHorizontalRule')} title="Divider Line (<hr>)" className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"><Minus className="h-3.5 w-3.5" /></button>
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
                      '<div style="padding: 16px 20px; border-left: 4px solid #818cf8; background-color: rgba(129, 140, 248, 0.12); border-radius: 8px; margin: 16px 0;"><strong>Highlight Callout:</strong> Write important guidance or summary here.</div>\n',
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
                      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin: 16px 0;">\n  <div style="padding: 16px; border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 12px;"><h3 style="margin-top: 0;">Card One</h3><p style="margin-bottom: 0;">Customize content and style.</p></div>\n  <div style="padding: 16px; border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 12px;"><h3 style="margin-top: 0;">Card Two</h3><p style="margin-bottom: 0;">Customize content and style.</p></div>\n</div>\n',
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
                  <label className="mb-1 block text-[11px] text-[var(--muted)]">URL (https://, /path, or #section)</label>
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
                <button type="button" onClick={handleInsertLinkBuilder} className="r1-btn-primary h-9 px-3 text-[12px]">
                  Insert Link
                </button>
                <button type="button" onClick={() => setActivePopover('none')} className="r1-btn-secondary h-9 px-3 text-[12px]">
                  Cancel
                </button>
              </div>
            )}

            {activePopover === 'image' && (
              <div className="flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-2.5">
                <div className="min-w-[220px] flex-1">
                  <label className="mb-1 block text-[11px] text-[var(--muted)]">Image URL (https:// or /assets/...)</label>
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
                  <label className="mb-1 block text-[11px] text-[var(--muted)]">Caption (optional)</label>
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
                <button type="button" onClick={handleInsertImageBuilder} className="r1-btn-primary h-9 px-3 text-[12px]">
                  Insert Image
                </button>
                <button type="button" onClick={() => setActivePopover('none')} className="r1-btn-secondary h-9 px-3 text-[12px]">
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
                    onChange={(e) => setTableBuilder((p) => ({ ...p, cols: parseInt(e.target.value, 10) || 2 }))}
                    className="h-9 w-20 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-center font-mono text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--muted)]">Body Rows (1–8)</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={tableBuilder.rows}
                    onChange={(e) => setTableBuilder((p) => ({ ...p, rows: parseInt(e.target.value, 10) || 2 }))}
                    className="h-9 w-20 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-center font-mono text-[13px]"
                  />
                </div>
                <button type="button" onClick={handleInsertTableBuilder} className="r1-btn-primary h-9 px-3 text-[12px]">
                  Insert Table
                </button>
                <button type="button" onClick={() => setActivePopover('none')} className="r1-btn-secondary h-9 px-3 text-[12px]">
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}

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
                  <p className="text-[14px] text-[var(--muted)]">Live preview will appear here as you write.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {editorView === 'preview' && (
          <div className="mx-auto max-w-[820px] rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-10">
            {targetType === 'article' && coverImage.trim() && isSafeUrl(coverImage.trim(), false, false) && (
              <img
                src={coverImage.trim()}
                alt={title || 'Cover image'}
                className="mb-6 max-h-[340px] w-full rounded-[12px] border border-[var(--border)] object-cover"
              />
            )}
            <div className="flex flex-wrap items-center gap-3 font-mono text-[12px] uppercase text-[var(--accent)]">
              <span>{targetType === 'article' ? category || 'Guides' : `Page · /p/${resolvedSlug || 'slug'}`}</span>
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
                        backgroundColor: r.is_published ? 'var(--status-green-bg)' : 'var(--status-amber-bg)',
                        color: r.is_published ? 'var(--status-green-text)' : 'var(--status-amber-text)',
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
                No blog articles match this filter. Click &ldquo;New Article&rdquo; above to write one.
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
                        backgroundColor: p.is_published ? 'var(--status-green-bg)' : 'var(--status-amber-bg)',
                        color: p.is_published ? 'var(--status-green-text)' : 'var(--status-amber-text)',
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
                No custom site pages yet. Switch target to &ldquo;Custom Site Page (/p/)&rdquo; above to build one.
              </p>
            )}
          </div>
        )}
      </MagicBentoPanel>
    </div>
  );
}
