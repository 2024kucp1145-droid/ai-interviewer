import { adminStore, writeBatch } from '../../db/adminStore.js';

const paths = ['/', '/about', '/pricing', '/blog', '/careers', '/privacy', '/terms'];
const pageKey = (path, draft) => 'cms.' + (draft ? 'draft' : 'live') + '.' + path;

export function readMainPages(settings, draft = false) {
  const result = {};
  for (const path of paths) {
    const value = settings[pageKey(path, draft)];
    if (!value) continue;
    try {
      result[path] = JSON.parse(value);
    } catch {
      /* Keep the built-in fallback. */
    }
  }
  return result;
}

export async function loadMainPages() {
  const records = await adminStore.all(
    "SELECT key,value FROM platform_settings WHERE key LIKE 'cms.%'",
  );
  const settings = Object.fromEntries(records.map((r) => [r.key, r.value]));
  return { live: readMainPages(settings), drafts: readMainPages(settings, true) };
}

export async function saveMainPage(path, data) {
  if (!paths.includes(path) || !['draft', 'publish', 'restore'].includes(data.action)) return false;
  const draft = data.action === 'draft';
  const remove = (isDraft) => [
    'DELETE FROM platform_settings WHERE key=?',
    [pageKey(path, isDraft)],
  ];
  const steps = [];
  if (!draft) steps.push(remove(true));
  if (data.action === 'restore') steps.push(remove(false));
  else {
    const page = {
      noindex: data.noindex === true || data.noindex === 1 ? 1 : 0,
      updated_at: new Date().toISOString(),
    };
    for (const [key, limit] of Object.entries({
      title: 120,
      summary: 500,
      content: 12000,
      seo_title: 120,
      seo_description: 320,
    })) {
      const value = String(data[key] ?? '').trim();
      if (value.length > limit) return false;
      page[key] = value;
    }
    if (!page.title) return false;
    steps.push([
      `INSERT INTO platform_settings(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP`,
      [pageKey(path, draft), JSON.stringify(page)],
    ]);
  }
  await writeBatch(steps);
  return true;
}
