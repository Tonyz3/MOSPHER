import { isPublicKeyString } from '@/lib/solana/base58';
import { getPumpFunStatus } from '@/lib/solana/pumpfun';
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
 * mint is the canonical Circle USDC mint. Both are overridable so a private
 * staging mint can be tested without pretending it is USDC.
 */
const USDC_MINT: Record<SolanaCluster, string> = {
  devnet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  testnet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  'mainnet-beta': 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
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
  process.env.SOLANA_USDC_MINT?.trim() || USDC_MINT[solanaCluster()];

export const solanaTreasuryAddress = (): string | null => {
  const value = process.env.SOLANA_TREASURY_ADDRESS?.trim();
  return value && isPublicKeyString(value) ? value : null;
};

export const solanaFeeRequired = (): boolean =>
  process.env.SOLANA_PUBLICATION_FEE_REQUIRED === 'true';

const amountFor = (asset: PaymentAsset): string => {
  const raw =
    asset === 'SOL' ? process.env.SOLANA_FEE_SOL : process.env.SOLANA_FEE_USDC;
  const value = raw?.trim() || DEFAULT_FEES[asset];
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return DEFAULT_FEES[asset];
  return value;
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
  const paymentsAvailable = Boolean(treasury && usdcConfigured);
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
          unavailableReason: !treasury
            ? 'SOLANA_TREASURY_ADDRESS is not set to a valid Solana address. Payments are disabled until it is.'
            : 'SOLANA_USDC_MINT is not a valid mint address.',
        }),
    pumpfun: getPumpFunStatus(),
  };
};

export const isMainnet = () => solanaCluster() === 'mainnet-beta';
