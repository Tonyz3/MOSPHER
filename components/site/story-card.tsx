import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { StoryVisual } from '@/components/site/story-visual';
import { formatRelative } from '@/lib/format';
import type { Story } from '@/lib/types';

export function AssetChips({ symbols, className = '' }: { symbols: string[]; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`.trim()}>
      {symbols.map((symbol) => (
        <Link
          key={symbol}
          href={`/markets/${symbol.toLowerCase()}`}
          className="relative z-10 rounded-xs border border-line px-1.5 py-0.5 font-mono text-[9px] tracking-[0.1em] text-muted transition-colors hover:border-signal/50 hover:text-signal"
        >
          {symbol}
        </Link>
      ))}
    </span>
  );
}

export function SponsorshipLabel({ story, className = '' }: { story: Story; className?: string }) {
  if (!story.sponsored) return null;
  return (
    <span
      className={`inline-flex items-center border border-signal/40 bg-signal/[0.06] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-signal ${className}`.trim()}
    >
      Sponsored
    </span>
  );
}

export function Byline({ story, className = '' }: { story: Story; className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`.trim()}>
      <Avatar author={story.author} size="sm" />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
        <span className="text-paper-dim">{story.author.name}</span>
        <span className="text-faint">·</span>
        <span className="text-faint">{story.author.role}</span>
      </div>
    </div>
  );
}

export function LeadStory({ story }: { story: Story }) {
  return (
    <article className="group relative">
      <StoryVisual
        slug={story.slug}
        category={story.category}
        className="aspect-[16/9] w-full transition-colors duration-300 group-hover:border-line-strong"
      />
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-signal">
          {story.category}
        </span>
        <span className="h-1 w-1 rounded-full bg-line-strong" aria-hidden="true" />
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
          {formatRelative(story.publishedAt)}
        </span>
        <VerificationBadge status={story.verification} />
        <SponsorshipLabel story={story} />
      </div>
      <h3 className="mt-3 max-w-2xl font-display text-[clamp(1.75rem,3.4vw,2.6rem)] leading-[1.03] tracking-[-0.015em] text-paper transition-colors group-hover:text-signal">
        <Link href={`/news/${story.slug}`} className="after:absolute after:inset-0">
          {story.title}
        </Link>
      </h3>
      <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-muted">{story.dek}</p>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex items-center gap-3">
          <Byline story={story} />
          <span className="hidden font-mono text-[10px] text-faint sm:inline">
            {story.readMinutes} min read
          </span>
        </div>
        <AssetChips symbols={story.assets} />
      </div>
    </article>
  );
}

export function StoryRow({ story, index }: { story: Story; index: number }) {
  return (
    <article className="group relative border-b border-line">
      <div className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-[2.5rem_1fr_auto]">
        <span className="pt-1 font-mono text-[10px] tracking-[0.14em] text-faint">
          {String(index + 1).padStart(2, '0')}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
              {story.category}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
              {formatRelative(story.publishedAt)}
            </span>
            <VerificationBadge status={story.verification} withTooltip={false} />
            <SponsorshipLabel story={story} />
          </div>
          <h3 className="mt-2 text-balance font-display text-[1.45rem] leading-[1.12] tracking-[-0.01em] text-paper group-hover:text-signal sm:text-[1.7rem]">
            <Link href={`/news/${story.slug}`} className="after:absolute after:inset-0">
              {story.title}
            </Link>
          </h3>
          <p className="mt-1.5 line-clamp-2 max-w-xl text-[13px] leading-relaxed text-muted">
            {story.dek}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
              {story.author.name}
            </span>
            <span className="text-faint">·</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
              {story.readMinutes} min
            </span>
            <AssetChips symbols={story.assets} className="ml-1" />
          </div>
        </div>
        <ArrowUpRight
          size={17}
          className="hidden self-center text-faint transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal sm:block"
        />
      </div>
    </article>
  );
}

export function StoryMini({ story }: { story: Story }) {
  return (
    <article className="group relative border-b border-line py-4 last:border-0">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
          {story.category}
        </span>
        <span className="font-mono text-[9px] text-faint">{formatRelative(story.publishedAt)}</span>
        <SponsorshipLabel story={story} />
      </div>
      <h3 className="mt-1.5 text-balance font-display text-[1.2rem] leading-[1.25] text-paper group-hover:text-signal">
        <Link href={`/news/${story.slug}`} className="after:absolute after:inset-0">
          {story.title}
        </Link>
      </h3>
      <div className="mt-2 flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
          {story.author.name}
        </span>
        <AssetChips symbols={story.assets.slice(0, 2)} />
      </div>
    </article>
  );
}
