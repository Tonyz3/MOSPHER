import type { Metadata } from 'next';
import { site } from '@/lib/content/site';

type PageMeta = {
  title?: string;
  description?: string;
  path?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  authors?: string[];
  noIndex?: boolean;
};

export const buildMetadata = ({
  title,
  description = site.description,
  path = '/',
  type = 'website',
  publishedTime,
  authors,
  noIndex,
}: PageMeta = {}): Metadata => {
  const fullTitle = title ? `${title} — ${site.name}` : `${site.name} — ${site.tagline}`;
  const url = `${site.url}${path}`;

  return {
    // Plain titles pick up the root template (`%s — MOSPHER`). The untitled
    // homepage must opt out so the name is not appended twice.
    title: title ?? { absolute: fullTitle },
    description,
    alternates: { canonical: url },
    robots: noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: site.name,
      locale: 'en_GB',
      type,
      ...(publishedTime ? { publishedTime } : {}),
      ...(authors ? { authors } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
    },
  };
};
