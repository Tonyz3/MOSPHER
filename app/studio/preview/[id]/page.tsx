import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { formatDateTime } from '@/lib/format';
import { getMyArticle } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { initialsOf, parseArticleBody } from '@/lib/publishing/validation';
import type { Article } from '@/lib/publishing/types';
import { publicationTypeLabels } from '@/lib/publishing/types';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Publication preview',
  path: '/studio/preview',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const statusLabel: Record<Article['status'], string> = {
  draft: 'Draft',
  pending_review: 'In review',
  published: 'Published',
  rejected: 'Rejected',
  archived: 'Archived',
  removed: 'Removed',
};

function Body({ article }: { article: Article }) {
  return parseArticleBody(article.body).map((block, index) => {
    if (block.type === 'h2') {
      return (
        <h2 key={index} className="mt-8 font-display text-2xl leading-tight text-paper">
          {block.text}
        </h2>
      );
    }
    if (block.type === 'quote') {
      return (
        <blockquote
          key={index}
          className="mt-5 border-l-2 border-signal/60 pl-4 font-display text-[1.25rem] leading-snug text-paper"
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
        <ul key={index} className="mt-4 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-paper-dim">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={index} className="mt-4 text-[15px] leading-[1.75] text-paper-dim">
        {block.text}
      </p>
    );
  });
}

export default async function StudioPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio');

  const { id } = await params;
  let article: Article;
  try {
    article = await getMyArticle(id);
  } catch {
    notFound();
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-signal/35 bg-signal/[0.05] px-4 py-3">
        <div>
          <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-signal">
            Studio preview · {statusLabel[article.status]}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            This is how the publication will read. It is not public while it is a draft or in
            review.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/studio/new?draft=${article.id}`}
            className="inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal hover:text-paper"
          >
            <ArrowLeft size={11} /> Back to editor
          </Link>
          {article.status === 'published' && (
            <Link
              href={`/news/${article.slug}`}
              className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint hover:text-paper"
            >
              Public page ↗
            </Link>
          )}
        </div>
      </div>

      <article className="mx-auto mt-8 max-w-[760px]">
        {article.featuredImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.featuredImageUrl}
            alt=""
            className="mb-6 aspect-[16/9] w-full border border-line object-cover"
          />
        )}
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
          {publicationTypeLabels[article.publicationType]} · {article.category}
        </p>
        <h1 className="mt-3 font-display text-[clamp(2rem,4vw,3.1rem)] leading-[1.02] text-paper">
          {article.title}
        </h1>
        <p className="mt-4 border-b border-line pb-5 font-display text-[1.15rem] leading-snug text-muted">
          {article.dek}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[10px] tracking-[0.08em] text-paper-dim">
              {initialsOf(article.author.displayName)}
            </span>
            <div>
              <p className="text-[11.5px] text-paper">{article.author.displayName}</p>
              <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                @{article.author.username} · {article.author.role}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            <VerificationBadge status={article.verification} withTooltip={false} />
            <span>{article.readMinutes} min read</span>
            {article.publishedAt && <span>{formatDateTime(article.publishedAt)}</span>}
          </div>
        </div>

        {article.status === 'rejected' && article.reviewNote && (
          <p className="mt-5 border border-down/35 bg-down/5 px-4 py-3 text-[11.5px] leading-relaxed text-down">
            Editor feedback: {article.reviewNote}
          </p>
        )}

        <div className="mt-7">
          <Body article={article} />
        </div>

        {article.tags.length > 0 && (
          <p className="mt-8 flex flex-wrap gap-2 border-t border-line pt-4 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            {article.tags.map((tag) => (
              <span key={tag} className="rounded-xs border border-line px-1.5 py-0.5">
                {tag}
              </span>
            ))}
          </p>
        )}

        {article.sources.length > 0 && (
          <section className="mt-8 border-t border-line pt-4">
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
        )}

        {article.authorNotes && (
          <section className="mt-8 border border-line bg-panel/30 p-4">
            <h2 className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
              Private author notes
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-[11.5px] leading-relaxed text-paper-dim">
              {article.authorNotes}
            </p>
          </section>
        )}
      </article>
    </div>
  );
}
