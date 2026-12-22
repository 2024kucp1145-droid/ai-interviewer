import { getNumericFontSize } from './fontSize';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { isSafeUrl, sanitizeRichHtml } from '@/lib/sanitizeHtml';
import {
  estimateReadStats,
  HTML_CUSTOMIZATION_GUIDE,
  toSlug,
  type CmsEditorView,
  type CmsPageRow,
  type CmsResourceRow,
  type CmsTargetType,
} from '../cmsPresets';

export interface CmsContentStudioProps {
  adminToken: string;
  resources: CmsResourceRow[];
  pages: CmsPageRow[];
  onRefresh: () => void;
  onNotice: (notice: { kind: 'ok' | 'err'; text: string }) => void;
}

function findBlockAncestor(node: Node | null, root: HTMLElement): HTMLElement | null {
  let curr: Node | null = node;
  while (curr && curr !== root) {
    if (curr instanceof HTMLElement) {
      const tag = curr.tagName;
      if (
        [
          'P',
          'H1',
          'H2',
          'H3',
          'H4',
          'H5',
          'H6',
          'DIV',
          'BLOCKQUOTE',
          'LI',
          'PRE',
          'TD',
          'TH',
        ].includes(tag)
      ) {
        return curr;
      }
    }
    curr = curr.parentNode;
  }
  return null;
}
export function useContentStudio({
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

  // On-Page SEO fields
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [noindex, setNoindex] = useState(false);

  // Studio UI controls
  const [editorView, setEditorView] = useState<CmsEditorView>('visual');
  const [showInstructions, setShowInstructions] = useState(true);
  const [guideCategory, setGuideCategory] = useState<string>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Inline builder drawers (Link / Image / Table / Color)
  const [activePopover, setActivePopover] = useState<'none' | 'link' | 'image' | 'table'>('none');
  const [linkBuilder, setLinkBuilder] = useState({
    text: 'Learn more',
    url: '/signup',
    newTab: false,
    buttonStyle: false,
  });
  const [imgBuilder, setImgBuilder] = useState({ url: '', alt: '', caption: '', width: '100%' });
  const [tableBuilder, setTableBuilder] = useState({ cols: 3, rows: 3 });

  // Typography & colors state
  const [selectedFontSize, setSelectedFontSize] = useState('18');
  const [textColor, setTextColor] = useState('#146047');
  const [highlightColor, setHighlightColor] = useState('rgba(250, 204, 21, 0.28)');

  // History for undo / redo inside studio
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Library filtering
  const [libraryTab, setLibraryTab] = useState<CmsTargetType>('article');
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryStatusFilter, setLibraryStatusFilter] = useState<'all' | 'published' | 'draft'>(
    'all',
  );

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
    (
      cssProp: 'fontSize' | 'color' | 'backgroundColor' | 'fontFamily',
      cssName: string,
      value: string,
      fallbackText: string,
    ) => {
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
      applyTextareaWrap(
        `<p style="line-height: ${lh};">`,
        '</p>\n',
        'Paragraph with custom line height.',
      );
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
      applyTextareaWrap(
        `<div style="text-align: ${align};">\n  `,
        '\n</div>\n',
        '<p>Aligned text block</p>',
      );
    },
    [applyTextareaWrap, editorView, restoreVisualSelection, syncFromVisual],
  );

  const applyVisualCommand = useCallback(
    (
      cmd:
        | 'bold'
        | 'italic'
        | 'underline'
        | 'strikeThrough'
        | 'insertUnorderedList'
        | 'insertOrderedList'
        | 'removeFormat'
        | 'insertHorizontalRule',
    ) => {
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
        insertUnorderedList: [
          '<ul>\n  <li>',
          '</li>\n  <li>Second item</li>\n</ul>\n',
          'First list item',
        ],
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
    setSeoTitle('');
    setSeoDescription('');
    setNoindex(false);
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
    setSeoTitle(row.seo_title || '');
    setSeoDescription(row.seo_description || '');
    setNoindex(Number(row.noindex) === 1);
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
    setSeoTitle(row.seo_title || '');
    setSeoDescription(row.seo_description || '');
    setNoindex(Number(row.noindex) === 1);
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
      onNotice({
        kind: 'err',
        text: 'Please provide a valid URL slug (letters, numbers, hyphens).',
      });
      return;
    }
    const effectivePublish = publishOverride ?? isPublished;

    if (
      targetType === 'article' &&
      coverImage.trim() &&
      !isSafeUrl(coverImage.trim(), false, false)
    ) {
      onNotice({ kind: 'err', text: 'Cover image URL must start with https://, http://, or /.' });
      return;
    }
    if (targetType === 'page' && linkUrl.trim() && !isSafeUrl(linkUrl.trim(), true, false)) {
      onNotice({
        kind: 'err',
        text: 'External/action URL must start with /, http://, https://, or mailto:.',
      });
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
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          noindex: noindex ? 1 : 0,
        };
        const res = editingId
          ? await apiFetch<{ resource?: CmsResourceRow }>(
              `/api/admin/resources/${encodeURIComponent(editingId)}`,
              {
                method: 'PUT',
                tokenOverride: adminToken,
                body: JSON.stringify(payload),
              },
            )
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
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          noindex: noindex ? 1 : 0,
        };
        const res = editingId
          ? await apiFetch<{ page?: CmsPageRow }>(
              `/api/admin/pages/${encodeURIComponent(editingId)}`,
              {
                method: 'PUT',
                tokenOverride: adminToken,
                body: JSON.stringify(payload),
              },
            )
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
      onNotice({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Status update failed.',
      });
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
      onNotice({
        kind: 'ok',
        text: kind === 'article' ? 'Article deleted.' : 'Custom page deleted.',
      });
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
      onNotice({
        kind: 'err',
        text: 'Link URL must start with https://, http://, /, #, or mailto:.',
      });
      return;
    }
    const label = (linkBuilder.text.trim() || safeHref)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const escHref = safeHref.replace(/"/g, '&quot;');
    const targetAttr = linkBuilder.newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
    const styleAttr = linkBuilder.buttonStyle
      ? ' style="display: inline-block; padding: 10px 20px; border-radius: 999px; background-color: #146047; color: #fffdf6; font-weight: 600; text-decoration: none;"'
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
    const headerCells = Array.from(
      { length: cols },
      (_, i) => `      <th>Column ${i + 1}</th>`,
    ).join('\n');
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
  return {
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
    setTargetType,
    livePreviewUrl,
    setIsPublished,
    saving,
    handleSave,
    title,
    slugLocked,
    setSlug,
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
    lastSyncedVisualHtmlRef,
    updateContentWithHistory,
    setSyncNonce,
    editorView,
    setEditorView,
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
    visualRef,
    syncFromVisual,
    captureVisualSelection,
    htmlTextareaRef,
    content,
    setContent,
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
  };
}
export type ContentStudioModel = ReturnType<typeof useContentStudio>;
