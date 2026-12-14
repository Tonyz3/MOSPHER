import { site } from '@/lib/content/site';
import { getPublishedStories } from '@/lib/publishing/public';

export const dynamic = 'force-dynamic';

/**
 * Public RSS 2.0 feed for published reporting.
 *
 * The corpus is the same published-only projection the wire and sitemap use, so
 * drafts, archived records and retracted work never enter the feed. The header
 * and footer already advertise `/rss.xml`; this route makes that link real.
 */
const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export async function GET() {
  const stories = await getPublishedStories();
  const items = stories
    .filter((story) => story.verification !== 'retracted')
    .slice(0, 50)
    .map((story) => {
      const url = `${site.url}/news/${story.slug}`;
      return [
        '    <item>',
        `      <title>${escapeXml(story.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <pubDate>${new Date(story.publishedAt).toUTCString()}</pubDate>`,
        `      <description>${escapeXml(story.dek)}</description>`,
        `      <category>${escapeXml(story.category)}</category>`,
        `      <author>${escapeXml(site.email)} (${escapeXml(story.author.name)})</author>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(site.name)} — ${escapeXml(site.tagline)}</title>`,
    `    <link>${escapeXml(site.url)}</link>`,
    `    <description>${escapeXml(site.description)}</description>`,
    '    <language>en-gb</language>',
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${site.url}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
