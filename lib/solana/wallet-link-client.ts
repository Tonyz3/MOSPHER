'use client';

/**
 * Browser side of the wallet-ownership proof.
 *
 * The server issues an account-bound challenge and verifies the Ed25519
 * signature before writing `profiles.wallet_address`. These helpers only move
 * the public address and the signature; no key material is involved.
 */

type ChallengeResponse = { message?: string; error?: string };

const readError = async (response: Response, fallback: string): Promise<string> => {
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  return payload.error ?? fallback;
};

export const linkWalletOwnership = async (input: {
  address: string;
  signMessage: (message: string) => Promise<string>;
}): Promise<void> => {
  const challengeResponse = await fetch('/api/solana/wallet/challenge', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ walletAddress: input.address }),
  });
  const challenge = (await challengeResponse.json().catch(() => ({}))) as ChallengeResponse;
  if (!challengeResponse.ok || !challenge.message) {
    throw new Error(challenge.error ?? 'Could not create a wallet challenge.');
  }

  const signature = await input.signMessage(challenge.message);

  const linkResponse = await fetch('/api/solana/wallet/link', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ walletAddress: input.address, signature }),
  });
  if (!linkResponse.ok) {
    throw new Error(await readError(linkResponse, 'Could not link the wallet.'));
  }
};

export const unlinkWalletOwnership = async (): Promise<void> => {
  const response = await fetch('/api/solana/wallet/link', { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(await readError(response, 'Could not unlink the wallet.'));
  }
};
