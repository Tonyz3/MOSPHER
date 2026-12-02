import { stories } from '@/lib/content/stories';
import { site } from '@/lib/content/site';

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export const dynamic = 'force-static';

export function GET() {
  const sorted = [...stories].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
  const lastBuild = sorted[0]?.publishedAt ?? new Date().toISOString();

  const items = sorted
    .map(
      (story) => `    <item>
      <title>${escapeXml(story.title)}</title>
      <link>${site.url}/news/${story.slug}</link>
      <guid isPermaLink="true">${site.url}/news/${story.slug}</guid>
      <pubDate>${new Date(story.publishedAt).toUTCString()}</pubDate>
      <category>${escapeXml(story.category)}</category>
      <description>${escapeXml(story.dek)}</description>
    </item>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${site.name} — ${site.tagline}</title>
    <link>${site.url}</link>
    <description>${escapeXml(site.description)}</description>
    <language>en-GB</language>
    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>
    <atom:link href="${site.url}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
