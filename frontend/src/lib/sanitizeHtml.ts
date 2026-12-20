const ALLOWED_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'div',
  'section',
  'article',
  'header',
  'blockquote',
  'pre',
  'code',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'a',
  'img',
  'hr',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'mark',
  'span',
  'small',
  'sub',
  'sup',
  'details',
  'summary',
  'figure',
  'figcaption',
]);

const UNWRAP_TAGS = new Set(['font', 'center']);

const ALLOWED_STYLE_PROPS = new Set([
  'font-size',
  'font-weight',
  'font-style',
  'font-family',
  'line-height',
  'letter-spacing',
  'color',
  'background',
  'background-color',
  'text-align',
  'text-decoration',
  'text-transform',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-color',
  'border-radius',
  'width',
  'max-width',
  'min-width',
  'height',
  'max-height',
  'display',
  'flex-direction',
  'flex-wrap',
  'align-items',
  'justify-content',
  'gap',
  'grid-template-columns',
  'list-style',
  'list-style-type',
  'vertical-align',
  'overflow-x',
]);

export function containsRichHtml(content: string): boolean {
  return /<(h[1-6]|p|div|section|article|blockquote|pre|code|ul|ol|li|table|thead|tbody|tr|th|td|a|img|hr|br|strong|b|em|i|u|s|mark|span|small|sub|sup|details|summary|figure|figcaption)\b[^>]*>/i.test(
    content,
  );
}

export function isSafeUrl(rawUrl: string, allowMailto = true, allowHash = true): boolean {
  const cleaned = rawUrl.replace(/[\u0000-\u0020\u007f]+/g, ' ').trim();
  if (!cleaned) return false;
  if (allowHash && cleaned.startsWith('#')) return true;
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) return true;
  const lower = cleaned.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) return true;
  if (allowMailto && lower.startsWith('mailto:')) return true;
  return false;
}

export function sanitizeInlineStyle(rawStyle: string): string {
  const safe: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const idx = decl.indexOf(':');
    if (idx <= 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (!val || val.length > 240) continue;
    if (
      /[<>"]|expression\s*\(|javascript:|vbscript:|url\s*\(|@import|behavior\s*:|-moz-binding/i.test(
        val,
      )
    ) {
      continue;
    }
    safe.push(`${prop}: ${val}`);
  }
  return safe.join('; ');
}

function cleanElementNode(el: Element, doc: Document): Node | null {
  const tag = el.tagName.toLowerCase();

  // Convert legacy <font> tags cleanly into <span> with safe inline styles
  if (UNWRAP_TAGS.has(tag)) {
    const span = doc.createElement('span');
    if (tag === 'font') {
      const color = el.getAttribute('color');
      const face = el.getAttribute('face');
      const size = el.getAttribute('size');
      const styles: string[] = [];
      if (color) styles.push(`color: ${color}`);
      if (face) styles.push(`font-family: ${face}`);
      const sizeMap: Record<string, string> = {
        '1': '12px',
        '2': '14px',
        '3': '16px',
        '4': '18px',
        '5': '24px',
        '6': '32px',
        '7': '44px',
      };
      if (size && sizeMap[size]) styles.push(`font-size: ${sizeMap[size]}`);
      const clean = sanitizeInlineStyle(styles.join('; '));
      if (clean) span.setAttribute('style', clean);
    } else if (tag === 'center') {
      span.setAttribute('style', 'display: block; text-align: center');
    }
    for (const child of Array.from(el.childNodes)) {
      const sanitizedChild = cleanNode(child, doc);
      if (sanitizedChild) span.appendChild(sanitizedChild);
    }
    return span;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    return null;
  }

  const next = doc.createElement(tag);

  const rawStyle = el.getAttribute('style');
  if (rawStyle) {
    const cleanStyle = sanitizeInlineStyle(rawStyle);
    if (cleanStyle) next.setAttribute('style', cleanStyle);
  }

  const rawClass = el.getAttribute('class')?.trim();
  if (rawClass && /^[a-zA-Z0-9 _-]+$/.test(rawClass)) {
    next.setAttribute('class', rawClass);
  }

  const rawId = el.getAttribute('id')?.trim();
  if (rawId && /^[a-zA-Z0-9_-]{1,64}$/.test(rawId)) {
    next.setAttribute('id', rawId);
  }

  const title = el.getAttribute('title')?.trim();
  if (title) next.setAttribute('title', title);

  const ariaLabel = el.getAttribute('aria-label')?.trim();
  if (ariaLabel) next.setAttribute('aria-label', ariaLabel);

  const dir = el.getAttribute('dir')?.toLowerCase();
  if (dir && ['ltr', 'rtl', 'auto'].includes(dir)) {
    next.setAttribute('dir', dir);
  }

  if (tag === 'a') {
    const href = el.getAttribute('href')?.trim() || '';
    if (isSafeUrl(href, true, true)) {
      next.setAttribute('href', href);
    }
    const target = el.getAttribute('target');
    if (target === '_blank') {
      next.setAttribute('target', '_blank');
      next.setAttribute('rel', 'noopener noreferrer');
    } else if (target === '_self') {
      next.setAttribute('target', '_self');
    }
  } else if (tag === 'img') {
    const src = el.getAttribute('src')?.trim() || '';
    if (!isSafeUrl(src, false, false)) return null;
    next.setAttribute('src', src);
    next.setAttribute('alt', el.getAttribute('alt') || '');
    for (const dim of ['width', 'height'] as const) {
      const val = el.getAttribute(dim)?.trim();
      if (val && /^\d{1,4}(px|%)?$/.test(val)) next.setAttribute(dim, val);
    }
    const loading = el.getAttribute('loading');
    next.setAttribute('loading', loading === 'eager' ? 'eager' : 'lazy');
  } else if (tag === 'ol') {
    const start = el.getAttribute('start')?.trim();
    if (start && /^\d{1,4}$/.test(start)) next.setAttribute('start', start);
    const type = el.getAttribute('type')?.trim();
    if (type && /^[1aAiI]$/.test(type)) next.setAttribute('type', type);
  } else if (tag === 'td' || tag === 'th') {
    for (const spanAttr of ['colspan', 'rowspan'] as const) {
      const num = parseInt(el.getAttribute(spanAttr) || '', 10);
      if (Number.isFinite(num) && num >= 1 && num <= 20) {
        next.setAttribute(spanAttr, String(num));
      }
    }
    if (tag === 'th') {
      const scope = el.getAttribute('scope');
      if (scope && ['col', 'row', 'colgroup', 'rowgroup'].includes(scope)) {
        next.setAttribute('scope', scope);
      }
    }
  } else if (tag === 'details' && el.hasAttribute('open')) {
    next.setAttribute('open', '');
  }

  for (const child of Array.from(el.childNodes)) {
    const sanitizedChild = cleanNode(child, doc);
    if (sanitizedChild) next.appendChild(sanitizedChild);
  }

  return next;
}

function cleanNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent || '');
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    return cleanElementNode(node as Element, doc);
  }
  return null;
}

/**
 * Browser DOM-based sanitizer mirroring backend/src/services/htmlSanitizer.js.
 */
export function sanitizeRichHtml(input: string): string {
  const html = String(input ?? '');
  if (!html.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const outDoc = parsed.implementation.createHTMLDocument('');
  const container = outDoc.createElement('div');
  for (const child of Array.from(parsed.body.childNodes)) {
    const clean = cleanNode(child, outDoc);
    if (clean) container.appendChild(clean);
  }
  return container.innerHTML;
}
