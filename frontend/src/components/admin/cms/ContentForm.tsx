import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, Save, Trash2, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { isSafeUrl } from '@/lib/sanitizeHtml';
import { RichContent } from '@/components/shared/RichContent';
import type { MainCopy } from '@/lib/mainPages';
import { toSlug, estimateReadStats, type CmsPageRow, type CmsResourceRow } from '../cmsPresets';

export type Kind = 'main' | 'page' | 'article';
export type RecordData = MainCopy | CmsPageRow | CmsResourceRow;
type Fields = Partial<CmsPageRow & CmsResourceRow>;
interface Props {
  kind: Kind;
  initial?: RecordData;
  path?: string;
  adminToken: string;
  onBack: () => void;
  onSaved: (msg: string) => void;
}
function tagList(tags = '') {
  const seen = new Set<string>();
  return tags
    .split(',')
    .map((t) => t.trim())
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
export function ContentForm({ kind, initial, path, adminToken, onBack, onSaved }: Props) {
  const main = kind === 'main',
    post = kind === 'article',
    page = kind === 'page';
  const [form, setForm] = useState<Fields>(
    initial ?? { placement: 'hidden', author_name: 'FlexHire Team', category: 'Guides' },
  );
  const [customSlug, setCustomSlug] = useState(!!initial);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pane, setPane] = useState('Details');
  const slug = customSlug ? toSlug(form.slug || '') : toSlug(form.title || '');
  const url = main ? path! : (post ? '/blog/' : '/p/') + slug;
  const tags = tagList(form.tags);
  const stats = estimateReadStats(form.content ?? '');
  const set = (patch: Fields) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    setError('');
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const field = (key: keyof Fields, label: string, max: number, rows = 0, placeholder = '') => {
    const props = {
      value: String(form[key] ?? ''),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        set({ [key]: e.target.value }),
      maxLength: max,
      placeholder,
    };
    return (
      <label className="cm-field">
        <span>{label}</span>
        {rows ? <textarea {...props} rows={rows} /> : <input {...props} />}
      </label>
    );
  };
  async function save(action: 'draft' | 'publish' | 'restore' | 'delete') {
    if (busy) return;
    const publish = action === 'publish';
    const reject = (message: string, tab = 'Details') => {
      setPane(tab);
      setError(message);
    };
    if (action === 'delete' || action === 'restore') {
      if (
        !confirm(
          action === 'delete'
            ? 'Permanently delete “' + form.title + '”?'
            : 'Restore the original page text and SEO? This removes the published edits and any saved draft.',
        )
      )
        return;
    } else {
      if (!form.title?.trim() || (!main && !slug))
        return reject('Enter a title and a valid URL slug.');
      if (publish && !main && !form.content?.trim() && !(page && form.link_url?.trim()))
        return reject(
          post
            ? 'Paste the post content before publishing.'
            : 'Add page content or a link before publishing.',
        );
      if (page && form.link_url && !isSafeUrl(form.link_url.trim(), true, false))
        return reject('Enter a valid link or clear the link field.', 'Settings');
      if (post && form.cover_image && !isSafeUrl(form.cover_image.trim(), false, false))
        return reject('Enter a valid cover image URL.', 'Settings');
      if (
        !main &&
        initial &&
        form.is_published &&
        (!publish || url !== path) &&
        !confirm(
          !publish
            ? 'Move this item to drafts? Its public link will stop working.'
            : 'Changing the slug will break the old link. Continue?',
        )
      )
        return;
    }
    setBusy(true);
    setError('');
    try {
      const resource = post ? 'resources' : 'pages';
      const endpoint = main
        ? '/api/admin/main-pages'
        : '/api/admin/' + resource + (form.id ? '/' + encodeURIComponent(form.id) : '');
      const data = main
        ? { ...form, path, action }
        : {
            ...form,
            slug,
            tags: tags.join(', '),
            is_published: publish,
            read_time: form.read_time?.trim() || stats.readTime,
            sort_order: Number(form.sort_order) || 0,
          };
      await apiFetch(endpoint, {
        method: action === 'delete' ? 'DELETE' : initial ? 'PUT' : 'POST',
        tokenOverride: adminToken,
        ...(action !== 'delete' && { body: JSON.stringify(data) }),
      });
      setDirty(false);
      onSaved(
        action === 'delete'
          ? 'Item deleted.'
          : action === 'restore'
            ? 'Original page restored.'
            : publish
              ? 'Published changes to ' + url + '.'
              : 'Draft saved.' + (main ? ' The live page is unchanged.' : ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save changes.');
      setBusy(false);
    }
  }
  const name = post ? 'blog post' : page ? 'custom page' : 'main page';
  return (
    <>
      <button
        className="cm-back"
        disabled={busy}
        onClick={() => {
          if (!dirty || confirm('Discard your unsaved changes?')) onBack();
        }}
      >
        <ArrowLeft />
        Back to library
      </button>
      <div className="cm-header">
        <div>
          <h2>
            {initial ? 'Edit' : 'Add'} {name}
          </h2>
          <code>{url}</code>
        </div>
        <button
          className="r1-btn-secondary"
          aria-pressed={preview}
          onClick={() => setPreview(!preview)}
        >
          <Eye />
          {preview ? 'Close preview' : 'Preview'}
        </button>
      </div>
      {preview && (
        <section className="cm-panel cm-preview">
          <h3>{form.title || 'Untitled'}</h3>
          <p>{form.summary}</p>
          {post && form.cover_image && isSafeUrl(form.cover_image, false, false) && (
            <img src={form.cover_image} alt="" referrerPolicy="no-referrer" />
          )}
          {main ? (
            <p className="whitespace-pre-line">{form.content}</p>
          ) : (
            <RichContent source={form.content || ''} />
          )}
        </section>
      )}
      <div className="cm-grid">
        <fieldset disabled={busy} className="cm-panel">
          <nav className="cm-tabs" aria-label="Form sections">
            {['Details', ...(!main ? ['Settings'] : []), 'On-page SEO'].map((tab) => (
              <button key={tab} aria-pressed={tab === pane} onClick={() => setPane(tab)}>
                {tab}
              </button>
            ))}
          </nav>
          {pane === 'Details' && (
            <>
              {field(
                'title',
                main ? 'Page heading' : 'Title',
                main ? 120 : 255,
                0,
                post ? 'Post title' : 'Page title',
              )}
              {!main && (
                <div>
                  <label className="cm-field">
                    URL slug
                    <input
                      value={customSlug ? form.slug || '' : slug}
                      maxLength={80}
                      onChange={(e) => {
                        setCustomSlug(true);
                        set({ slug: e.target.value });
                      }}
                      onBlur={() => {
                        if (customSlug) set({ slug });
                      }}
                    />
                  </label>
                  <button
                    className="cm-back"
                    onClick={() => {
                      setCustomSlug(false);
                      set({ slug: '' });
                    }}
                  >
                    Generate from title
                  </button>
                </div>
              )}
              {page
                ? null
                : field('summary', post ? 'Short summary' : 'Introduction', main ? 500 : 2000, 3)}
              {field(
                'content',
                post
                  ? 'Post content'
                  : page
                    ? 'Page content'
                    : path === '/about'
                      ? 'Our story'
                      : 'Additional text',
                main ? 12000 : 500000,
                main ? 7 : 11,
                'Paste your content here',
              )}
              <small>
                {main
                  ? 'Only the text fields change. Page layout and interactive features stay in place.'
                  : stats.words +
                    ' words · ' +
                    stats.readTime +
                    ' · Plain text and Markdown supported.'}
              </small>
              {!main && (
                <>
                  <div>
                    {field('tags', 'Tags', 1000, 0, 'Hiring, Interviews, Careers')}
                    <small>Separate tags with commas.</small>
                    <div className="cm-tags">
                      {tags.map((t) => (
                        <button
                          key={t}
                          aria-label={'Remove ' + t}
                          onClick={() => set({ tags: tags.filter((v) => v !== t).join(', ') })}
                        >
                          {t}
                          <X />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          )}
          {pane === 'Settings' && (
            <>
              {post ? (
                <>
                  {field('category', 'Category', 64)}
                  {field('author_name', 'Author', 128)}
                  {field('author_role', 'Author role', 128)}
                  {field('read_time', 'Reading time', 64, 0, stats.readTime)}
                  {field('cover_image', 'Cover image URL', 2048, 0, 'https://')}
                </>
              ) : (
                <>
                  <label className="cm-field">
                    Navigation placement
                    <select
                      value={form.placement}
                      onChange={(e) => set({ placement: e.target.value })}
                    >
                      <option value="hidden">Direct link only</option>
                      <option value="header">Header</option>
                      <option value="footer">Footer</option>
                      <option value="both">Header and footer</option>
                    </select>
                  </label>
                  {field('link_url', 'Destination link', 2048, 0, 'https:// or /pricing')}
                  <small>Leave page content empty to send visitors straight to this link.</small>
                </>
              )}
              <label className="cm-field">
                Display order
                <input
                  type="number"
                  value={form.sort_order ?? 0}
                  onChange={(e) => set({ sort_order: Number(e.target.value) })}
                />
              </label>
            </>
          )}
          {pane === 'On-page SEO' && (
            <>
              {field('seo_title', 'SEO title', 120, 0, form.title)}
              <small>{(form.seo_title || '').length} / 120 characters</small>
              {field('seo_description', 'Meta description', 320, 4, form.summary)}
              <small>{(form.seo_description || '').length} / 320 characters</small>
              <label className="cm-check">
                <input
                  type="checkbox"
                  checked={!!form.noindex}
                  onChange={(e) => set({ noindex: e.target.checked ? 1 : 0 })}
                />
                Exclude from search results and sitemap
              </label>
              <div className="cm-serp">
                <small>Search preview</small>
                <code>www.flexhire.live{url}</code>
                <strong>{form.seo_title || form.title || 'Page title'}</strong>
                <p>
                  {form.seo_description ||
                    form.summary ||
                    'Add a description to preview your search snippet.'}
                </p>
              </div>
            </>
          )}
        </fieldset>
        <aside className="cm-panel">
          <h3>Publishing</h3>
          <p>
            {main
              ? 'Save a draft to keep your edits private. Publish to change this page for everyone.'
              : form.is_published
                ? 'This item is live. Moving it to drafts will take it offline.'
                : 'Drafts are visible only in the admin panel.'}
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="r1-btn-primary" disabled={busy} onClick={() => save('publish')}>
            <Save />
            {busy ? 'Saving…' : form.is_published || main ? 'Publish changes' : 'Publish'}
          </button>
          <button className="r1-btn-secondary" disabled={busy} onClick={() => save('draft')}>
            {!main && form.is_published ? 'Move to drafts' : 'Save draft'}
          </button>
          {initial && (
            <button
              className="cm-back cm-delete"
              disabled={busy}
              onClick={() => save(main ? 'restore' : 'delete')}
            >
              <Trash2 />
              {main ? 'Restore default page' : 'Delete ' + name}
            </button>
          )}
        </aside>
      </div>
    </>
  );
}
