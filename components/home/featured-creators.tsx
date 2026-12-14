import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { formatDate } from '@/lib/format';
import type { CreatorPublicProfile } from '@/lib/publishing/types';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'MO';

/**
 * Public creator discovery. Profiles come from the same directory the creator
 * pages use; there are no follower counts, token holdings or paid rankings.
 */
export function FeaturedCreators({ creators }: { creators: CreatorPublicProfile[] }) {
  if (creators.length === 0) {
    return (
      <div className="border border-line bg-panel/30 p-6">
        <p className="font-display text-xl text-paper">No public profiles are featured yet.</p>
        <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
          The creator directory lists every contributor with published work. A profile appears here
          only when it is public and selected by the desk; there is no paid or follower-based
          placement.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 md:grid-cols-3">
      {creators.map((creator, index) => (
        <article
          key={creator.username}
          className="group flex flex-col border-b border-r border-line bg-ink p-5 transition-colors hover:bg-ink-raised sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[11px] tracking-[0.08em] text-paper-dim">
              {initials(creator.displayName)}
            </span>
            <span className="font-mono text-[9px] tracking-[0.16em] text-faint">
              {String(index + 1).padStart(2, '0')}
            </span>
          </div>

          <h3 className="mt-4 text-[15px] font-medium text-paper">
            <Link href={`/creators/${creator.username}`} className="transition-colors hover:text-signal">
              {creator.displayName}
            </Link>
          </h3>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-signal">
            {creator.expertise ?? (creator.role === 'editor' ? 'Editor' : 'Contributor')}
          </p>
          <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-muted">{creator.bio}</p>

          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
            {[
              { term: 'Reports', value: String(creator.publishedCount).padStart(2, '0') },
              { term: 'Sources', value: String(creator.sourceCount).padStart(2, '0') },
              {
                term: 'Latest',
                value: creator.latestPublishedAt ? formatDate(creator.latestPublishedAt) : '—',
              },
            ].map((stat) => (
              <div key={stat.term}>
                <dt className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {stat.term}
                </dt>
                <dd className="tnum mt-1 font-mono text-[12px] text-paper-dim">{stat.value}</dd>
              </div>
            ))}
          </dl>

          <Link
            href={`/creators/${creator.username}`}
            className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-paper-dim transition-colors hover:text-signal"
          >
            Public profile
            <ArrowUpRight size={12} className="text-faint" />
          </Link>
        </article>
      ))}
    </div>
  );
}
