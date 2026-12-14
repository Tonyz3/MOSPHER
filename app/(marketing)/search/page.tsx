import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { SearchResults } from '@/components/discovery/search-results';
import { PageHeader } from '@/components/site/page-header';
import { searchPublic } from '@/lib/discovery/data';
import { parseSearchRequest } from '@/lib/discovery/request';
import { MAX_QUERY_LENGTH } from '@/lib/discovery/search';
import { topics } from '@/lib/content/topics';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Search',
  description:
    'Search every published MOSPHER story, event record, tracked asset, Solana token, creator and desk. Drafts and private notes are never indexed.',
  path: '/search',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const toSearchParams = (input: Record<string, string | string[] | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === 'string') params.set(key, value);
    else if (Array.isArray(value) && value[0]) params.set(key, value[0]);
  }
  return params;
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = toSearchParams(await searchParams);
  const parsed = parseSearchRequest(params);
  const request = {
    ...parsed.request,
    query: parsed.request.query.slice(0, MAX_QUERY_LENGTH),
  };

  const initial = await searchPublic(request);

  return (
    <>
      <PageHeader
        eyebrow="Search"
        index="07"
        title={
          <>
            The record,
            <br />
            <em className="italic text-signal">queryable.</em>
          </>
        }
        description="Every published report, event record, tracked asset, Solana watchlist token, public creator and editorial desk — searchable in one place. Ranking is deterministic and never influenced by price, sponsorship or engagement."
        aside={
          <dl className="grid grid-cols-3 gap-6 border-t border-line pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            {[
              { term: 'Matches', value: initial.total },
              { term: 'Kinds', value: initial.groups.length },
              { term: 'Desks', value: topics.length },
            ].map((stat) => (
              <div key={stat.term}>
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                  {stat.term}
                </dt>
                <dd className="tnum mt-1.5 font-display text-3xl leading-none text-paper">
                  {String(stat.value).padStart(2, '0')}
                </dd>
              </div>
            ))}
          </dl>
        }
      />

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_286px] lg:gap-12 lg:py-14">
        <SearchResults
          initial={initial}
          topics={topics.map((topic) => ({ slug: topic.slug, label: topic.label }))}
        />

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="border border-line bg-panel/30 p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
              What is indexed
            </p>
            <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-muted">
              <li>Published stories, with verification state and source trail.</li>
              <li>Event records, including dated entries and linked reporting.</li>
              <li>CoinGecko-tracked assets and the curated Solana watchlist.</li>
              <li>Public creator profiles and editorial desks.</li>
              <li className="text-faint">
                Never: drafts, review notes, unpublished events or private profile fields.
              </li>
            </ul>
          </div>

          <div className="border border-line p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
              Explore instead
            </p>
            <ul className="mt-3 divide-y divide-line">
              {[
                { label: 'Discovery centre', href: '/discover' },
                { label: 'All stories', href: '/news' },
                { label: 'Market snapshot', href: '/markets' },
                { label: 'Event tracker', href: '/events' },
                { label: 'Creator directory', href: '/creators' },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group flex items-center justify-between gap-2 py-2.5 text-[12px] text-paper-dim transition-colors hover:text-signal"
                  >
                    {link.label}
                    <ArrowUpRight
                      size={12}
                      className="text-faint transition-colors group-hover:text-signal"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-line bg-panel/30 p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
              Ranking note
            </p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Search relevance is based on title, description, desk, tags and source text. Price
              movement and sponsorship never improve a result&apos;s position. Newest-first sorting
              uses publication and update dates only.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
