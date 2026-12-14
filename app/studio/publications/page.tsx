import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PenLine } from 'lucide-react';
import { PublicationList, type PublicationRow } from '@/components/studio/publication-list';
import { Button } from '@/components/ui/button';
import { getCreatorAnalytics } from '@/lib/publishing/analytics';
import { listMyArticles } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import type { ArticleStatus } from '@/lib/publishing/types';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Publications',
  path: '/studio/publications',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const statuses: ArticleStatus[] = [
  'draft',
  'pending_review',
  'published',
  'rejected',
  'archived',
  'removed',
];

export default async function StudioPublicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/publications');

  const [{ status }, articles, analytics] = await Promise.all([
    searchParams,
    listMyArticles(),
    getCreatorAnalytics(),
  ]);
  const initialStatus =
    status && statuses.includes(status as ArticleStatus)
      ? (status as ArticleStatus)
      : 'all';

  const views = new Map(analytics.articles.map((entry) => [entry.articleId, entry.views]));
  const rows: PublicationRow[] = articles.map((article) => ({
    id: article.id,
    slug: article.slug,
    title: article.title,
    dek: article.dek,
    category: article.category,
    publicationType: article.publicationType,
    status: article.status,
    verification: article.verification,
    tags: article.tags,
    updatedAt: article.updatedAt,
    ...(article.publishedAt ? { publishedAt: article.publishedAt } : {}),
    sources: article.sources.length,
    assets: article.assets.length,
    words: article.body.trim() ? article.body.trim().split(/\s+/).length : 0,
    views: views.get(article.id) ?? 0,
    ...(article.reviewNote ? { reviewNote: article.reviewNote } : {}),
  }));

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <span className="text-signal">Publications</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            Every version, one desk.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Search, filter and sort your work. Drafts and rejected submissions can be deleted;
            published records are archived rather than erased.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button href="/studio/analytics" variant="outline">
            Analytics
          </Button>
          <Button href="/studio/new" variant="signal">
            <PenLine size={14} /> New story
          </Button>
        </div>
      </div>

      <PublicationList rows={rows} initialStatus={initialStatus} />
    </div>
  );
}
