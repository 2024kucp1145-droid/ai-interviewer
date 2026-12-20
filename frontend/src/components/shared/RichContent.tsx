import { Fragment, type ReactNode } from 'react';
import { containsRichHtml, isSafeUrl, sanitizeRichHtml } from '@/lib/sanitizeHtml';

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--text)]">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return <em key={i}>{tok.slice(1, -1)}</em>;
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded-[5px] border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[14px] text-[var(--text)]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
    if (linkMatch) {
      const label = linkMatch[1];
      const href = linkMatch[2].trim();
      if (isSafeUrl(href, true, true)) {
        const isExternal = /^https?:\/\//i.test(href);
        return (
          <a
            key={i}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="text-[var(--accent)] underline underline-offset-3 hover:opacity-85"
          >
            {label}
          </a>
        );
      }
      return <Fragment key={i}>{label}</Fragment>;
    }
    return <Fragment key={i}>{tok}</Fragment>;
  });
}

function MarkdownContent({ source }: { source: string }) {
  const blocks: ReactNode[] = [];
  const normalized = source.replace(/\r\n/g, '\n');
  const fencedParts = normalized.split(/(```[\s\S]*?```)/g);

  fencedParts.forEach((segment, segIdx) => {
    const trimmed = segment.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('```') && trimmed.endsWith('```')) {
      const inner = trimmed
        .replace(/^```[^\n]*\n?/, '')
        .replace(/```$/, '')
        .trim();
      blocks.push(
        <pre
          key={`code-${segIdx}`}
          className="overflow-x-auto rounded-[10px] border border-[var(--border-strong)] p-4 font-mono text-[13px] leading-[1.6]"
          style={{ backgroundColor: 'var(--code-surface)', color: 'var(--code-text)' }}
        >
          <code>{inner}</code>
        </pre>,
      );
      return;
    }

    const lines = trimmed.split('\n');
    let listItems: string[] = [];
    let orderedList = false;

    const flushList = (keySuffix: number) => {
      if (listItems.length === 0) return;
      const Tag = orderedList ? 'ol' : 'ul';
      blocks.push(
        <Tag
          key={`list-${segIdx}-${keySuffix}`}
          className={`space-y-2 pl-5 ${orderedList ? 'list-decimal' : 'list-disc'} text-[var(--text)]`}
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </Tag>,
      );
      listItems = [];
    };

    lines.forEach((rawLine, lineIdx) => {
      const line = rawLine.trim();
      if (!line) {
        flushList(lineIdx);
        return;
      }
      if (line === '---' || line === '***') {
        flushList(lineIdx);
        blocks.push(<hr key={`hr-${segIdx}-${lineIdx}`} className="my-4 border-[var(--border)]" />);
        return;
      }
      if (line.startsWith('> ')) {
        flushList(lineIdx);
        blocks.push(
          <blockquote
            key={`bq-${segIdx}-${lineIdx}`}
            className="border-l-2 border-[var(--accent)] pl-4 italic text-[var(--muted)]"
          >
            {renderInlineMarkdown(line.slice(2))}
          </blockquote>,
        );
        return;
      }
      if (line.startsWith('#### ')) {
        flushList(lineIdx);
        blocks.push(
          <h4
            key={`h4-${segIdx}-${lineIdx}`}
            className="pt-2 font-sans text-[17px] leading-[1.4] font-semibold text-[var(--text)]"
          >
            {renderInlineMarkdown(line.slice(5))}
          </h4>,
        );
        return;
      }
      if (line.startsWith('### ')) {
        flushList(lineIdx);
        blocks.push(
          <h3
            key={`h3-${segIdx}-${lineIdx}`}
            className="pt-3 font-sans text-[20px] leading-[1.35] font-semibold text-[var(--text)]"
          >
            {renderInlineMarkdown(line.slice(4))}
          </h3>,
        );
        return;
      }
      if (line.startsWith('## ')) {
        flushList(lineIdx);
        blocks.push(
          <h2
            key={`h2-${segIdx}-${lineIdx}`}
            className="pt-4 font-display text-[32px] leading-[1.15] tracking-[-0.015em] text-[var(--text)]"
          >
            {renderInlineMarkdown(line.slice(3))}
          </h2>,
        );
        return;
      }
      if (line.startsWith('# ')) {
        flushList(lineIdx);
        blocks.push(
          <h1
            key={`h1-${segIdx}-${lineIdx}`}
            className="pt-4 font-display text-[38px] leading-[1.1] tracking-[-0.02em] text-[var(--text)]"
          >
            {renderInlineMarkdown(line.slice(2))}
          </h1>,
        );
        return;
      }
      if (/^[-*]\s+/.test(line)) {
        if (orderedList && listItems.length > 0) flushList(lineIdx);
        orderedList = false;
        listItems.push(line.replace(/^[-*]\s+/, ''));
        return;
      }
      if (/^\d+\.\s+/.test(line)) {
        if (!orderedList && listItems.length > 0) flushList(lineIdx);
        orderedList = true;
        listItems.push(line.replace(/^\d+\.\s+/, ''));
        return;
      }
      flushList(lineIdx);
      blocks.push(
        <p key={`p-${segIdx}-${lineIdx}`} className="text-[17px] leading-[1.7] text-[var(--text)]">
          {renderInlineMarkdown(line)}
        </p>,
      );
    });
    flushList(9999);
  });

  return <div className="space-y-4">{blocks}</div>;
}

export function RichContent({
  source,
  className = 'mt-8',
}: {
  source: string;
  className?: string;
}) {
  const value = String(source || '');
  if (!value.trim()) return null;

  if (containsRichHtml(value)) {
    const safeHtml = sanitizeRichHtml(value);
    return (
      <div
        className={`r1-rich-content ${className}`}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  return (
    <div className={className}>
      <MarkdownContent source={value} />
    </div>
  );
}
