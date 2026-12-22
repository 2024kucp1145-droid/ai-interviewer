export type CmsTargetType = 'article' | 'page';
export type CmsEditorView = 'visual' | 'split' | 'html' | 'preview';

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
  seo_title?: string;
  seo_description?: string;
  noindex?: number;
  is_published: number;
  link_url: string;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
}

export interface HtmlGuideItem {
  id: string;
  label: string;
  category: string;
  description: string;
  syntax: string;
  insertHtml: string;
}

export interface StarterTemplate {
  id: string;
  target: CmsTargetType | 'both';
  name: string;
  summary: string;
  title: string;
  category?: string;
  content: string;
}

export const FONT_SIZE_PRESETS = [
  { label: '12px · Small', value: '12px' },
  { label: '14px · Caption', value: '14px' },
  { label: '16px · Body', value: '16px' },
  { label: '18px · Lead', value: '18px' },
  { label: '20px · Subhead', value: '20px' },
  { label: '24px · Section', value: '24px' },
  { label: '28px · Title', value: '28px' },
  { label: '32px · H2 Scale', value: '32px' },
  { label: '40px · Display', value: '40px' },
  { label: '48px · Hero', value: '48px' },
  { label: '56px · Poster', value: '56px' },
  { label: '64px · Banner', value: '64px' },
] as const;

export const FONT_FAMILY_PRESETS = [
  { label: 'Default (Wix Text)', value: '' },
  { label: 'Display (Wix Display)', value: "'Wix Madefor Display', sans-serif" },
  { label: 'Monospace (IBM Mono)', value: "'IBM Plex Mono', monospace" },
  { label: 'Editorial Serif', value: 'Georgia, Cambria, serif' },
] as const;

export const LINE_HEIGHT_PRESETS = [
  { label: 'Tight (1.25)', value: '1.25' },
  { label: 'Compact (1.45)', value: '1.45' },
  { label: 'Editorial (1.7)', value: '1.7' },
  { label: 'Airy (2.0)', value: '2.0' },
] as const;

export const COLOR_SWATCHES = [
  { label: 'Forest Green', value: '#146047' },
  { label: 'Warm Apricot', value: '#f59e0b' },
  { label: 'Signal Coral', value: '#ef4444' },
  { label: 'Success Green', value: '#22c55e' },
  { label: 'Mint Green', value: '#b2e3bc' },
  { label: 'Light Ink', value: '#fcf6df' },
  { label: 'Dark Ink', value: '#192f29' },
] as const;

export const HIGHLIGHT_SWATCHES = [
  { label: 'Soft Yellow', value: 'rgba(250, 204, 21, 0.28)' },
  { label: 'Forest Tint', value: 'rgba(31, 135, 95, 0.22)' },
  { label: 'Apricot Tint', value: 'rgba(245, 158, 11, 0.22)' },
  { label: 'Green Tint', value: 'rgba(34, 197, 94, 0.2)' },
  { label: 'Coral Tint', value: 'rgba(239, 68, 68, 0.2)' },
] as const;

export const WORKFLOW_STEPS = [
  {
    step: '1. Pick target & URL slug',
    detail:
      'Choose Blog Article (/blog/:slug) for guides & SEO posts, or Custom Site Page (/p/:slug) for landing/help pages with optional header or footer navigation links.',
  },
  {
    step: '2. Style headings, sizes & layout',
    detail:
      'Use Visual mode for word-processor editing, or Split/HTML mode to customize H1–H4 headings, exact px font sizes, text/background colors, alignment, tables, buttons, and grids.',
  },
  {
    step: '3. Use snippets & live preview',
    detail:
      'Insert ready-made callouts, 2-column grids, comparison tables, or expandable FAQ <details> blocks. Every change updates live in Preview.',
  },
  {
    step: '4. Save draft or publish safely',
    detail:
      'Toggle Published vs Draft anytime. Unsafe scripts or event handlers are stripped automatically while preserving all typography, spacing, colors, images, and layout HTML.',
  },
] as const;

export const HTML_CUSTOMIZATION_GUIDE: HtmlGuideItem[] = [
  {
    id: 'h1',
    label: 'H1 Main Headline',
    category: 'Headings',
    description:
      'Primary section or page headline. Override size or color anytime with inline style.',
    syntax: '<h1 style="font-size: 42px; line-height: 1.1;">Main Page Headline</h1>',
    insertHtml: '<h1 style="font-size: 42px; line-height: 1.1;">Main Page Headline</h1>\n',
  },
  {
    id: 'h2',
    label: 'H2 Section Heading',
    category: 'Headings',
    description: 'Major section divider inside articles and landing pages.',
    syntax: '<h2>Section Heading</h2>',
    insertHtml: '<h2>Section Heading</h2>\n',
  },
  {
    id: 'h3-h4',
    label: 'H3 & H4 Subheadings',
    category: 'Headings',
    description: 'Use H3 and H4 to organize subsections, criteria checklists, or FAQ groups.',
    syntax: '<h3>Subsection Title</h3>\n<h4>Detail Label</h4>',
    insertHtml: '<h3>Subsection Title</h3>\n<h4>Detail Label</h4>\n',
  },
  {
    id: 'font-size',
    label: 'Custom Font Size (px)',
    category: 'Typography',
    description: 'Resize any word or phrase from 10px to 96px using font-size on a <span> or <p>.',
    syntax:
      '<p><span style="font-size: 26px; font-weight: 600;">Large 26px emphasis</span> inside normal text.</p>',
    insertHtml:
      '<p><span style="font-size: 26px; font-weight: 600;">Large 26px emphasis</span> followed by standard 17px body copy.</p>\n',
  },
  {
    id: 'colors',
    label: 'Text Color & Highlight',
    category: 'Colors',
    description: 'Style text foreground color or wrap key phrases in a colored highlight box.',
    syntax:
      '<span style="color: var(--accent); font-weight: 600;">Colored text</span> & <mark style="background-color: rgba(250, 204, 21, 0.28); padding: 2px 6px; border-radius: 4px;">Highlighted</mark>',
    insertHtml:
      '<p><span style="color: var(--accent); font-weight: 600;">Forest green phrase</span> and <mark style="background-color: rgba(250, 204, 21, 0.28); padding: 2px 6px; border-radius: 4px;">highlighted text</mark>.</p>\n',
  },
  {
    id: 'alignment',
    label: 'Center / Right Alignment & Spacing',
    category: 'Layout',
    description: 'Control text-align, line-height, margin, and padding on paragraphs or blocks.',
    syntax:
      '<p style="text-align: center; line-height: 1.8; margin: 20px 0;">Centered hero summary</p>',
    insertHtml:
      '<p style="text-align: center; line-height: 1.8; margin: 20px 0;">Centered introductory paragraph with extra vertical breathing room.</p>\n',
  },
  {
    id: 'cta-button',
    label: 'Pill CTA Button Link',
    category: 'Interactive',
    description: 'Turn any <a> tag into a clickable button linking to signup, pricing, or docs.',
    syntax:
      '<a href="/signup" style="display: inline-block; padding: 11px 22px; border-radius: 999px; background-color: #146047; color: #fffdf6; font-weight: 600; text-decoration: none;">Try 10 Interviews Free</a>',
    insertHtml:
      '<p style="margin: 20px 0;"><a href="/signup" style="display: inline-block; padding: 11px 22px; border-radius: 999px; background-color: #146047; color: #fffdf6; font-weight: 600; text-decoration: none;">Try 10 Interviews Free</a></p>\n',
  },
  {
    id: 'figure-img',
    label: 'Responsive Image + Caption',
    category: 'Media',
    description: 'Embed http/https or /relative images with rounded corners and figcaption.',
    syntax:
      '<figure><img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1200&q=80" alt="Interview setup" style="width: 100%; border-radius: 12px;" /><figcaption>Candidate voice interview workspace</figcaption></figure>',
    insertHtml:
      '<figure style="margin: 20px 0;"><img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1200&q=80" alt="Interview setup" style="width: 100%; max-width: 760px; border-radius: 12px;" /><figcaption>Candidate voice interview workspace</figcaption></figure>\n',
  },
  {
    id: 'callout',
    label: 'Callout Notice Card',
    category: 'Components',
    description: 'Highlight an executive summary, rubric rule, or warning with a bordered panel.',
    syntax:
      '<div style="padding: 16px 20px; border-left: 4px solid var(--accent); background-color: rgba(31, 135, 95, 0.12); border-radius: 8px; margin: 16px 0;"><strong>Key Takeaway:</strong> Always back every score with candidate transcript quotes.</div>',
    insertHtml:
      '<div style="padding: 16px 20px; border-left: 4px solid var(--accent); background-color: rgba(31, 135, 95, 0.12); border-radius: 8px; margin: 16px 0;"><strong>Key Takeaway:</strong> Always back every score with candidate transcript quotes.</div>\n',
  },
  {
    id: 'two-col',
    label: 'Responsive 2-Column Grid',
    category: 'Layout',
    description: 'Side-by-side cards that collapse neatly on mobile using CSS grid.',
    syntax:
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px;">...</div>',
    insertHtml:
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin: 20px 0;">\n  <div style="padding: 16px; border: 1px solid rgba(86, 116, 102, 0.35); border-radius: 12px;"><h3 style="margin-top: 0;">Column One</h3><p style="margin-bottom: 0;">Describe benefit or metric #1.</p></div>\n  <div style="padding: 16px; border: 1px solid rgba(86, 116, 102, 0.35); border-radius: 12px;"><h3 style="margin-top: 0;">Column Two</h3><p style="margin-bottom: 0;">Describe benefit or metric #2.</p></div>\n</div>\n',
  },
  {
    id: 'table',
    label: 'Structured Comparison Table',
    category: 'Components',
    description: 'Responsive table with automatic borders and header styling via .r1-rich-content.',
    syntax:
      '<table><thead><tr><th>Criteria</th><th>Manual</th><th>FlexHire</th></tr></thead><tbody>...</tbody></table>',
    insertHtml:
      '<table>\n  <thead>\n    <tr>\n      <th>Evaluation Area</th>\n      <th>Weight</th>\n      <th>Verification Signal</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>System Design</td>\n      <td>40%</td>\n      <td>Transcript evidence + architecture trade-offs</td>\n    </tr>\n    <tr>\n      <td>Live Coding</td>\n      <td>40%</td>\n      <td>Executed unit tests + complexity analysis</td>\n    </tr>\n  </tbody>\n</table>\n',
  },
  {
    id: 'accordion',
    label: 'Expandable FAQ (<details>)',
    category: 'Interactive',
    description: 'Native accessible accordion needing zero JavaScript.',
    syntax:
      '<details><summary>How is privacy handled?</summary><p>Audio is never saved; transcripts obey DPDP erasure rules.</p></details>',
    insertHtml:
      '<details style="margin: 12px 0;">\n  <summary>How is candidate privacy protected?</summary>\n  <p style="margin-top: 8px; margin-bottom: 0;">Microphone audio stays transient in browser speech/voice transport; recruiters review structured text and candidate erasure deletes all PII immediately.</p>\n</details>\n',
  },
  {
    id: 'stats-banner',
    label: 'KPI / Metric Strip',
    category: 'Components',
    description: 'Oversized metric numbers with smaller captions.',
    syntax:
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px;">...</div>',
    insertHtml:
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin: 20px 0;">\n  <div style="padding: 16px; border: 1px solid rgba(86, 116, 102, 0.3); border-radius: 12px; text-align: center;"><span style="display: block; font-size: 36px; font-weight: 700; color: var(--accent);">15 min</span><span style="font-size: 13px;">Average screen duration</span></div>\n  <div style="padding: 16px; border: 1px solid rgba(86, 116, 102, 0.3); border-radius: 12px; text-align: center;"><span style="display: block; font-size: 36px; font-weight: 700; color: #f59e0b;">100%</span><span style="font-size: 13px;">Quote-backed scores</span></div>\n</div>\n',
  },
];

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'launch-article',
    target: 'article',
    name: 'Feature Release Post',
    category: 'Engineering',
    title: 'Introducing Structured Evidence Scorecards for Technical Hiring',
    summary: 'How quote-linked rubrics remove guesswork from first-round screening.',
    content: `<h1 style="font-size: 40px; line-height: 1.1;">Why Evidence-Backed Screening Changes Hiring Speed</h1>
<p><span style="font-size: 19px;">Engineering managers shouldn&rsquo;t have to gamble on a 4-line summary from a phone call.</span> Every score inside FlexHire pairs rubric percentages with exact transcript quotes and executed code signals.</p>

<div style="padding: 16px 20px; border-left: 4px solid var(--accent); background-color: rgba(31, 135, 95, 0.12); border-radius: 8px; margin: 20px 0;">
  <strong>Core Principle:</strong> The interview report is advisory. Your hiring team makes the final decision.
</div>

<h2>What Changed in Your Workflow</h2>
<ul>
  <li><strong>Instant Rubric Calibration:</strong> Set required skills and weighted cutoffs before sharing an invite link.</li>
  <li><strong>Verified Live Coding:</strong> Run unit test suites in Python, JavaScript, or SQL alongside verbal follow-ups.</li>
  <li><strong>Zero Scheduling Delay:</strong> Candidates finish within your configured expiry window from any modern browser.</li>
</ul>

<blockquote>&ldquo;Cutting calendar ping-pong saved our leads 9 hours per role while raising onsite pass-through quality.&rdquo;</blockquote>

<p style="margin-top: 24px;"><a href="/signup" style="display: inline-block; padding: 11px 22px; border-radius: 999px; background-color: #146047; color: #fffdf6; font-weight: 600; text-decoration: none;">Start with 10 Free Interviews</a></p>`,
  },
  {
    id: 'comparison-guide',
    target: 'article',
    name: 'Technical Comparison Guide',
    category: 'Comparisons',
    title: 'Structured AI Voice Screening vs Traditional Take-Home Tests',
    summary: 'Side-by-side breakdown of completion rate, integrity checks, and hiring signal.',
    content: `<h1>Voice Screening vs Take-Home Projects</h1>
<p>Hiring teams often debate whether to send async take-home assignments or schedule live phone screens. Both approaches carry hidden drop-off and verification costs.</p>

<h2>Side-by-Side Comparison</h2>
<table>
  <thead>
    <tr>
      <th>Dimension</th>
      <th>Async Take-Home</th>
      <th>FlexHire Screen</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Candidate Time Required</td>
      <td>3&ndash;6 hours</td>
      <td><strong>15&ndash;25 minutes</strong></td>
    </tr>
    <tr>
      <td>Follow-Up Depth</td>
      <td>Static code only</td>
      <td>Adaptive probing on candidate answers</td>
    </tr>
    <tr>
      <td>Reviewer Turnaround</td>
      <td>Manual grading (2&ndash;4 days)</td>
      <td><strong>Instant dossier with quotes</strong></td>
    </tr>
  </tbody>
</table>

<h3>Recommended Best Practices</h3>
<ol>
  <li>Keep screening rounds concise (15–30 minutes max).</li>
  <li>Combine one practical problem with architectural follow-up questions.</li>
  <li>Audit borderline scores directly from verbatim candidate quotes.</li>
</ol>`,
  },
  {
    id: 'custom-landing',
    target: 'page',
    name: 'Custom Promo / Program Page',
    title: 'Startup Hiring Accelerator Program',
    summary: 'Custom /p/ landing page with hero typography, metrics grid, FAQ & CTA.',
    content: `<div style="text-align: center; padding: 12px 0 24px;">
  <h1 style="font-size: 48px; line-height: 1.08;">Screen 10x Faster Without Losing Signal</h1>
  <p style="font-size: 19px; max-width: 640px; margin: 14px auto;">Publish custom pages at <code style="font-size: 15px;">/p/your-slug</code> with full typography, cards, and call-to-action links.</p>
  <p style="margin-top: 20px;"><a href="/signup" style="display: inline-block; padding: 12px 24px; border-radius: 999px; background-color: #146047; color: #fffdf6; font-weight: 600; text-decoration: none;">Claim Free Workspace Credits</a></p>
</div>

<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin: 24px 0;">
  <div style="padding: 18px; border: 1px solid rgba(86, 116, 102, 0.35); border-radius: 14px;">
    <h2 style="font-size: 30px; margin-top: 0; color: var(--accent);">10 Free</h2>
    <p style="margin-bottom: 0;">Complete candidate interviews included when your team signs up.</p>
  </div>
  <div style="padding: 18px; border: 1px solid rgba(86, 116, 102, 0.35); border-radius: 14px;">
    <h2 style="font-size: 30px; margin-top: 0; color: #f59e0b;">Zero Audio Saved</h2>
    <p style="margin-bottom: 0;">DPDP-aligned privacy controls with instant candidate PII erasure.</p>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<details>
  <summary>Who qualifies for the startup program?</summary>
  <p style="margin-top: 8px; margin-bottom: 0;">Any new organization registering on FlexHire can launch structured interviews and evidence scorecards immediately.</p>
</details>`,
  },
  {
    id: 'help-policy',
    target: 'both',
    name: 'Structured Policy / Help Doc',
    category: 'Playbooks',
    title: 'Candidate Interview Guidelines & Fairness Charter',
    summary: 'Clear rubric rules, browser compatibility, and privacy guarantees.',
    content: `<h1>Candidate Fairness &amp; Interview Charter</h1>
<p>Every candidate invited through FlexHire deserves clarity on what is evaluated, how long the session lasts, and how their personal information is handled.</p>

<h2>1. Clear Expectations Before Starting</h2>
<p>Before recording consent, candidates see the role title, estimated duration, microphone check, and privacy summary.</p>

<h3>2. Strict Human Review Guarantee</h3>
<p><span style="font-size: 18px;">AI reports never make autonomous rejection decisions.</span> Recruiting teams always review transcript quotes, skill weights, and context before taking action.</p>`,
  },
];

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
