import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireProfile } from '@/lib/publishing/auth';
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
      httpOnly: true,
      sameSite: 'lax',
      // Local development is served over plain HTTP, like the session cookie.
      // Deploy behind HTTPS and set Secure there before production use.
      secure: false,
      path: '/',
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
