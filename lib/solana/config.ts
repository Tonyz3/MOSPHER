import { PublishingError } from '@/lib/publishing/errors';
import { isPublicKeyString } from '@/lib/solana/base58';
import type {
  FeeSchedule,
  PaymentAsset,
  PublicSolanaConfig,
  SolanaCluster,
} from '@/lib/solana/types';

/**
 * Solana runtime configuration.
 *
 * Everything here is server-side. The browser receives only
 * `publicSolanaConfig()`, which omits RPC credentials and every key.
 */

const DEFAULT_RPC: Record<SolanaCluster, string> = {
  devnet: 'https://api.devnet.solana.com',
  testnet: 'https://api.testnet.solana.com',
  'mainnet-beta': 'https://api.mainnet-beta.solana.com',
};

/**
 * USDC mints. The devnet mint is Circle's widely used test mint; the mainnet
 * mint is the canonical Circle USDC mint. There is no default USDC mint on
 * Solana testnet, so it must be set explicitly rather than silently reusing a
 * devnet address. All values are overridable for a known staging mint.
 */
const USDC_MINT: Record<SolanaCluster, string | null> = {
  devnet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  testnet: null,
  'mainnet-beta': 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
};

/** Genesis hashes identify a cluster independently of its RPC hostname. */
const GENESIS_HASH: Record<SolanaCluster, string> = {
  devnet: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG',
  testnet: '4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY',
  'mainnet-beta': '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
};

const DEFAULT_FEES: Record<PaymentAsset, string> = {
  SOL: '0.01',
  USDC: '5',
};

const DECIMALS: Record<PaymentAsset, number> = {
  SOL: 9,
  USDC: 6,
};

const normaliseCluster = (value: string | undefined): SolanaCluster => {
  const candidate = value?.trim().toLowerCase();
  if (candidate === 'mainnet' || candidate === 'mainnet-beta') return 'mainnet-beta';
  if (candidate === 'testnet') return 'testnet';
  return 'devnet';
};

export const solanaCluster = (): SolanaCluster =>
  normaliseCluster(process.env.SOLANA_CLUSTER);

export const solanaRpcUrl = (): string =>
  process.env.SOLANA_RPC_URL?.trim() || DEFAULT_RPC[solanaCluster()];

export const solanaUsdcMint = (): string =>
  process.env.SOLANA_USDC_MINT?.trim() || USDC_MINT[solanaCluster()] || '';

export const expectedGenesisHash = (cluster = solanaCluster()): string =>
  GENESIS_HASH[cluster];

export const assertGenesisHash = (genesisHash: string, cluster = solanaCluster()) => {
  if (genesisHash !== GENESIS_HASH[cluster]) {
    throw new PublishingError(
      'CONFIGURATION',
      `The configured Solana RPC is not on ${cluster}. Refusing to build or verify a payment until SOLANA_RPC_URL and SOLANA_CLUSTER agree.`,
    );
  }
};

export const solanaTreasuryAddress = (): string | null => {
  const value = process.env.SOLANA_TREASURY_ADDRESS?.trim();
  return value && isPublicKeyString(value) ? value : null;
};

export const solanaFeeRequired = (): boolean =>
  process.env.SOLANA_PUBLICATION_FEE_REQUIRED === 'true';

const DECIMAL_AMOUNT = /^\d+(\.\d+)?$/;

const amountFor = (asset: PaymentAsset): string => {
  const raw =
    asset === 'SOL' ? process.env.SOLANA_FEE_SOL : process.env.SOLANA_FEE_USDC;
  const value = raw?.trim() || DEFAULT_FEES[asset];
  const fraction = value.split('.')[1] ?? '';
  const valid =
    DECIMAL_AMOUNT.test(value) &&
    fraction.length <= DECIMALS[asset] &&
    Number(value) > 0;
  if (valid) return value;

  if (raw?.trim()) {
    console.warn(
      `Ignoring invalid ${asset === 'SOL' ? 'SOLANA_FEE_SOL' : 'SOLANA_FEE_USDC'}; using the default ${DEFAULT_FEES[asset]} ${asset}.`,
    );
  }
  return DEFAULT_FEES[asset];
};

export const feeSchedule = (): FeeSchedule[] =>
  (['SOL', 'USDC'] as const).map((asset) => ({
    asset,
    amount: amountFor(asset),
    decimals: DECIMALS[asset],
  }));

export const feeFor = (asset: PaymentAsset): FeeSchedule => {
  const schedule = feeSchedule().find((entry) => entry.asset === asset);
  if (!schedule) throw new Error(`Unsupported payment asset: ${asset}`);
  return schedule;
};

/** Exact decimal-string → integer base units conversion. Avoids float drift. */
export const decimalToBaseUnits = (amount: string, decimals: number): bigint => {
  if (!/^\d+(\.\d+)?$/.test(amount)) throw new Error('Amount must be a positive decimal.');
  const [whole, fraction = ''] = amount.split('.');
  if (fraction.length > decimals) {
    throw new Error(`Amount has more than ${decimals} decimal places.`);
  }
  const padded = fraction.padEnd(decimals, '0');
  return BigInt(whole || '0') * BigInt(10) ** BigInt(decimals) + BigInt(padded || '0');
};

export const explorerUrl = (signatureOrAddress: string, kind: 'tx' | 'address'): string => {
  const cluster = solanaCluster();
  const suffix =
    cluster === 'mainnet-beta' ? '' : `?cluster=${cluster === 'devnet' ? 'devnet' : 'testnet'}`;
  return `https://explorer.solana.com/${kind}/${signatureOrAddress}${suffix}`;
};

export const publicSolanaConfig = (): PublicSolanaConfig => {
  const treasury = solanaTreasuryAddress();
  const usdc = solanaUsdcMint();
  const usdcConfigured = isPublicKeyString(usdc);
  // SOL fees need only a treasury. USDC is disabled per-asset when its mint is
  // missing, so a testnet deployment can still accept SOL.
  const paymentsAvailable = Boolean(treasury);
  const cluster = solanaCluster();

  return {
    cluster,
    rpcConfigured: Boolean(solanaRpcUrl()),
    treasuryConfigured: Boolean(treasury),
    treasuryAddress: treasury,
    usdcMint: usdc,
    usdcConfigured,
    fees: feeSchedule(),
    feeRequired: solanaFeeRequired(),
    explorerCluster:
      cluster === 'mainnet-beta' ? '' : (cluster as 'devnet' | 'testnet'),
    paymentsAvailable,
    ...(paymentsAvailable
      ? {}
      : {
          unavailableReason:
            'SOLANA_TREASURY_ADDRESS is not set to a valid Solana address. Payments are disabled until it is.',
        }),
  };
};

export const isMainnet = () => solanaCluster() === 'mainnet-beta';
