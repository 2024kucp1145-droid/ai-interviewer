export interface CmsResourceRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  author_name?: string;
  author_role?: string;
  read_time?: string;
  cover_image?: string;
  tags?: string;
  seo_title?: string;
  seo_description?: string;
  noindex?: number;
  is_published: number;
  views_count?: number;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
}

export interface CmsPageRow {
  id: string;
  slug: string;
  title: string;
  content?: string;
  placement: string;
  tags?: string;
  seo_title?: string;
  seo_description?: string;
  noindex?: number;
  is_published: number;
  link_url: string;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
}

export function toSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function estimateReadStats(rawContent: string): {
  words: number;
  chars: number;
  readTime: string;
} {
  const plain = rawContent
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = plain ? plain.split(' ').length : 0;
  const mins = Math.max(1, Math.ceil(words / 200));
  return {
    words,
    chars: rawContent.length,
    readTime: `${mins} min read`,
  };
}
