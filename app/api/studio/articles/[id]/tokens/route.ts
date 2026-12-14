import { NextResponse } from 'next/server';
import { coinGeckoIdMatchesMint } from '@/lib/coingecko';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { requireProfile } from '@/lib/publishing/auth';
import { attachArticleToken, detachArticleToken } from '@/lib/publishing/articles';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import { resolveMint } from '@/lib/solana/mint';

export const runtime = 'nodejs';

/**
 * Attaches an existing SPL mint to a story. The client sends the mint and,
 * optionally, a CoinGecko id. Metadata and decimals are resolved from the chain
 * here; the CoinGecko id is persisted only after CoinGecko confirms it maps to
 * the same Solana mint. The token is presented as community-associated context,
 * never as an endorsement.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const profile = await requireProfile();
    assertRateLimit(request, 'token-attach', 20, 60_000, profile.id);
    const payload = (await readJson(request)) as { mint?: unknown; coingeckoId?: unknown };
    const mint = typeof payload.mint === 'string' ? payload.mint.trim() : '';
    if (!mint) {
      throw new PublishingError('VALIDATION', 'Enter an SPL token mint address.', 422, {
        mint: 'Mint address is required.',
      });
    }
    const token = await resolveMint(mint);

    const suppliedId =
      typeof payload.coingeckoId === 'string' ? payload.coingeckoId.trim().slice(0, 128) : '';
    const coingeckoId =
      suppliedId && (await coinGeckoIdMatchesMint(suppliedId, token.mint))
        ? suppliedId
        : undefined;
    if (suppliedId && !coingeckoId) {
      // A stale or mismatched id is dropped rather than failing the attach.
      console.warn('Ignoring CoinGecko id that does not map to the attached mint');
    }

    const article = await attachArticleToken(id, {
      mint: token.mint,
      ...(token.symbol ? { symbol: token.symbol } : {}),
      ...(token.name ? { name: token.name } : {}),
      ...(coingeckoId ? { coingeckoId } : {}),
      decimals: token.decimals,
      program: token.program,
      metadataSource: token.metadataSource,
      cluster: token.cluster,
      verifiedAt: token.resolvedAt,
    });
    return NextResponse.json({ article, token, coingeckoId: coingeckoId ?? null }, {
      status: 201,
      headers: noStore,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = (await readJson(request)) as { mint?: unknown };
    const mint = typeof payload.mint === 'string' ? payload.mint.trim() : '';
    if (!isPublicKeyString(mint)) {
      throw new PublishingError('VALIDATION', 'Enter a valid SPL token mint address.', 422, {
        mint: 'Not a valid mint address.',
      });
    }
    const article = await detachArticleToken(id, mint);
    return NextResponse.json({ article }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
