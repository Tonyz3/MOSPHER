import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Mail, ShieldCheck } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { CopyButton } from '@/components/ui/copy-button';
import { Delta } from '@/components/ui/delta';
import { Sparkline } from '@/components/ui/sparkline';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { ReaderTokenPanel } from '@/components/solana/reader-token-panel';
import { StoryMini, SponsorshipLabel } from '@/components/site/story-card';
import { StoryVisual } from '@/components/site/story-visual';
import { ViewTracker } from '@/components/site/view-tracker';
import { getEventsForStory } from '@/lib/events/public';
import { stories } from '@/lib/content/stories';
import { site } from '@/lib/content/site';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';
import { getMarketSnapshot } from '@/lib/markets';
import { getRelatedStories, getStoryBySlug } from '@/lib/publishing/public';
import { buildMetadata } from '@/lib/seo';
import { verificationMeta } from '@/lib/verification';
import type { StoryBlock } from '@/lib/types';

/**
 * Published stories can arrive from Postgres (or the local development store)
 * at any time, so the route renders on demand. The fixture archive remains as
 * the seed content and still gets a build-time path for every known slug.
 */
export const dynamic = 'force-dynamic';
export const dynamicParams = true;

export function generateStaticParams() {
  return stories.map((story) => ({ slug: story.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = await getStoryBySlug(slug);
  if (!story) return buildMetadata({ title: 'Story not found', path: `/news/${slug}`, noIndex: true });

  return buildMetadata({
    title: story.title,
    description: story.dek,
    path: `/news/${story.slug}`,
    type: 'article',
    publishedTime: story.publishedAt,
    authors: [story.author.name],
  });
}

function Block({ block }: { block: StoryBlock }) {
  switch (block.type) {
    case 'h2':
      return <h2>{block.text}</h2>;
    case 'quote':
      return (
        <blockquote>
          {block.text}
          {block.attribution && (
            <cite className="mt-3 block font-mono text-[10px] uppercase not-italic tracking-[0.12em] text-faint">
              — {block.attribution}
            </cite>
          )}
        </blockquote>
      );
    case 'list':
      return (
        <ul>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case 'callout':
      return (
        <aside className="border-l-2 border-signal/60 bg-panel/50 px-4 py-3.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">{block.title}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{block.text}</p>
        </aside>
      );
    default:
      return <p>{block.text}</p>;
  }
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = await getStoryBySlug(slug);
  if (!story) notFound();

  const [snapshot, related, storyEvents] = await Promise.all([
    getMarketSnapshot(),
    getRelatedStories(story),
    getEventsForStory(story),
  ]);
  const event = storyEvents[0];
  const assets = snapshot.assets.filter((asset) => story.assets.includes(asset.symbol));
  const verification = verificationMeta[story.verification];
  const shareUrl = `${site.url}/news/${story.slug}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: story.title,
    description: story.dek,
    datePublished: story.publishedAt,
    dateModified: story.updatedAt ?? story.publishedAt,
    author: { '@type': 'Person', name: story.author.name },
    publisher: { '@type': 'Organization', name: site.name, url: site.url },
    mainEntityOfPage: shareUrl,
    articleSection: story.category,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ViewTracker slug={story.slug} />

      <article>
        <header className="border-b border-line">
          <div className="shell py-9 lg:py-12">
            <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
              <Link href="/news" className="inline-flex items-center gap-1.5 transition-colors hover:text-paper">
                <ArrowLeft size={11} /> The Wire
              </Link>
              <span>/</span>
              <span className="text-signal">{story.category}</span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <VerificationBadge status={story.verification} />
                  <SponsorshipLabel story={story} />
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                    {formatDate(story.publishedAt)}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                    {story.readMinutes} min read
                  </span>
                  {story.developing && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
                      <span className="h-1 w-1 animate-blink rounded-full bg-signal" />
                      Developing
                    </span>
                  )}
                </div>

                <h1 className="mt-4 font-display text-[clamp(2.2rem,5.2vw,4rem)] leading-[0.98] tracking-[-0.02em] text-paper">
                  {story.title}
                </h1>
                <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">{story.dek}</p>

                <div className="mt-6 flex flex-wrap items-center gap-5">
                  <Link
                    href={`/creators/${story.author.handle}`}
                    className="group flex items-center gap-2.5"
                  >
                    <Avatar author={story.author} size="md" />
                    <div>
                      <p className="text-[12px] text-paper group-hover:text-signal">
                        {story.author.name}
                      </p>
                      <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                        {story.author.role} · view profile
                      </p>
                    </div>
                  </Link>
                  <span className="hidden h-6 w-px bg-line sm:block" />
                  <CopyButton value={shareUrl} label="Copy link" />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 lg:justify-end">
                {story.assets.map((symbol) => (
                  <Link key={symbol} href={`/markets/${symbol.toLowerCase()}`} className="chip">
                    {symbol}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </header>

        <div className="shell grid grid-cols-1 gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_310px] lg:py-14">
          <div className="min-w-0">
            {story.retraction && (
              <div className="mb-6 border border-down/45 bg-down/5 px-4 py-3.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-down">
                  Retracted {formatDate(story.retraction.date)}
                </p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-paper-dim">
                  {story.retraction.reason}
                </p>
              </div>
            )}

            <StoryVisual
              slug={story.slug}
              category={story.category}
              className="aspect-[16/8] w-full"
            />

            <div className="article-body mx-auto mt-9 max-w-[68ch]">
              {story.blocks.map((block, index) => (
                <Block key={`${block.type}-${index}`} block={block} />
              ))}
            </div>

            {story.corrections && story.corrections.length > 0 && (
              <section
                aria-labelledby="corrections-heading"
                className="mx-auto mt-12 max-w-[68ch] border border-signal/30 bg-signal-soft/40 px-4 py-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2
                    id="corrections-heading"
                    className="font-mono text-[10px] uppercase tracking-[0.16em] text-signal"
                  >
                    Correction history
                  </h2>
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                    {story.corrections.length} {story.corrections.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <ol className="mt-3 divide-y divide-signal/20 border-t border-signal/20">
                  {story.corrections.map((correction, index) => (
                    <li key={`${correction.date}-${index}`} className="py-3">
                      <time
                        dateTime={correction.date}
                        className="font-mono text-[9px] uppercase tracking-[0.12em] text-signal"
                      >
                        {formatDateTime(correction.date)}
                      </time>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-paper-dim">
                        {correction.note}
                      </p>
                    </li>
                  ))}
                </ol>
                <p className="mt-2 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
                  Original wording is preserved in the publication record. The correction log is
                  permanent.
                </p>
              </section>
            )}

            <section aria-labelledby="sources-heading" className="mx-auto mt-12 max-w-[68ch] border-t border-line pt-6">
              <div className="flex items-center justify-between">
                <h2 id="sources-heading" className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper">
                  Sources
                </h2>
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                  {story.sources.length} cited
                </span>
              </div>
              <ol className="mt-4 divide-y divide-line border-y border-line">
                {story.sources.map((source, index) => (
                  <li key={`${source.title}-${index}`} className="flex gap-3 py-3">
                    <span className="font-mono text-[9px] text-faint">{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      {source.url ? (
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="text-[12px] text-paper-dim underline decoration-line-strong underline-offset-2 transition-colors hover:text-signal"
                        >
                          {source.title}
                        </a>
                      ) : (
                        <p className="text-[12px] text-paper-dim">{source.title}</p>
                      )}
                      <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                        {source.publisher}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[10px] leading-relaxed text-faint">
                Source titles are listed without links where the underlying material is not public.
                Verification reflects the record at publication, not an endorsement of any asset.
              </p>
            </section>

            <div className="mx-auto mt-10 flex max-w-[68ch] flex-col gap-4 border border-line bg-panel/30 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Avatar author={story.author} size="lg" />
                <div>
                  <p className="text-[13px] text-paper">{story.author.name}</p>
                  <p className="text-[11px] text-muted">{story.author.role} · MOSPHER</p>
                </div>
              </div>
              <a
                href={`mailto:${site.email}?subject=${encodeURIComponent(`Correction: ${story.title}`)}`}
                className="inline-flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted transition-colors hover:text-signal"
              >
                <Mail size={12} /> Report a correction
              </a>
            </div>

            <section aria-labelledby="related-heading" className="mt-14 border-t border-line pt-8">
              <div className="flex items-center justify-between">
                <h2 id="related-heading" className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  Follow the thread
                </h2>
                <Link href="/news" className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint hover:text-signal">
                  All stories ↗
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-3">
                {related.map((item) => (
                  <div key={item.slug} className="border-t border-line sm:border-t-0">
                    <StoryMini story={item} />
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="border border-line bg-panel/30 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck size={13} className="text-signal" />
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
                  {verification.label}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">{verification.description}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Published</p>
                  <p className="mt-1 font-mono text-[9px] text-paper-dim">{formatDateTime(story.publishedAt)}</p>
                </div>
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Sources</p>
                  <p className="mt-1 font-mono text-[9px] text-paper-dim">{story.sources.length} independent</p>
                </div>
              </div>
            </div>

            {assets.length > 0 && (
              <div className="border border-line">
                <div className="border-b border-line px-4 py-2.5">
                  <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Assets in this story</h2>
                </div>
                <ul className="divide-y divide-line">
                  {assets.map((asset) => (
                    <li key={asset.id}>
                      <Link
                        href={`/markets/${asset.symbol.toLowerCase()}`}
                        className="group flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div>
                          <p className="text-[12px] text-paper group-hover:text-signal">{asset.symbol}</p>
                          <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">{asset.name}</p>
                        </div>
                        <div className="text-right">
                          <p className="tnum font-mono text-[11px] text-paper">
                            {formatCurrency(asset.price, asset.price >= 100 ? 0 : 3)}
                          </p>
                          <Delta value={asset.change24h} size="xs" />
                        </div>
                        <Sparkline
                          data={asset.sparkline}
                          positive={asset.change24h >= 0}
                          width={44}
                          height={20}
                          area={false}
                          className="hidden shrink-0 sm:block"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="border-t border-line px-4 py-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {snapshot.mode === 'live' ? 'Live · CoinGecko' : 'Sample values'}
                </p>
              </div>
            )}

            {story.tokens && story.tokens.length > 0 && (
              <ReaderTokenPanel tokens={story.tokens} />
            )}

            {event && (
              <div className="border border-line bg-panel/30 p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">Linked event</p>
                <Link href={`/events/${event.slug}`} className="mt-2 block font-display text-[1.2rem] leading-snug text-paper hover:text-signal">
                  {event.title}
                </Link>
                <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {event.state} · {event.timeline.length} entries
                </p>
                <Link href={`/events/${event.slug}`} className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-paper">
                  Open timeline <ArrowUpRight size={12} />
                </Link>
              </div>
            )}

            <div className="border border-line p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">The Sunday brief</p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                One email with the week’s reporting, market context and corrections.
              </p>
              <Link href="/signup" className="btn btn-primary mt-3 w-full">
                Subscribe free
              </Link>
            </div>
          </aside>
        </div>
      </article>
    </>
  );
}
