import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight, Info } from 'lucide-react';
import { EditorialPickManager } from '@/components/studio/editorial-pick-manager';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { getPublishedStories } from '@/lib/publishing/public';
import { listEditorialPicks } from '@/lib/discovery/editorial';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Editorial picks',
  description: 'Curate the human-selected layer of the MOSPHER discovery board.',
  path: '/studio/editorial',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function StudioEditorialPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/editorial');
  if (profile.role !== 'editor') redirect('/studio');

  const [editorial, stories] = await Promise.all([
    listEditorialPicks(),
    getPublishedStories(),
  ]);

  const candidates = stories
    .filter((story) => !story.sponsored && story.verification !== 'retracted')
    .map((story) => ({
      slug: story.slug,
      title: story.title,
      category: story.category,
      publishedAt: story.publishedAt,
    }));

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
              Editorial admin
            </p>
            <h1 className="mt-2 font-display text-[clamp(2rem,4vw,2.9rem)] leading-none text-paper">
              Editorial picks
            </h1>
            <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
              A separate, human-selected layer on the discovery board. Picks never alter
              verification, never publish anything and never enter the algorithmic trending score.
            </p>
          </div>
          <Link
            href="/discover"
            target="_blank"
            className="inline-flex items-center gap-1.5 text-[12px] text-paper hover:text-signal"
          >
            Public discovery board <ArrowUpRight size={13} className="text-signal" />
          </Link>
        </div>

        <div className="mt-5 flex items-start gap-2 border border-line bg-panel/30 px-4 py-3 text-[11.5px] leading-relaxed text-muted">
          <Info size={13} className="mt-0.5 shrink-0 text-signal" />
          <span>
            Rules enforced by the server: editor role required on every request, published stories
            only, sponsored and retracted stories rejected, notes limited to 280 characters and
            positions bounded to 0–999.
          </span>
        </div>

        <div className="mt-7">
          <EditorialPickManager
            initialPicks={editorial.picks}
            candidates={candidates}
            available={editorial.available}
          />
        </div>
      </div>
    </div>
  );
}
