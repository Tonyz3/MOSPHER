import type { MetadataRoute } from 'next';
import { ASSET_META } from '@/lib/content/assets';
import { site } from '@/lib/content/site';
import { topics } from '@/lib/content/topics';
import { getEventSummaries } from '@/lib/events/public';
import { getPublishedStories } from '@/lib/publishing/public';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [stories, events] = await Promise.all([
    getPublishedStories(),
    getEventSummaries(),
  ]);
  const staticRoutes = [
    { path: '/', priority: 1 },
    { path: '/discover', priority: 0.9 },
    { path: '/news', priority: 0.9 },
    { path: '/markets', priority: 0.9 },
    { path: '/events', priority: 0.8 },
    { path: '/creators', priority: 0.7 },
    { path: '/pricing', priority: 0.8 },
    { path: '/about', priority: 0.6 },
    { path: '/standards', priority: 0.6 },
    { path: '/contact', priority: 0.5 },
    { path: '/legal/terms', priority: 0.2 },
    { path: '/legal/privacy', priority: 0.2 },
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: `${site.url}${route.path}`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: route.priority,
    })),
    ...stories.map((story) => ({
      url: `${site.url}/news/${story.slug}`,
      lastModified: new Date(story.updatedAt ?? story.publishedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...events.map((event) => ({
      url: `${site.url}/events/${event.slug}`,
      lastModified: new Date(event.updatedAt),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
    ...topics.map((topic) => ({
      url: `${site.url}/topic/${topic.slug}`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
    ...ASSET_META.map((asset) => ({
      url: `${site.url}/markets/${asset.symbol.toLowerCase()}`,
      lastModified: now,
      changeFrequency: 'hourly' as const,
      priority: 0.7,
    })),
  ];
}
