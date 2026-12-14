import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireProfile } from '@/lib/publishing/auth';
import { sessionCookieOptions } from '@/lib/publishing/cookies';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { issueWalletChallenge, WALLET_CHALLENGE_COOKIE } from '@/lib/solana/wallet';

export const runtime = 'nodejs';

/**
 * Issues an account-bound, wallet-bound challenge. The challenge cookie is
 * HMAC-signed; the message is what the wallet signs. No transaction is
 * authorised by this signature.
 */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile();
    assertRateLimit(request, 'wallet-challenge', 10, 60_000, profile.id);
    const payload = (await readJson(request)) as { walletAddress?: unknown };
    const walletAddress =
      typeof payload.walletAddress === 'string' ? payload.walletAddress.trim() : '';

    const challenge = issueWalletChallenge({
      userId: profile.id,
      walletAddress,
      host: request.headers.get('host') ?? 'localhost',
    });

    const store = await cookies();
    store.set(WALLET_CHALLENGE_COOKIE, challenge.token, {
      ...sessionCookieOptions(),
      maxAge: 10 * 60,
    });

    return NextResponse.json(
      { message: challenge.message, expiresAt: challenge.expiresAt },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
