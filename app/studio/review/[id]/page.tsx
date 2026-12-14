import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ReviewForm } from '@/components/studio/review-form';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { formatDateTime } from '@/lib/format';
import { getArticleForReview } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { initialsOf, parseArticleBody } from '@/lib/publishing/validation';
import type { Article } from '@/lib/publishing/types';
import { publicationTypeLabels } from '@/lib/publishing/types';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Review publication',
  path: '/studio/review',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

function Body({ article }: { article: Article }) {
  return parseArticleBody(article.body).map((block, index) => {
    if (block.type === 'h2') {
      return (
        <h2 key={index} className="mt-7 font-display text-2xl leading-tight text-paper">
          {block.text}
        </h2>
      );
    }
    if (block.type === 'quote') {
      return (
        <blockquote
          key={index}
          className="mt-5 border-l-2 border-signal/60 pl-4 font-display text-[1.2rem] leading-snug text-paper"
        >
          {block.text}
          {block.attribution && (
            <cite className="mt-2 block font-mono text-[9px] uppercase not-italic tracking-[0.12em] text-faint">
              — {block.attribution}
            </cite>
          )}
        </blockquote>
      );
    }
    if (block.type === 'list') {
      return (
        <ul key={index} className="mt-4 list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-paper-dim">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={index} className="mt-4 text-[14px] leading-[1.75] text-paper-dim">
        {block.text}
      </p>
    );
  });
}

export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/review');
  if (profile.role !== 'editor') redirect('/studio');

  const { id } = await params;
  let article: Article;
  try {
    article = await getArticleForReview(id);
  } catch {
    notFound();
  }

  const ownWork = article.author.id === profile.id;

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/studio/review"
          className="inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint hover:text-paper"
        >
          <ArrowLeft size={11} /> Review queue
        </Link>
        <div className="flex items-center gap-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
          <span>Submitted {formatDateTime(article.submittedAt ?? article.updatedAt)}</span>
          <VerificationBadge status={article.verification} withTooltip={false} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <article className="border border-line bg-panel/10 p-5 sm:p-7">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-signal">
            {publicationTypeLabels[article.publicationType]} · {article.category}
          </p>
          <h1 className="mt-2 font-display text-[clamp(1.8rem,3.2vw,2.7rem)] leading-[1.05] text-paper">
            {article.title}
          </h1>
          <p className="mt-3 border-b border-line pb-4 font-display text-[1.1rem] leading-snug text-muted">
            {article.dek}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[10px] tracking-[0.08em] text-paper-dim">
                {initialsOf(article.author.displayName)}
              </span>
              <div>
                <Link
                  href={`/creators/${article.author.username}`}
                  className="text-[11.5px] text-paper hover:text-signal"
                >
                  {article.author.displayName}
                </Link>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  @{article.author.username} · {article.author.expertise ?? 'no declared expertise'}
                </p>
              </div>
            </div>
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              {article.readMinutes} min · {article.sources.length} sources ·{' '}
              {article.assets.length} assets
            </span>
          </div>

          <div className="mt-6">
            <Body article={article} />
          </div>

          {article.tags.length > 0 && (
            <p className="mt-7 flex flex-wrap gap-2 border-t border-line pt-4 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              {article.tags.map((tag) => (
                <span key={tag} className="rounded-xs border border-line px-1.5 py-0.5">
                  {tag}
                </span>
              ))}
            </p>
          )}

          <section className="mt-7 border-t border-line pt-4">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Sources
            </h2>
            <ol className="mt-3 space-y-2">
              {article.sources.map((source, index) => (
                <li key={`${source.publisher}-${index}`} className="text-[11.5px] text-muted">
                  {index + 1}. {source.publisher} — {source.title}
                  {source.url && (
                    <>
                      {' '}
                      <a
                        href={source.url}
                        className="text-signal underline decoration-signal/40 underline-offset-2"
                        rel="noreferrer noopener"
                        target="_blank"
                      >
                        link
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ol>
          </section>

          {article.authorNotes && (
            <section className="mt-7 border border-line bg-panel/30 p-4">
              <h2 className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
                Author notes · private
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-[11.5px] leading-relaxed text-paper-dim">
                {article.authorNotes}
              </p>
            </section>
          )}
        </article>

        <aside className="space-y-4">
          {ownWork ? (
            <section className="border border-signal/35 bg-signal/[0.05] p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
                Your own publication
              </p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                Editors cannot approve or reject their own work. Ask another editor to review this
                submission.
              </p>
            </section>
          ) : (
            <ReviewForm articleId={article.id} />
          )}

          <section className="border border-line p-4">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Checklist
            </h2>
            <ul className="mt-3 space-y-2 text-[11px] text-muted">
              <li>{article.sources.length >= 2 ? '✓' : '✕'} At least two sources</li>
              <li>{article.assets.length >= 1 ? '✓' : '✕'} At least one linked asset</li>
              <li>{article.title.length >= 15 ? '✓' : '✕'} Headline length</li>
              <li>{article.dek.length >= 40 ? '✓' : '✕'} Standfirst length</li>
              <li>{article.body.length >= 300 ? '✓' : '✕'} Body length</li>
            </ul>
          </section>

          {article.reviews.length > 0 && (
            <section className="border border-line">
              <div className="border-b border-line px-4 py-3">
                <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
                  Earlier decisions
                </h2>
              </div>
              <ol className="divide-y divide-line">
                {article.reviews.map((review) => (
                  <li key={review.id} className="px-4 py-3">
                    <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                      {review.decision.replace('_', ' ')}
                    </p>
                    {review.note && (
                      <p className="mt-1 text-[10.5px] leading-relaxed text-paper-dim">
                        {review.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
