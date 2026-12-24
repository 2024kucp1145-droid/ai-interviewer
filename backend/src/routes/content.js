import { termsFeed, privacyFooter } from '../privacy/termsFeed.js';
import { pageTheme } from './pageTheme.js';
import { adminStore } from '../db/adminStore.js';
import { getEffectiveSiteConfig } from '../services/platform/platformConfigService.js';
import {
  escapeHtml,
  isSafeHttpOrRelativeUrl,
  renderCmsContentToHtml,
} from '../services/security/htmlSanitizer.js';

export function registerContentRoutes(app) {
  // Public Website Control Config (Brand, Banner, Maintenance Mode, Auth Flags, Published Links)
  app.get('/api/site/config', async (req, res) => {
    try {
      res.json({ success: true, ...getEffectiveSiteConfig() });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Public Custom Page API + Branded HTML Viewer (/p/:slug)
  app.get('/api/pages/:slug', async (req, res) => {
    try {
      const slug = String(req.params.slug || '')
        .trim()
        .toLowerCase();
      const page = await adminStore.get(
        'SELECT * FROM site_pages WHERE slug = ? AND is_published = 1',
        slug,
      );
      if (!page) return res.status(404).json({ error: 'Page not found' });
      res.json({ success: true, page });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── Public Blog & Editorial Resources API ────────────────────────────────────
  app.get('/api/resources', async (req, res) => {
    try {
      const q = String(req.query?.q || '')
        .trim()
        .toLowerCase();
      const cat = String(req.query?.category || '').trim();

      let sql = `
      SELECT id, slug, title, summary, category, author_name, author_role,
             read_time, cover_image, tags, views_count, created_at, updated_at
      FROM resources
      WHERE is_published = 1
    `;
      const params = [];

      if (q) {
        sql += ' AND (LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(tags) LIKE ?)';
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      if (cat && cat.toLowerCase() !== 'all') {
        sql += ' AND LOWER(category) = ?';
        params.push(cat.toLowerCase());
      }

      sql += ' ORDER BY sort_order ASC, created_at DESC';
      const articles = await adminStore.all(sql, ...params);

      // Also get categories with counts
      const categories = await adminStore.all(`
      SELECT category, COUNT(*) as count
      FROM resources
      WHERE is_published = 1
      GROUP BY category
      ORDER BY count DESC
    `);

      res.json({ success: true, articles, categories });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/resources/:slug', async (req, res) => {
    try {
      const slug = String(req.params.slug || '')
        .trim()
        .toLowerCase();
      const article = await adminStore.get(
        `
      SELECT * FROM resources WHERE LOWER(slug) = ? AND is_published = 1
    `,
        slug,
      );

      if (!article) return res.status(404).json({ error: 'Article not found' });

      // Increment view count asynchronously
      try {
        await adminStore.run(
          'UPDATE resources SET views_count = views_count + 1 WHERE id = ?',
          article.id,
        );
        article.views_count = (article.views_count || 0) + 1;
      } catch (_) {}

      // Fetch related articles in same or other categories
      const related = await adminStore.all(
        `
      SELECT id, slug, title, summary, category, author_name, read_time, cover_image, created_at
      FROM resources
      WHERE is_published = 1 AND id != ?
      ORDER BY CASE WHEN category = ? THEN 0 ELSE 1 END, created_at DESC
      LIMIT 3
    `,
        article.id,
        article.category,
      );

      res.json({ success: true, article, related });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Clean friendly URL redirect: /blog/:slug -> /blog.html?slug=:slug
  app.get('/blog/:slug', async (req, res) => {
    const slug = encodeURIComponent(String(req.params.slug || '').trim());
    res.redirect(`/blog.html?slug=${slug}`);
  });

  app.get('/p/:slug', async (req, res) => {
    try {
      const slug = String(req.params.slug || '')
        .trim()
        .toLowerCase();
      const page = await adminStore.get(
        'SELECT * FROM site_pages WHERE slug = ? AND is_published = 1',
        slug,
      );
      if (!page) {
        return res.status(404).type('html')
          .send(`<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found</title><style>${pageTheme}</style>
${termsFeed}
</head>
<body><h2>Page not found</h2><p><a href="/">Return Home</a></p>${privacyFooter}</body></html>`);
      }
      if (
        page.link_url &&
        !String(page.content || '').trim() &&
        isSafeHttpOrRelativeUrl(page.link_url, { allowMailto: true, allowHash: false })
      ) {
        return res.redirect(page.link_url);
      }
      const siteCfg = getEffectiveSiteConfig();
      const safeLinkUrl =
        page.link_url &&
        isSafeHttpOrRelativeUrl(page.link_url, { allowMailto: true, allowHash: false })
          ? page.link_url
          : '';
      const bodyHtml = renderCmsContentToHtml(page.content);
      res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(page.seo_title || page.title + ' | ' + siteCfg.brandName)}</title>
<meta name="description" content="${escapeHtml(page.seo_description || page.title)}">
<meta name="robots" content="${Number(page.noindex) === 1 ? 'noindex, nofollow' : 'index, follow'}">
<style>${pageTheme}
  *{box-sizing:border-box;}
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;padding:2rem 1rem;line-height:1.65;}
  .wrap{max-width:860px;margin:0 auto;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:2rem 2.25rem;}
  .top{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);padding-bottom:1rem;margin-bottom:1.5rem;gap:1rem;flex-wrap:wrap;}
  .btn{display:inline-flex;align-items:center;gap:.4rem;padding:.55rem 1rem;border-radius:999px;background:var(--accent);color:var(--btn-ink);text-decoration:none;font-size:.85rem;font-weight:600;}
  .r1-rich-content h1{font-size:clamp(1.9rem,4vw,2.6rem);line-height:1.1;margin:1.25rem 0 .75rem;}
  .r1-rich-content h2{font-size:clamp(1.45rem,3vw,1.95rem);line-height:1.18;margin:1.25rem 0 .6rem;}
  .r1-rich-content h3{font-size:1.22rem;margin:1.1rem 0 .45rem;}
  .r1-rich-content p{margin:.75rem 0;}
  .r1-rich-content a{color:var(--accent);}
  .r1-rich-content ul,.r1-rich-content ol{margin:.85rem 0;padding-inline-start:1.5rem;}
  .r1-rich-content blockquote{margin:1rem 0;padding:.75rem 1rem;border-left:3px solid var(--accent);background:var(--subtle);border-radius:0 10px 10px 0;}
  .r1-rich-content pre{margin:1rem 0;padding:1rem;overflow-x:auto;border-radius:10px;border:1px solid var(--border);background:var(--subtle);font-family:ui-monospace,monospace;font-size:.86rem;}
  .r1-rich-content code{font-family:ui-monospace,monospace;font-size:.88em;padding:.12rem .35rem;border-radius:4px;background:var(--subtle);}
  .r1-rich-content img{max-width:100%;height:auto;border-radius:12px;}
  .r1-rich-content table{width:100%;border-collapse:collapse;margin:1.25rem 0;}
  .r1-rich-content th,.r1-rich-content td{border:1px solid var(--border);padding:.6rem .8rem;text-align:left;}
  .r1-rich-content th{background:var(--subtle);}
  .r1-rich-content details{margin:.85rem 0;padding:.8rem 1rem;border:1px solid var(--border);border-radius:10px;}
  .r1-rich-content summary{cursor:pointer;font-weight:600;}
</style>
${termsFeed}
</head><body><div class="wrap">
<div class="top"><div><div style="font-size:.75rem;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.05em;">${escapeHtml(siteCfg.brandName)}</div><h1 style="margin:.2rem 0 0;font-size:1.7rem;">${escapeHtml(page.title)}</h1></div><a class="btn" href="/">Back to Home</a></div>
<div class="r1-rich-content">${bodyHtml || '<p style="color:var(--muted);">No content added yet.</p>'}</div>
${safeLinkUrl ? `<p style="margin-top:1.75rem;"><a class="btn" href="${escapeHtml(safeLinkUrl)}" target="_blank" rel="noopener noreferrer">Open Action Link</a></p>` : ''}
${privacyFooter}</div></body></html>`);
    } catch (err) {
      res.status(500).send(err.message);
    }
  });
}
