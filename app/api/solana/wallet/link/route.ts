import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { linkWallet, requireProfile, unlinkWallet } from '@/lib/publishing/auth';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import {
  verifyWalletChallengeToken,
  verifyWalletSignature,
  WALLET_CHALLENGE_COOKIE,
} from '@/lib/solana/wallet';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const profile = await requireProfile();
    const payload = (await readJson(request)) as {
      walletAddress?: unknown;
      signature?: unknown;
    };
    const walletAddress =
      typeof payload.walletAddress === 'string' ? payload.walletAddress.trim() : '';
    const signature = typeof payload.signature === 'string' ? payload.signature.trim() : '';

    if (!isPublicKeyString(walletAddress)) {
      throw new PublishingError('VALIDATION', 'Connect a valid Solana wallet address.', 422, {
        walletAddress: 'Not a valid Solana address.',
      });
    }
    if (!signature) {
      throw new PublishingError('VALIDATION', 'The wallet did not return a signature.', 422, {
        signature: 'Signature missing.',
      });
    }

    const store = await cookies();
    const token = store.get(WALLET_CHALLENGE_COOKIE)?.value;
    if (!token) {
      throw new PublishingError(
        'VALIDATION',
        'The wallet challenge expired or was not requested. Start again.',
        422,
      );
    }

    const message = verifyWalletChallengeToken(token, {
      userId: profile.id,
      walletAddress,
    });
    if (!verifyWalletSignature({ message, signature, walletAddress })) {
      throw new PublishingError(
        'VALIDATION',
        'That signature does not prove ownership of the connected wallet.',
        422,
        { signature: 'Signature verification failed.' },
      );
    }

    const updated = await linkWallet(profile.id, walletAddress, new Date().toISOString());
    store.set(WALLET_CHALLENGE_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 0,
    });

    return NextResponse.json({ profile: updated }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE() {
  try {
    const profile = await requireProfile();
    const updated = await unlinkWallet(profile.id);
    const store = await cookies();
    store.set(WALLET_CHALLENGE_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 0,
    });
    return NextResponse.json({ profile: updated }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
