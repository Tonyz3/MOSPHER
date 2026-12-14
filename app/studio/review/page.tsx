import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { formatRelative } from '@/lib/format';
import { listPendingReview } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Review queue',
  path: '/studio/review',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function StudioReviewPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/review');
  if (profile.role !== 'editor') redirect('/studio');

  const queue = await listPendingReview();

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <span className="text-signal">Review queue</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            The editor&apos;s desk.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Submissions arrive here after a creator completes the publication checklist. Approve,
            reject or request changes with dated feedback. You cannot review your own work.
          </p>
        </div>
        <span className="rounded-full border border-signal/30 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-signal">
          {queue.length} waiting
        </span>
      </div>

      <div className="mt-6 border border-line">
        {queue.length === 0 ? (
          <div className="px-4 py-14 text-center">
            <p className="font-display text-2xl text-paper">The queue is clear.</p>
            <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
              Nothing is waiting for an editorial decision. New submissions appear here
              automatically.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {queue.map((article) => (
              <li key={article.id} className="px-4 py-4 hover:bg-panel/30">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-signal/40 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-signal">
                        In review
                      </span>
                      <VerificationBadge status={article.verification} withTooltip={false} />
                      <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        {article.category} · {article.readMinutes} min
                      </span>
                    </div>
                    <Link
                      href={`/studio/review/${article.id}`}
                      className="mt-2 block font-display text-[1.25rem] leading-snug text-paper hover:text-signal"
                    >
                      {article.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 max-w-3xl text-[11.5px] leading-relaxed text-muted">
                      {article.dek}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                      <span>By {article.author.displayName} · @{article.author.username}</span>
                      <span>·</span>
                      <span>{article.sources.length} sources</span>
                      <span>·</span>
                      <span>{article.assets.length} assets</span>
                      <span>·</span>
                      <span>
                        Submitted{' '}
                        {formatRelative(article.submittedAt ?? article.updatedAt)}
                      </span>
                    </div>
                  </div>
                  <Link
                    href={`/studio/review/${article.id}`}
                    className="btn btn-outline h-8 px-2.5 text-[10px]"
                  >
                    Open <ArrowUpRight size={11} />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
