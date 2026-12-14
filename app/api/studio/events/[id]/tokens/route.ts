import { NextResponse } from 'next/server';
import { attachEventToken, detachEventToken } from '@/lib/events/repository';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import { resolveMint } from '@/lib/solana/mint';

export const runtime = 'nodejs';

/**
 * Attaches an existing SPL mint to an event. The client sends only the mint
 * address; metadata and decimals are resolved from the chain here. The token is
 * presented as community-associated context, never as an endorsement or a
 * signal of event verification.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = (await readJson(request)) as { mint?: unknown };
    const mint = typeof payload.mint === 'string' ? payload.mint.trim() : '';
    if (!mint) {
      throw new PublishingError('VALIDATION', 'Enter an SPL token mint address.', 422, {
        mint: 'Mint address is required.',
      });
    }
    const token = await resolveMint(mint);
    const event = await attachEventToken(id, {
      mint: token.mint,
      ...(token.symbol ? { symbol: token.symbol } : {}),
      ...(token.name ? { name: token.name } : {}),
      decimals: token.decimals,
      program: token.program,
      metadataSource: token.metadataSource,
      cluster: token.cluster,
      verifiedAt: token.resolvedAt,
    });
    return NextResponse.json({ event, token }, { status: 201, headers: noStore });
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
    const event = await detachEventToken(id, mint);
    return NextResponse.json({ event }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
