import {
  createHmac,
  createPublicKey,
  randomBytes,
  timingSafeEqual,
  verify as verifyEd25519,
} from 'node:crypto';
import { PublishingError } from '@/lib/publishing/errors';
import {
  decodeBase58Strict,
  encodeBase58,
  isPublicKeyString,
  isSignatureString,
} from '@/lib/solana/base58';

const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const DER_ED25519_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export const WALLET_CHALLENGE_COOKIE = 'mospher_wallet_challenge';

/**
 * Wallet ownership proof.
 *
 * A wallet address on its own is a claim, not proof. Linking a wallet requires
 * the holder to sign a server-issued, account-bound challenge. The challenge is
 * stored in an HMAC-signed httpOnly cookie, so the browser cannot edit the
 * account, wallet or expiry it is proving.
 */

const processFallbackSecret = randomBytes(32).toString('hex');

const challengeSecret = () =>
  process.env.SOLANA_WALLET_SECRET?.trim() || processFallbackSecret;

export const walletChallengeSecretConfigured = () =>
  Boolean(process.env.SOLANA_WALLET_SECRET?.trim());

type ChallengePayload = {
  userId: string;
  walletAddress: string;
  nonce: string;
  host: string;
  issuedAt: number;
  expiresAt: number;
};

const sign = (value: string) =>
  createHmac('sha256', challengeSecret()).update(value).digest('base64url');

const hmacMatches = (left: string, right: string) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

const challengeMessage = (payload: ChallengePayload) =>
  [
    'MOSPHER wallet link',
    '',
    `Domain: ${payload.host}`,
    `Account: ${payload.userId}`,
    `Wallet: ${payload.walletAddress}`,
    `Nonce: ${payload.nonce}`,
    `Issued: ${new Date(payload.issuedAt).toISOString()}`,
    `Expires: ${new Date(payload.expiresAt).toISOString()}`,
    '',
    'Signing proves you control this wallet. It does not authorise a transaction.',
  ].join('\n');

export const issueWalletChallenge = (input: {
  userId: string;
  walletAddress: string;
  host: string;
}) => {
  if (!isPublicKeyString(input.walletAddress)) {
    throw new PublishingError('VALIDATION', 'Connect a valid Solana wallet address.', 422, {
      walletAddress: 'Not a valid Solana address.',
    });
  }
  const now = Date.now();
  const payload: ChallengePayload = {
    userId: input.userId,
    walletAddress: input.walletAddress,
    nonce: randomBytes(16).toString('hex'),
    host: input.host.slice(0, 120),
    issuedAt: now,
    expiresAt: now + CHALLENGE_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const token = `${encoded}.${sign(encoded)}`;
  return {
    token,
    message: challengeMessage(payload),
    expiresAt: new Date(payload.expiresAt).toISOString(),
  };
};

export type VerifiedWalletChallenge = {
  message: string;
  userId: string;
  walletAddress: string;
  nonce: string;
  expiresAt: number;
};

export const verifyWalletChallenge = (
  token: string,
  expected: { userId: string; walletAddress: string },
): VerifiedWalletChallenge => {
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature || !hmacMatches(signature, sign(encoded))) {
    throw new PublishingError('VALIDATION', 'The wallet challenge is invalid. Request a new one.');
  }

  let payload: ChallengePayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ChallengePayload;
  } catch {
    throw new PublishingError('VALIDATION', 'The wallet challenge is invalid. Request a new one.');
  }

  if (payload.expiresAt < Date.now()) {
    throw new PublishingError('VALIDATION', 'The wallet challenge expired. Request a new one.');
  }
  if (payload.userId !== expected.userId) {
    throw new PublishingError('FORBIDDEN', 'The wallet challenge belongs to another account.');
  }
  if (payload.walletAddress !== expected.walletAddress) {
    throw new PublishingError('VALIDATION', 'The connected wallet does not match the challenge.');
  }
  return {
    message: challengeMessage(payload),
    userId: payload.userId,
    walletAddress: payload.walletAddress,
    nonce: payload.nonce,
    expiresAt: payload.expiresAt,
  };
};

export const verifyWalletChallengeToken = (
  token: string,
  expected: { userId: string; walletAddress: string },
): string => verifyWalletChallenge(token, expected).message;

/**
 * Verifies an Ed25519 signature over the exact UTF-8 challenge message.
 * Node's crypto module verifies Ed25519 without a native Solana dependency.
 */
export const verifyWalletSignature = (input: {
  message: string;
  signature: string;
  walletAddress: string;
}): boolean => {
  if (!isPublicKeyString(input.walletAddress) || !isSignatureString(input.signature)) {
    return false;
  }
  try {
    const publicKey = decodeBase58Strict(input.walletAddress, 32);
    const signature = decodeBase58Strict(input.signature, 64);
    const key = createPublicKey({
      key: Buffer.concat([DER_ED25519_PREFIX, Buffer.from(publicKey)]),
      format: 'der',
      type: 'spki',
    });
    return verifyEd25519(null, Buffer.from(input.message, 'utf8'), key, Buffer.from(signature));
  } catch {
    return false;
  }
};

export const bytesToBase58 = (bytes: Uint8Array) => encodeBase58(bytes);
