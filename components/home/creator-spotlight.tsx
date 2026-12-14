import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { stories } from '@/lib/content/stories';
import type { CreatorProfile } from '@/lib/types';

export function CreatorSpotlight({ creators }: { creators: CreatorProfile[] }) {
  return (
    <div className="grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 md:grid-cols-3">
      {creators.map((creator, index) => {
        const latest = stories.find((story) => story.slug === creator.latestSlug);
        return (
          <article
            key={creator.handle}
            className="group flex flex-col border-b border-r border-line bg-ink p-5 transition-colors hover:bg-ink-raised sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[11px] tracking-[0.08em] text-paper-dim">
                {creator.initials}
              </span>
              <span className="font-mono text-[9px] tracking-[0.16em] text-faint">
                {String(index + 1).padStart(2, '0')}
              </span>
            </div>

            <h3 className="mt-4 text-[15px] font-medium text-paper">{creator.name}</h3>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-signal">
              {creator.beat}
            </p>
            <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-muted">{creator.bio}</p>

            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
              {[
                { term: 'Verified', value: `${creator.verificationRate}%` },
                { term: 'Reports', value: String(creator.published).padStart(2, '0') },
                { term: 'Sources', value: String(creator.sources).padStart(2, '0') },
              ].map((stat) => (
                <div key={stat.term}>
                  <dt className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    {stat.term}
                  </dt>
                  <dd className="tnum mt-1 font-mono text-[12px] text-paper-dim">{stat.value}</dd>
                </div>
              ))}
            </dl>

            {latest && (
              <Link
                href={`/news/${latest.slug}`}
                className="group mt-4 flex items-start justify-between gap-2 border-t border-line pt-3"
              >
                <span className="line-clamp-2 text-[11.5px] leading-snug text-paper-dim group-hover:text-signal">
                  {latest.title}
                </span>
                <ArrowUpRight
                  size={12}
                  className="mt-0.5 shrink-0 text-faint group-hover:text-signal"
                />
              </Link>
            )}
          </article>
        );
      })}
    </div>
  );
}
