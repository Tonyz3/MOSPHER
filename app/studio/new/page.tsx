import { notFound, redirect } from 'next/navigation';
import { StoryEditor } from '@/components/studio/story-editor';
import { getMyArticle } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { publishingBackend } from '@/lib/publishing/config';
import { publicSolanaConfig } from '@/lib/solana/config';
import { buildMetadata } from '@/lib/seo';
import type { Article } from '@/lib/publishing/types';

export const metadata = buildMetadata({
  title: 'Story editor',
  path: '/studio/new',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function NewStoryPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string }>;
}) {
  const { draft } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/new');
  let article: Article | undefined;

  if (draft) {
    try {
      article = await getMyArticle(draft);
    } catch {
      notFound();
    }
  }

  return (
    <StoryEditor
      article={article}
      backend={publishingBackend()}
      solanaConfig={publicSolanaConfig()}
    />
  );
}
