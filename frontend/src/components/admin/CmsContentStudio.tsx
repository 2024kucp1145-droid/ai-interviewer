import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  FileText,
  Globe,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { mainDefaults, type MainCollection } from '@/lib/mainPages';
import type { CmsPageRow, CmsResourceRow } from './cmsPresets';
import { ContentForm, type RecordData, type Kind } from './cms/ContentForm';
import './cms/manager.css';

interface Props {
  adminToken: string;
  resources: CmsResourceRow[];
  pages: CmsPageRow[];
  mainPages: MainCollection;
  loading: boolean;
  onRefresh: () => void;
  onNotice: (notice: { kind: 'ok' | 'err'; text: string }) => void;
}
const sections = [
  {
    kind: 'main',
    label: 'Main pages',
    icon: Globe,
    caption: 'Edit the text and search settings on your existing website.',
  },
  {
    kind: 'page',
    label: 'Custom pages',
    icon: FileText,
    caption: 'Manage standalone pages and links in the header and footer.',
  },
  {
    kind: 'article',
    label: 'Blog posts',
    icon: BookOpen,
    caption: 'Manage articles, categories and tags.',
  },
] as const;
type Entry = {
  key: string;
  name: string;
  url: string;
  status: string;
  record: RecordData;
  search: string;
  info: string;
};
type Screen = { kind: Kind; entry?: Entry } | 'add' | null;
export function CmsContentStudio({
  adminToken,
  resources,
  pages,
  mainPages,
  loading,
  onRefresh,
}: Props) {
  const [kind, setKind] = useState<Kind>('main');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [screen, setScreen] = useState<Screen>(null);
  const [message, setMessage] = useState('');
  function choose(next: Kind) {
    setKind(next);
    setQuery('');
    setFilter('All');
    setScreen(null);
    setMessage('');
  }
  const main = Object.entries(mainDefaults).map(([path, defaults]) => {
    const live = mainPages.live[path];
    const draft = mainPages.drafts[path];
    const record = draft ?? live ?? defaults;
    return {
      key: path,
      name: defaults.name,
      url: path,
      record,
      status: draft ? 'Draft' : live ? 'Published' : 'Default',
      search: record.title,
      info: record.title,
    };
  });
  const lists: Record<Kind, Entry[]> = {
    main,
    page: pages.map((row) => ({
      key: row.id,
      name: row.title,
      url: '/p/' + row.slug,
      record: row,
      status: row.is_published ? 'Published' : 'Draft',
      search: row.tags || '',
      info:
        row.placement === 'hidden'
          ? 'Direct link'
          : row.placement === 'both'
            ? 'Header & footer'
            : row.placement,
    })),
    article: resources.map((row) => ({
      key: row.id,
      name: row.title,
      url: '/blog/' + row.slug,
      record: row,
      status: row.is_published ? 'Published' : 'Draft',
      search: row.tags || '',
      info: [row.category, row.author_name].filter(Boolean).join(' · '),
    })),
  };
  const filtered = lists[kind].filter(
    (r) =>
      (filter === 'All' || r.status === filter) &&
      [r.name, r.url, r.search, r.info]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const current = sections.find((x) => x.kind === kind)!;
  return (
    <div className="cms-manager">
      {screen === 'add' ? (
        <>
          <button className="cm-back" onClick={() => setScreen(null)}>
            <ArrowLeft /> Back to library
          </button>
          <h2>Add content</h2>
          <p>Choose where your content will appear.</p>
          <div className="cm-options">
            {sections.slice(1).map(({ kind: target, icon: Icon }) => (
              <button key={target} onClick={() => setScreen({ kind: target })}>
                <Icon />
                <strong>{target === 'article' ? 'Add blog post' : 'Add custom page'}</strong>
                <span>
                  {target === 'article'
                    ? 'Paste an article and add its author, category and tags.'
                    : 'Create a page or add a navigation link.'}
                </span>
                <code>{target === 'article' ? '/blog/your-post' : '/p/your-page'}</code>
              </button>
            ))}
          </div>
        </>
      ) : screen ? (
        <ContentForm
          kind={screen.kind}
          initial={screen.entry?.record}
          path={screen.entry?.url}
          adminToken={adminToken}
          onBack={() => setScreen(null)}
          onSaved={(msg) => {
            choose(screen.kind);
            setMessage(msg);
            onRefresh();
            window.scrollTo({ top: 0 });
          }}
        />
      ) : (
        <>
          <div className="cm-header">
            <div>
              <h2>Content library</h2>
              <p>Select a page or post to edit it, or add something new.</p>
            </div>
            <button className="r1-btn-primary" onClick={() => setScreen('add')}>
              <Plus />
              Add content
            </button>
          </div>
          {message && (
            <p className="cm-message" role="status">
              {message}
            </p>
          )}
          <nav aria-label="Content types" className="cm-tabs">
            {sections.map(({ kind: id, label, icon: Icon }) => (
              <button key={id} aria-pressed={kind === id} onClick={() => choose(id)}>
                <Icon />
                {label}
                <small>{lists[id].length}</small>
              </button>
            ))}
          </nav>
          <section className="cm-panel cm-library">
            <div className="cm-tools">
              <label>
                <Search />
                <input
                  aria-label="Search content"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title, slug or tag"
                />
              </label>
              <select
                value={filter}
                aria-label="Filter by status"
                onChange={(e) => setFilter(e.target.value)}
              >
                {['All', 'Published', 'Draft', ...(kind === 'main' ? ['Default'] : [])].map((f) => (
                  <option key={f} value={f}>
                    {f === 'All' ? 'All statuses' : f}
                  </option>
                ))}
              </select>
              {kind !== 'main' && (
                <button className="r1-btn-secondary" onClick={() => setScreen({ kind })}>
                  <Plus />
                  {kind === 'article' ? 'Add blog post' : 'Add custom page'}
                </button>
              )}
            </div>
            <p className="cm-caption">{current.caption}</p>
            {loading ? (
              <p className="cm-empty" role="status">
                Loading content…
              </p>
            ) : filtered.length === 0 ? (
              <div className="cm-empty">
                {query || filter !== 'All' ? (
                  <>
                    <h3>No matching results</h3>
                    <button className="cm-back" onClick={() => choose(kind)}>
                      Clear filters
                    </button>
                  </>
                ) : (
                  <>
                    <h3>No {current.label.toLowerCase()} yet</h3>
                    <p>Use Add content to create your first draft.</p>
                  </>
                )}
              </div>
            ) : (
              <ul>
                {filtered.map((entry) => (
                  <li key={entry.key}>
                    <div className="cm-name">
                      <strong>{entry.name}</strong>
                      <code>{entry.url}</code>
                    </div>
                    <div className="cm-info">
                      <span>{entry.info}</span>
                      {kind !== 'main' && entry.search && <small>{entry.search}</small>}
                    </div>
                    <span className="cm-status" data-status={entry.status}>
                      {entry.status}
                    </span>
                    <div className="cm-row-actions">
                      {(kind === 'main' || entry.status === 'Published') && (
                        <a
                          href={entry.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={'View ' + entry.name}
                          title="Open live page"
                        >
                          <ArrowUpRight />
                        </a>
                      )}
                      <button
                        className="r1-btn-secondary"
                        aria-label={'Edit ' + entry.name}
                        onClick={() => {
                          setScreen({ kind, entry });
                          window.scrollTo({ top: 0 });
                        }}
                      >
                        <Pencil /> Edit
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
