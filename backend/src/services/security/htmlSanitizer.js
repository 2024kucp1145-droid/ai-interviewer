const VOID_TAGS = new Set(['br', 'hr', 'img']);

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

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSafeHttpOrRelativeUrl(rawUrl, { allowMailto = true, allowHash = true } = {}) {
  const cleaned = String(rawUrl ?? '')
    .replace(/[\u0000-\u0020\u007f]+/g, ' ')
    .trim();
  if (!cleaned) return false;
  if (allowHash && cleaned.startsWith('#')) return true;
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) return true;
  const lower = cleaned.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) return true;
  if (allowMailto && lower.startsWith('mailto:')) return true;
  return false;
}

export function sanitizeCssStyle(rawStyle) {
  const declarations = String(rawStyle ?? '').split(';');
  const safe = [];
  for (const decl of declarations) {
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

export function containsRichHtml(content) {
  return /<(h[1-6]|p|div|section|article|blockquote|pre|code|ul|ol|li|table|thead|tbody|tr|th|td|a|img|hr|br|strong|b|em|i|u|s|mark|span|small|sub|sup|details|summary|figure|figcaption)\b[^>]*>/i.test(
    String(content ?? ''),
  );
}

function parseTagAttributes(rawAttrs) {
  const attrs = [];
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = attrRe.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs.push([name, value]);
  }
  return attrs;
}

/**
 * Strictly sanitize admin-authored HTML so rich formatting (headings, font sizes,
 * colors, alignments, grids, tables, images, links, callouts, details) renders safely
 * without exposing XSS vectors like <script>, <iframe>, on* handlers, or javascript: URLs.
 */
export function sanitizeRichHtml(input) {
  let html = String(input ?? '');
  if (!html.trim()) return '';

  // Remove HTML comments and dangerous executable blocks completely
  html = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(
      /<(script|style|iframe|object|embed|svg|math|noscript|template|form|textarea|select|option|input|button)\b[^>]*>[\s\S]*?<\/\1>/gi,
      '',
    )
    .replace(
      /<(script|style|iframe|object|embed|svg|math|base|meta|link|form|input|button)\b[^>]*\/?>/gi,
      '',
    );

  const out = [];
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^<>]*)>/g;
  let lastIndex = 0;
  let match;

  while ((match = tagRe.exec(html)) !== null) {
    if (match.index > lastIndex) {
      out.push(escapeHtml(html.slice(lastIndex, match.index)));
    }
    lastIndex = tagRe.lastIndex;

    const fullTag = match[0];
    const isClosing = fullTag.startsWith('</');
    const tag = match[1].toLowerCase();
    const rawAttrs = match[2] || '';

    if (!ALLOWED_TAGS.has(tag)) {
      continue;
    }

    if (isClosing) {
      if (!VOID_TAGS.has(tag)) {
        out.push(`</${tag}>`);
      }
      continue;
    }

    const attrs = parseTagAttributes(rawAttrs);
    const safeAttrs = [];
    let hasBlankTarget = false;
    let hasHref = false;
    let hasSrc = false;

    for (const [name, rawVal] of attrs) {
      if (name.startsWith('on') || name === 'srcdoc') continue;

      if (name === 'style') {
        const cleanStyle = sanitizeCssStyle(rawVal);
        if (cleanStyle) safeAttrs.push(`style="${escapeHtml(cleanStyle)}"`);
      } else if (name === 'class' && /^[a-zA-Z0-9 _-]+$/.test(rawVal.trim())) {
        safeAttrs.push(`class="${escapeHtml(rawVal.trim())}"`);
      } else if (name === 'id' && /^[a-zA-Z0-9_-]{1,64}$/.test(rawVal.trim())) {
        safeAttrs.push(`id="${escapeHtml(rawVal.trim())}"`);
      } else if (name === 'title' || name === 'aria-label') {
        if (rawVal.trim()) safeAttrs.push(`${name}="${escapeHtml(rawVal.trim())}"`);
      } else if (name === 'dir' && ['ltr', 'rtl', 'auto'].includes(rawVal.toLowerCase())) {
        safeAttrs.push(`dir="${rawVal.toLowerCase()}"`);
      } else if (tag === 'a' && name === 'href') {
        if (isSafeHttpOrRelativeUrl(rawVal, { allowMailto: true, allowHash: true })) {
          safeAttrs.push(`href="${escapeHtml(rawVal.trim())}"`);
          hasHref = true;
        }
      } else if (tag === 'a' && name === 'target') {
        if (rawVal === '_blank') {
          hasBlankTarget = true;
          safeAttrs.push('target="_blank"');
        } else if (rawVal === '_self') {
          safeAttrs.push('target="_self"');
        }
      } else if (tag === 'img' && name === 'src') {
        if (isSafeHttpOrRelativeUrl(rawVal, { allowMailto: false, allowHash: false })) {
          safeAttrs.push(`src="${escapeHtml(rawVal.trim())}"`);
          hasSrc = true;
        }
      } else if (tag === 'img' && (name === 'alt' || name === 'width' || name === 'height')) {
        if (name === 'alt') {
          safeAttrs.push(`alt="${escapeHtml(rawVal)}"`);
        } else if (/^\d{1,4}(px|%)?$/.test(rawVal.trim())) {
          safeAttrs.push(`${name}="${escapeHtml(rawVal.trim())}"`);
        }
      } else if (tag === 'img' && name === 'loading' && ['lazy', 'eager'].includes(rawVal)) {
        safeAttrs.push(`loading="${rawVal}"`);
      } else if (tag === 'ol' && (name === 'start' || name === 'type')) {
        if (name === 'start' && /^\d{1,4}$/.test(rawVal.trim())) {
          safeAttrs.push(`start="${rawVal.trim()}"`);
        } else if (name === 'type' && /^[1aAiI]$/.test(rawVal.trim())) {
          safeAttrs.push(`type="${rawVal.trim()}"`);
        }
      } else if ((tag === 'td' || tag === 'th') && (name === 'colspan' || name === 'rowspan')) {
        const num = parseInt(rawVal, 10);
        if (Number.isFinite(num) && num >= 1 && num <= 20) {
          safeAttrs.push(`${name}="${num}"`);
        }
      } else if (
        tag === 'th' &&
        name === 'scope' &&
        ['col', 'row', 'colgroup', 'rowgroup'].includes(rawVal)
      ) {
        safeAttrs.push(`scope="${rawVal}"`);
      } else if (tag === 'details' && name === 'open') {
        safeAttrs.push('open');
      }
    }

    if (tag === 'img' && !hasSrc) continue;
    if (tag === 'a' && hasHref && hasBlankTarget) {
      safeAttrs.push('rel="noopener noreferrer"');
    }

    const attrStr = safeAttrs.length ? ' ' + safeAttrs.join(' ') : '';
    out.push(`<${tag}${attrStr}>`);
  }

  if (lastIndex < html.length) {
    out.push(escapeHtml(html.slice(lastIndex)));
  }

  return out.join('');
}

export function renderCmsContentToHtml(content) {
  const text = String(content ?? '').trim();
  if (!text) return '';
  if (containsRichHtml(text)) {
    return sanitizeRichHtml(text);
  }
  return text
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin: 0 0 1rem; line-height: 1.7;">${escapeHtml(block).replace(/\n/g, '<br>')}</p>`,
    )
    .join('');
}
