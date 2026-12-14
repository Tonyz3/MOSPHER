import { events } from '@/lib/content/events';
import { stories } from '@/lib/content/stories';
import { site } from '@/lib/content/site';
import { ASSET_META } from '@/lib/content/assets';

export type SearchEntry = {
  id: string;
  title: string;
  description: string;
  href: string;
  kind: 'Story' | 'Event' | 'Asset' | 'Page';
  meta?: string;
};

const pages: SearchEntry[] = [
  ...site.nav.map((item) => ({
    id: `page-${item.href}`,
    title: item.label,
    description: `${item.label} on MOSPHER`,
    href: item.href,
    kind: 'Page' as const,
  })),
  {
    id: 'page-standards',
    title: 'Editorial standards',
    description: 'Verification labels, corrections policy and sponsorship rules.',
    href: '/standards',
    kind: 'Page',
  },
  {
    id: 'page-studio',
    title: 'Creator Studio',
    description: 'Draft, verify and publish with on-chain payouts.',
    href: '/studio',
    kind: 'Page',
  },
  {
    id: 'page-about',
    title: 'About MOSPHER',
    description: 'Why the publication exists and how it is built.',
    href: '/about',
    kind: 'Page',
  },
];

export const searchIndex: SearchEntry[] = [
  ...stories.map((story) => ({
    id: `story-${story.slug}`,
    title: story.title,
    description: story.dek,
    href: `/news/${story.slug}`,
    kind: 'Story' as const,
    meta: story.category,
  })),
  ...events.map((event) => ({
    id: `event-${event.slug}`,
    title: event.title,
    description: event.summary,
    href: `/events/${event.slug}`,
    kind: 'Event' as const,
    meta: `${event.sourceCount} sources`,
  })),
  ...ASSET_META.map((asset) => ({
    id: `asset-${asset.symbol}`,
    title: `${asset.name} (${asset.symbol})`,
    description: asset.about,
    href: `/markets/${asset.symbol.toLowerCase()}`,
    kind: 'Asset' as const,
    meta: asset.chain,
  })),
  ...pages,
];
