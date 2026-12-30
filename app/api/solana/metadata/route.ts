import { NextResponse } from 'next/server';
import { requireProfile } from '@/lib/publishing/auth';
import { getMyArticle } from '@/lib/publishing/articles';
import { supabaseServiceClient } from '@/lib/publishing/supabase';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore } from '@/lib/publishing/http';
import { hostTokenMetadata, TOKEN_METADATA_BUCKET } from '@/lib/solana/token-metadata-hosting';
import { site } from '@/lib/content/site';
import { validateMetadataUri } from '@/lib/solana/metadata-uri';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const text = (value: FormDataEntryValue | null) => typeof value === 'string' ? value.trim() : '';

/** Authenticated, service-role-only token logo and metadata hosting. */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile();
    assertRateLimit(request, 'token-metadata', 10, 60_000, profile.id);
    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (Number.isFinite(contentLength) && contentLength > 5 * 1024 * 1024 + 64 * 1024) {
      throw new PublishingError('VALIDATION', 'The token metadata upload is larger than 5 MB.', 413);
    }
    const form = await request.formData();
    const name = text(form.get('name'));
    const symbol = text(form.get('symbol'));
    const description = text(form.get('description'));
    const publicationId = text(form.get('publicationId'));
    const file = form.get('image');
    if (file !== null && !(file instanceof File)) {
      throw new PublishingError('VALIDATION', 'The token logo upload is invalid.', 422);
    }
    if (!file && !publicationId) {
      throw new PublishingError('VALIDATION', 'Upload a token logo or choose a publication cover image.', 422);
    }

    const publicOrigin = site.url.startsWith('https://') ? site.url.replace(/\/$/, '') : 'https://mospher.news';
    let publication: { title: string; url: string } | undefined;
    let imageUrl: string | undefined;
    if (publicationId) {
      const article = await getMyArticle(publicationId);
      publication = {
        title: article.title,
        url: `${publicOrigin}/news/${article.slug}`,
      };
      imageUrl = article.featuredImageUrl;
    }
    const storage = supabaseServiceClient().storage.from(TOKEN_METADATA_BUCKET);
    const result = await hostTokenMetadata({
      name,
      symbol,
      description,
      externalUrl: publicOrigin,
      ...(publication ? { publication } : {}),
      ...(file ? { imageFile: file } : { imageUrl }),
    }, storage);
    const verified = await validateMetadataUri({ uri: result.metadataUri, name, symbol }, { requireApplicationJson: true });
    if (!verified.ok) throw new PublishingError('VALIDATION', verified.blockers.join(' '), 422);

    return NextResponse.json({ ...result }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
