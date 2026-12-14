import { NextResponse } from 'next/server';
import { recordPublicationView } from '@/lib/publishing/analytics';
import { getPublishedArticleBySlug } from '@/lib/publishing/articles';
import { noStore } from '@/lib/publishing/http';

export const runtime = 'nodejs';

/**
 * Public view beacon. Only published slugs are accepted, automated user agents
 * are ignored, and the stored value is a salted daily hash. The response is
 * intentionally identical for duplicates so the endpoint cannot be used to
 * probe reading history.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const article = await getPublishedArticleBySlug(slug);
    if (!article) return new NextResponse(null, { status: 204, headers: noStore });
    await recordPublicationView({ id: article.id, slug: article.slug }, request);
  } catch {
    // View tracking must never break the reading experience.
  }
  return new NextResponse(null, { status: 204, headers: noStore });
}
