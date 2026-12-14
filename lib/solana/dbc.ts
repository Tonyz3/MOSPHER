import { Connection, PublicKey } from '@solana/web3.js';
import { PublishingError } from '@/lib/publishing/errors';
import { isPublicKeyString, isSignatureString } from '@/lib/solana/base58';
import {
  expectedGenesisHash,
  solanaCluster,
  solanaRpcUrl,
  solanaTreasuryAddress,
} from '@/lib/solana/config';
import { rpcRequest } from '@/lib/solana/rpc';
import {
  checkDbcMetadata,
  describeMetadataSimulationFailure,
} from '@/lib/solana/dbc-metadata';
import { validateMetadataUri } from '@/lib/solana/metadata-uri';
import {
  DBC_CONFIG_BALANCE_BUFFER_LAMPORTS,
  DBC_CONFIG_ESTIMATED_FEE_LAMPORTS,
  DBC_CONFIG_ESTIMATED_RENT_LAMPORTS,
  DBC_CONFIG_TEMPLATE,
  DBC_PARTNER_TRADING_FEE_PERCENTAGE,
  DBC_POOL_CONFIG_ACCOUNT_SIZE,
} from '@/lib/solana/dbc-config-template';
import type { SolanaCluster } from '@/lib/solana/types';

/**
 * Meteora Dynamic Bonding Curve (DBC) integration.
 *
 * Primary sources checked for this build:
 * - Meteora DBC docs (core products + developer guide), 2026-12-10
 * - `@meteora-ag/dynamic-bonding-curve-sdk` 2.0.1 (MIT), matching program 0.2.2
 *
 * Design decisions and hard limits:
 * - DBC is devnet-only here. No mainnet creation or real-money flow is enabled.
 * - MOSPHER can create its own partner `PoolConfig` permissionlessly; no Meteora
 *   partnership or approval is required for a SOL quote mint.
 * - Pool creation is signed by the creator. The server only builds an unsigned
 *   transaction; it never holds the creator's key or the new mint's key.
 * - The config's `fee_claimer` (partner) must sign partner fee claims. MOSPHER
 *   never holds that key: the server verifies the connected wallet against the
 *   on-chain `fee_claimer` and returns an unsigned claim that the wallet signs.
 * - The PoolConfig itself is created by the connected operator wallet plus a
 *   browser-generated config keypair. There is no server-side key custody and no
 *   mandatory local operator keypair file.
 * - Meteora's automatic migration keeper is mainnet-only. A completed devnet
 *   curve needs the manual migrator.
 */

export const DBC_PROGRAM_ID = 'dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN';
export const DBC_SDK_VERSION = '2.0.1';
/** Wrapped SOL, the quote mint this integration requires. */
export const DBC_QUOTE_MINT = 'So11111111111111111111111111111111111111112';
const DEFAULT_PUBKEY = '11111111111111111111111111111111';

/**
 * Only an address on the ed25519 curve can have a keypair that signs. Off-curve
 * addresses are program-derived addresses and cannot sign unless their owning
 * program signs for them, which is not available to the MOSPHER fee operator.
 */
const canSignWithKeypair = (address: string): boolean => {
  try {
    return PublicKey.isOnCurve(new PublicKey(address).toBytes());
  } catch {
    return false;
  }
};

/**
 * Pure guard shared by the transaction builders. A wallet approval is only
 * useful if the browser can satisfy every required signature; if an SDK upgrade
 * silently adds a signer, this returns a message instead of letting the user
 * approve a transaction that cannot be completed.
 */
export const checkSignerSet = (
  requiredSigners: string[],
  expected: string[],
): string | null => {
  if (requiredSigners.length !== expected.length) {
    return `Expected ${expected.length} required signature(s) but found ${requiredSigners.length}: ${requiredSigners.join(', ')}.`;
  }
  const allowed = new Set(expected);
  const unexpected = requiredSigners.filter((signer) => !allowed.has(signer));
  if (unexpected.length > 0) {
    return `Unexpected required signer(s): ${unexpected.join(', ')}.`;
  }
  return null;
};

const MIGRATION_DAMM_V2 = 1;
const TOKEN_TYPE_SPL = 0;
const COLLECT_FEE_QUOTE = 0;
const CONFIG_VERSION_CURRENT = 1;

export type DbcConfigSnapshot = {
  address: string;
  quoteMint: string | null;
  feeClaimer: string | null;
  leftoverReceiver: string | null;
  creatorTradingFeePercentage: number | null;
  poolCreationFeeLamports: string | null;
  migrationOption: number | null;
  tokenType: number | null;
  tokenDecimal: number | null;
  collectFeeMode: number | null;
  version: number | null;
  enableFirstSwapWithMinFee: boolean | null;
  activationType: number | null;
};

export type DbcPolicy = {
  ok: boolean;
  blockers: string[];
  warnings: string[];
  snapshot: DbcConfigSnapshot | null;
};

export type DbcPolicyInput = {
  cluster: SolanaCluster;
  configAddress: string | null;
  snapshot: DbcConfigSnapshot | null;
  quoteMint?: string;
  minCreatorTradingFeePercentage?: number;
  requireDevnet?: boolean;
};

export type DbcStatus = {
  programId: string;
  cluster: SolanaCluster;
  sdkVersion: string;
  configAddress: string | null;
  /** The configured PoolConfig passes MOSPHER's policy. */
  available: boolean;
  /** Creation is additionally switched on by an operator after a smoke test. */
  createEnabled: boolean;
  /** An operator has recorded a successful devnet end-to-end test. */
  verified: boolean;
  claimsEnabled: boolean;
  policy: DbcPolicy;
  /** MOSPHER's minimum creator trading-fee share. Displayed, not enforced by the program. */
  minCreatorTradingFeePercentage: number;
  blockers: string[];
  warnings: string[];
  /** Partner fees are real and are claimed by the configured fee-claimer wallet. */
  platformFeeClaim: 'wallet-signer';
  /** Wallet-signed PoolConfig creation readiness, evaluated from environment only. */
  configCreation: DbcConfigCreationStatus;
  /** The mainnet migration keeper does not run on devnet. */
  migration: 'manual-on-devnet' | 'keeper-on-mainnet';
  checkedAt: string;
};

/** A launch transaction plus the facts the browser must show before approval. */
export type DbcLaunchInspection = {
  mint: string;
  poolConfig: string;
  payer: string;
  /** Fee reported by the RPC for the compiled message. */
  networkFeeLamports: number | null;
  /** Payer balance before minus after a read-only simulation, including rent. */
  estimatedCostLamports: number | null;
  requiredSigners: string[];
  programIds: string[];
};

export type DbcLaunchBuild = {
  transaction: string;
  inspection: DbcLaunchInspection;
};

export type DbcConfigCreationStatus = {
  /** A wallet-signed PoolConfig transaction can be prepared right now. */
  allowed: boolean;
  feeClaimer: string | null;
  feeClaimerCanSign: boolean;
  leftoverReceiver: string | null;
  creatorTradingFeePercentage: number;
  partnerTradingFeePercentage: number;
  /** SOL the payer must hold: rent + fee + a retry buffer. */
  estimatedRequiredLamports: string;
  blockers: string[];
};

export type DbcConfigCreationInput = {
  cluster: SolanaCluster;
  configAddress: string | null;
  feeClaimer: string | null;
  leftoverReceiver: string | null;
  treasury?: string | null;
  allowTreasuryAsClaimer?: boolean;
  requireDevnet?: boolean;
};

export type DbcFeeBucket = {
  unclaimedBase: string;
  unclaimedQuote: string;
  claimedBase: string;
  claimedQuote: string;
  totalBase: string;
  totalQuote: string;
};

export type DbcPoolView = {
  pool: string;
  baseMint: string;
  creator: string;
  config: string;
  quoteMint: string | null;
  quoteReserve: string;
  baseReserve: string;
  migrationProgress: number;
  migrated: boolean;
  hasSwap: boolean;
  curveProgress: number | null;
  creatorTradingFeePercentage: number | null;
  creatorFees: DbcFeeBucket | null;
  partnerFees: DbcFeeBucket | null;
  chainState: 'bonding-curve' | 'curve-complete' | 'migrated' | 'unknown';
  unavailableReason?: string;
};

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

const read = (value: unknown, key: string): unknown =>
  value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;

const asString = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toBase58' in value) {
    try {
      return (value as { toBase58(): string }).toBase58();
    } catch {
      return null;
    }
  }
  return null;
};

const asNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
};

const asBoolean = (value: unknown): boolean | null => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'bigint') return value !== BigInt(0);
  return null;
};

const asIntegerString = (value: unknown): string | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return String(Math.trunc(value));
  if (typeof value === 'string' && value.trim() !== '') return value.trim();
  if (typeof value === 'bigint') return value.toString();
  if (value && typeof value === 'object' && 'toString' in value) {
    try {
      const text = (value as { toString(): string }).toString();
      return /^\d+$/.test(text) ? text : null;
    } catch {
      return null;
    }
  }
  return null;
};

const feeBucket = (value: unknown): DbcFeeBucket | null => {
  if (!value || typeof value !== 'object') return null;
  return {
    unclaimedBase: asIntegerString(read(value, 'unclaimedBaseFee')) ?? '0',
    unclaimedQuote: asIntegerString(read(value, 'unclaimedQuoteFee')) ?? '0',
    claimedBase: asIntegerString(read(value, 'claimedBaseFee')) ?? '0',
    claimedQuote: asIntegerString(read(value, 'claimedQuoteFee')) ?? '0',
    totalBase: asIntegerString(read(value, 'totalBaseFee')) ?? '0',
    totalQuote: asIntegerString(read(value, 'totalQuoteFee')) ?? '0',
  };
};

export const normaliseDbcConfig = (address: string, raw: unknown): DbcConfigSnapshot => ({
  address,
  quoteMint: asString(read(raw, 'quoteMint')),
  feeClaimer: asString(read(raw, 'feeClaimer')),
  leftoverReceiver: asString(read(raw, 'leftoverReceiver')),
  creatorTradingFeePercentage: asNumber(read(raw, 'creatorTradingFeePercentage')),
  poolCreationFeeLamports: asIntegerString(read(raw, 'poolCreationFee')),
  migrationOption: asNumber(read(raw, 'migrationOption')),
  tokenType: asNumber(read(raw, 'tokenType')),
  tokenDecimal: asNumber(read(raw, 'tokenDecimal')),
  collectFeeMode: asNumber(read(raw, 'collectFeeMode')),
  version: asNumber(read(raw, 'version')),
  enableFirstSwapWithMinFee: asBoolean(read(raw, 'enableFirstSwapWithMinFee')),
  activationType: asNumber(read(raw, 'activationType')),
});

const creatorShare = (snapshot: DbcConfigSnapshot | null) =>
  snapshot?.creatorTradingFeePercentage ?? null;

/**
 * Pure policy check for a MOSPHER DBC launch template.
 *
 * This is deliberately stricter than the program: it only accepts a config this
 * app knows how to explain and settle. A config that fails any check blocks
 * creation rather than producing a surprising fee or migration path.
 */
export const evaluateDbcPolicy = (input: DbcPolicyInput): DbcPolicy => {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const expectedQuote = input.quoteMint ?? DBC_QUOTE_MINT;
  const minimumCreatorShare = input.minCreatorTradingFeePercentage ?? 50;

  if (input.requireDevnet !== false && input.cluster !== 'devnet') {
    blockers.push(
      'DBC creation is devnet-only in this build. SOLANA_CLUSTER is not devnet, so no launch transaction is enabled.',
    );
  }

  if (!input.configAddress || !isPublicKeyString(input.configAddress)) {
    blockers.push(
      'SOLANA_DBC_CONFIG_ADDRESS is not set to a valid PoolConfig address. A MOSPHER launch template has not been deployed on this cluster.',
    );
  }

  const snapshot = input.snapshot;
  if (!snapshot) {
    blockers.push(
      'No on-chain DBC PoolConfig could be read. Creation stays disabled until a MOSPHER template exists and passes policy.',
    );
    return { ok: false, blockers, warnings, snapshot };
  }

  if (!snapshot.quoteMint || snapshot.quoteMint !== expectedQuote) {
    blockers.push(
      `The PoolConfig quote mint is ${snapshot.quoteMint ?? 'unknown'}, not wrapped SOL (${expectedQuote}). This build only supports a SOL quote mint.`,
    );
  }

  if (!snapshot.feeClaimer || snapshot.feeClaimer === DEFAULT_PUBKEY) {
    blockers.push('The PoolConfig has no usable fee claimer (partner) authority.');
  } else if (!canSignWithKeypair(snapshot.feeClaimer)) {
    blockers.push(
      'The PoolConfig fee claimer (partner) is off the ed25519 curve, so no keypair can sign its fee claims. Partner fees would be permanently unclaimable.',
    );
  }

  if (!snapshot.leftoverReceiver || snapshot.leftoverReceiver === DEFAULT_PUBKEY) {
    warnings.push(
      'The PoolConfig leftover receiver is the default address. A fixed-supply launch would be rejected by the program.',
    );
  }

  if (snapshot.migrationOption !== MIGRATION_DAMM_V2) {
    blockers.push(
      'The PoolConfig does not migrate to DAMM v2. DAMM v1 migration is deprecated for new configs and is not supported here.',
    );
  }

  if (snapshot.tokenType !== TOKEN_TYPE_SPL) {
    blockers.push('The PoolConfig is not an SPL Token config. This build does not launch Token-2022 mints.');
  }

  if (
    snapshot.tokenDecimal === null ||
    snapshot.tokenDecimal < 6 ||
    snapshot.tokenDecimal > 9
  ) {
    blockers.push(
      `The PoolConfig token decimals are ${snapshot.tokenDecimal ?? 'unknown'}. Meteora requires 6–9 for a launch, and this build does not guess.`,
    );
  }

  if (snapshot.collectFeeMode !== COLLECT_FEE_QUOTE) {
    blockers.push(
      'The PoolConfig collects bonding-curve fees in the output token. This build requires quote-token (SOL) fee collection.',
    );
  }

  if (snapshot.version !== CONFIG_VERSION_CURRENT) {
    blockers.push(
      'The PoolConfig is a legacy version. Current configs (version 1) are required so transfer-fee migration checks are well defined.',
    );
  }

  if (snapshot.enableFirstSwapWithMinFee === true) {
    blockers.push(
      'The PoolConfig enables the first-swap-with-minimum-fee path. This build does not construct that transaction shape.',
    );
  }

  const share = creatorShare(snapshot);
  if (share === null) {
    blockers.push('The creator trading fee percentage could not be read from the PoolConfig.');
  } else if (share < minimumCreatorShare || share > 100) {
    blockers.push(
      `The creator trading fee percentage is ${share}%; this build requires ${minimumCreatorShare}–100% so the creator share is explicit.`,
    );
  }

  if (snapshot.poolCreationFeeLamports === null) {
    warnings.push('The pool creation fee could not be read from the PoolConfig.');
  } else if (snapshot.poolCreationFeeLamports !== '0') {
    blockers.push(
      `The PoolConfig charges a pool creation fee (${snapshot.poolCreationFeeLamports} lamports). MOSPHER requires a zero pool-creation fee.`,
    );
  }

  if (share !== null && share < 100) {
    warnings.push(
      `The creator receives ${share}% of the non-protocol trading fee; the remaining ${100 - share}% accrues to the configured partner fee claimer. The matching wallet can claim it in this app; MOSPHER never signs it.`,
    );
  }

  warnings.push(
    'Meteora’s automatic migration keeper runs on mainnet only. A completed devnet curve needs the manual migrator; this app does not migrate automatically.',
  );

  return { ok: blockers.length === 0, blockers, warnings, snapshot };
};

export const dbcCreateEnabled = (): boolean =>
  process.env.SOLANA_DBC_ENABLE_CREATE === 'true';

export const dbcVerified = (): boolean => process.env.SOLANA_DBC_VERIFIED === 'true';

export const dbcConfigAddress = (): string | null => {
  const value = process.env.SOLANA_DBC_CONFIG_ADDRESS?.trim();
  return value ? value : null;
};

const minCreatorShare = (): number => {
  const raw = Number(process.env.SOLANA_DBC_MIN_CREATOR_FEE_PERCENT ?? '50');
  return Number.isFinite(raw) && raw >= 0 && raw <= 100 ? raw : 50;
};

/**
 * Pure readiness check for wallet-signed PoolConfig creation.
 *
 * There is no operator keypair in this path at all: the connected wallet pays
 * and signs, and a fresh config keypair is generated in the browser. All this
 * function decides is whether the environment describes a safe Devnet config.
 */
export const evaluateDbcConfigCreation = (
  input: DbcConfigCreationInput,
): DbcConfigCreationStatus => {
  const blockers: string[] = [];

  if (input.requireDevnet !== false && input.cluster !== 'devnet') {
    blockers.push(
      'Wallet-signed config creation is devnet-only in this build. SOLANA_CLUSTER is not devnet.',
    );
  }

  if (input.configAddress) {
    blockers.push(
      'SOLANA_DBC_CONFIG_ADDRESS is already set. A second MOSPHER template cannot be created from the app; clear it only after an explicit decision.',
    );
  }

  const claimer =
    input.feeClaimer && isPublicKeyString(input.feeClaimer) ? input.feeClaimer : null;
  if (!input.feeClaimer) {
    blockers.push('DBC_FEE_CLAIMER is not set. It records the wallet allowed to claim partner fees.');
  } else if (!claimer) {
    blockers.push(
      'DBC_FEE_CLAIMER is not a valid 32-byte base58 Solana address.',
    );
  } else if (claimer === DEFAULT_PUBKEY) {
    blockers.push('DBC_FEE_CLAIMER cannot be the default (all-zero) address.');
  } else if (!canSignWithKeypair(claimer)) {
    blockers.push(
      'DBC_FEE_CLAIMER is off the ed25519 curve, so no wallet can sign partner fee claims and the partner share would be permanently unclaimable.',
    );
  }

  const leftover =
    input.leftoverReceiver && isPublicKeyString(input.leftoverReceiver)
      ? input.leftoverReceiver
      : null;
  if (!input.leftoverReceiver) {
    blockers.push('DBC_LEFTOVER_RECEIVER is not set.');
  } else if (!leftover) {
    blockers.push(
      'DBC_LEFTOVER_RECEIVER does not decode to a 32-byte Solana public key. A 31-byte or mistyped address cannot receive leftovers.',
    );
  } else if (leftover === DEFAULT_PUBKEY) {
    blockers.push('DBC_LEFTOVER_RECEIVER cannot be the default (all-zero) address.');
  }

  if (
    claimer &&
    input.treasury &&
    claimer === input.treasury &&
    input.allowTreasuryAsClaimer !== true
  ) {
    blockers.push(
      'DBC_FEE_CLAIMER is the publication-fee treasury. Reusing a payment destination as a fee signer requires DBC_ALLOW_TREASURY_AS_CLAIMER=true.',
    );
  }

  return {
    allowed: blockers.length === 0,
    feeClaimer: claimer,
    feeClaimerCanSign: claimer ? canSignWithKeypair(claimer) : false,
    leftoverReceiver: leftover,
    creatorTradingFeePercentage: DBC_CONFIG_TEMPLATE.creatorTradingFeePercentage,
    partnerTradingFeePercentage: DBC_PARTNER_TRADING_FEE_PERCENTAGE,
    estimatedRequiredLamports: String(
      DBC_CONFIG_ESTIMATED_RENT_LAMPORTS +
        DBC_CONFIG_ESTIMATED_FEE_LAMPORTS +
        DBC_CONFIG_BALANCE_BUFFER_LAMPORTS,
    ),
    blockers,
  };
};

/** Reads the confirmed creation environment. Public addresses only. */
export const getDbcConfigCreationStatus = (): DbcConfigCreationStatus =>
  evaluateDbcConfigCreation({
    cluster: solanaCluster(),
    configAddress: dbcConfigAddress(),
    feeClaimer: process.env.DBC_FEE_CLAIMER?.trim() || null,
    leftoverReceiver: process.env.DBC_LEFTOVER_RECEIVER?.trim() || null,
    treasury: solanaTreasuryAddress(),
    allowTreasuryAsClaimer: process.env.DBC_ALLOW_TREASURY_AS_CLAIMER === 'true',
  });


const loadSdk = () => import('@meteora-ag/dynamic-bonding-curve-sdk');

const client = async () => {
  const { DynamicBondingCurveClient } = await loadSdk();
  return new DynamicBondingCurveClient(new Connection(solanaRpcUrl(), 'confirmed'), 'confirmed');
};

/** Reads one DBC config account and normalises it. Read-only. */
export const readDbcConfigSnapshot = async (address: string): Promise<DbcConfigSnapshot | null> => {
  if (!isPublicKeyString(address)) return null;
  const dbc = await client();
  const config = await dbc.state.getPoolConfig(address);
  return config ? normaliseDbcConfig(address, config) : null;
};

/**
 * The complete, honest capability record for the UI. Nothing here is inferred:
 * `available` needs a real on-chain config that passes policy, and
 * `createEnabled` additionally needs an explicit operator switch.
 */
export const getDbcStatus = async (): Promise<DbcStatus> => {
  const cluster = solanaCluster();
  const address = dbcConfigAddress();
  const policyWarnings: string[] = [];
  let snapshot: DbcConfigSnapshot | null = null;
  let readError: string | null = null;

  if (address && isPublicKeyString(address)) {
    try {
      snapshot = await readDbcConfigSnapshot(address);
    } catch (error) {
      readError = message(error);
    }
  }

  const policy = evaluateDbcPolicy({
    cluster,
    configAddress: address,
    snapshot,
    quoteMint: DBC_QUOTE_MINT,
    minCreatorTradingFeePercentage: minCreatorShare(),
  });

  const blockers = [...policy.blockers];
  if (readError) {
    blockers.push(`Could not read the configured DBC PoolConfig: ${readError}`);
  }

  const configured = policy.ok && !readError;
  const createEnabled = configured && dbcCreateEnabled();
  const verified = createEnabled && dbcVerified();
  policyWarnings.push(...policy.warnings);

  return {
    programId: DBC_PROGRAM_ID,
    cluster,
    sdkVersion: DBC_SDK_VERSION,
    configAddress: address,
    available: configured,
    createEnabled,
    verified,
    claimsEnabled: true,
    policy: { ...policy, blockers, warnings: policyWarnings },
    minCreatorTradingFeePercentage: minCreatorShare(),
    blockers,
    warnings: policyWarnings,
    platformFeeClaim: 'wallet-signer',
    configCreation: getDbcConfigCreationStatus(),
    migration: cluster === 'mainnet-beta' ? 'keeper-on-mainnet' : 'manual-on-devnet',
    checkedAt: new Date().toISOString(),
  };
};

const chainStateFor = (progress: number, migrated: boolean): DbcPoolView['chainState'] => {
  if (migrated || progress >= 3) return 'migrated';
  if (progress >= 1) return 'curve-complete';
  if (progress === 0) return 'bonding-curve';
  return 'unknown';
};

/**
 * Maps one program pool account to a view. Shared by the creator dashboard
 * (pools by creator) and the partner dashboard (pools by config) so both report
 * the same on-chain figures and never invent a balance.
 */
const toPoolView = async (
  dbc: Awaited<ReturnType<typeof client>>,
  entry: unknown,
  configCache: Map<string, DbcConfigSnapshot | null>,
): Promise<DbcPoolView> => {
  const poolAddress = asString(read(entry, 'publicKey'));
  const account = read(entry, 'account');
  const state = read(account, 'poolState') ?? account;
  const baseMint = asString(read(state, 'baseMint')) ?? '';
  const creator = asString(read(state, 'creator')) ?? '';
  const config = asString(read(state, 'config')) ?? '';
  const progress = asNumber(read(state, 'migrationProgress')) ?? -1;
  const migrated = asBoolean(read(state, 'isMigrated')) ?? false;
  const hasSwap = asBoolean(read(state, 'hasSwap')) ?? false;

  let quoteMint: string | null = null;
  let creatorSharePercent: number | null = null;
  if (config) {
    if (!configCache.has(config)) {
      configCache.set(
        config,
        await dbc.state
          .getPoolConfig(config)
          .then((raw) => (raw ? normaliseDbcConfig(config, raw) : null))
          .catch(() => null),
      );
    }
    const configSnapshot = configCache.get(config) ?? null;
    quoteMint = configSnapshot?.quoteMint ?? null;
    creatorSharePercent = configSnapshot?.creatorTradingFeePercentage ?? null;
  }

  const [breakdown, curveProgress] = await Promise.all([
    dbc.state.getPoolFeeBreakdown(poolAddress ?? '').catch(() => null),
    dbc.state.getPoolQuoteTokenCurveProgress(poolAddress ?? '').catch(() => null),
  ]);

  return {
    pool: poolAddress ?? '',
    baseMint,
    creator,
    config,
    quoteMint,
    quoteReserve: asIntegerString(read(state, 'quoteReserve')) ?? '0',
    baseReserve: asIntegerString(read(state, 'baseReserve')) ?? '0',
    migrationProgress: progress,
    migrated,
    hasSwap,
    curveProgress,
    creatorTradingFeePercentage: creatorSharePercent,
    creatorFees: feeBucket(read(breakdown, 'creator')),
    partnerFees: feeBucket(read(breakdown, 'partner')),
    chainState: chainStateFor(progress, migrated),
  };
};

/**
 * Reads the DBC pools created by a wallet. Figures come from the program state;
 * a failed read is surfaced per pool instead of being replaced with zeros.
 */
export const listCreatorDbcPools = async (wallet: string): Promise<DbcPoolView[]> => {
  if (!isPublicKeyString(wallet)) {
    throw new PublishingError('VALIDATION', 'Connect a valid Solana wallet to read token earnings.');
  }

  const dbc = await client();
  const accounts = await dbc.state.getPoolsByCreator(wallet);
  const configCache = new Map<string, DbcConfigSnapshot | null>();
  const views = await Promise.all(
    accounts.map((entry) => toPoolView(dbc, entry, configCache)),
  );

  return views.sort((a, b) => a.pool.localeCompare(b.pool));
};

/**
 * Reads every pool created from the configured MOSPHER PoolConfig.
 *
 * Only the on-chain `fee_claimer` may list partner earnings. This is not the
 * authority for a claim (the program checks the signer), but it prevents the
 * dashboard from being shown to an unrelated wallet.
 */
export const listPartnerDbcPools = async (feeClaimer: string): Promise<DbcPoolView[]> => {
  if (!isPublicKeyString(feeClaimer)) {
    throw new PublishingError('VALIDATION', 'Connect a valid Solana wallet to read partner fees.');
  }

  requireDevnet(solanaCluster());
  const address = dbcConfigAddress();
  if (!address || !isPublicKeyString(address)) {
    throw new PublishingError(
      'CONFIGURATION',
      'SOLANA_DBC_CONFIG_ADDRESS is not set, so there is no MOSPHER PoolConfig to read partner fees from.',
    );
  }

  const snapshot = await readDbcConfigSnapshot(address);
  if (!snapshot) {
    throw new PublishingError(
      'CONFIGURATION',
      'The configured MOSPHER PoolConfig could not be read on this cluster.',
    );
  }
  if (!snapshot.feeClaimer || snapshot.feeClaimer !== feeClaimer) {
    throw new PublishingError(
      'FORBIDDEN',
      'Only the on-chain PoolConfig fee claimer can read MOSPHER partner fees.',
      403,
    );
  }

  const dbc = await client();
  const accounts = await dbc.state.getPoolsByConfig(address);
  const configCache = new Map<string, DbcConfigSnapshot | null>();
  const views = await Promise.all(
    accounts.map((entry) => toPoolView(dbc, entry, configCache)),
  );

  return views.sort((a, b) => a.pool.localeCompare(b.pool));
};

const requireDevnet = (cluster: SolanaCluster) => {
  if (cluster !== 'devnet') {
    throw new PublishingError(
      'CONFIGURATION',
      'Every DBC transaction in this build is devnet-only. No mainnet transaction was built.',
    );
  }
};

/** Refuses unless both the environment and the RPC's genesis hash are Devnet. */
const assertDevnetNetwork = async (connection: Connection) => {
  requireDevnet(solanaCluster());
  const genesis = await connection.getGenesisHash();
  if (genesis !== expectedGenesisHash('devnet')) {
    throw new PublishingError(
      'CONFIGURATION',
      'The configured RPC is not Devnet (genesis hash mismatch). No transaction was built.',
    );
  }
};

/**
 * The base mint is created by the DBC program in the same transaction, so the
 * address must be a fresh keypair that does not already exist on-chain. The
 * browser generates and holds that keypair; the server only sees its public key.
 */
export const isFreshBaseMint = async (baseMint: string): Promise<boolean> => {
  if (!isPublicKeyString(baseMint)) return false;
  const connection = new Connection(solanaRpcUrl(), 'confirmed');
  const account = await connection.getAccountInfo(new PublicKey(baseMint), 'confirmed');
  return account === null;
};

/**
 * Builds an unsigned `createPool` transaction.
 *
 * The DBC program creates the SPL mint, its Metaplex metadata and the pool
 * vaults. The creator's wallet and the new mint's keypair must both sign, so the
 * server returns only the unsigned transaction. The browser generates the mint
 * keypair, partial-signs the returned transaction, then hands it to the wallet.
 */
export const buildDbcCreatePoolTransaction = async (input: {
  baseMint: string;
  name: string;
  symbol: string;
  uri: string;
  creator: string;
}): Promise<DbcLaunchBuild> => {
  requireDevnet(solanaCluster());
  const status = await getDbcStatus();
  if (!status.createEnabled) {
    throw new PublishingError(
      'NOT_IMPLEMENTED',
      `DBC creation is not enabled: ${status.blockers.join(' ')}`,
    );
  }

  const address = dbcConfigAddress();
  if (!address || !isPublicKeyString(address)) {
    throw new PublishingError('CONFIGURATION', 'The DBC PoolConfig address is missing.');
  }
  if (!isPublicKeyString(input.baseMint) || !isPublicKeyString(input.creator)) {
    throw new PublishingError('VALIDATION', 'The base mint or creator address is invalid.');
  }
  const metadata = checkDbcMetadata({
    name: input.name,
    symbol: input.symbol,
    uri: input.uri,
  });
  if (!metadata.ok) {
    throw new PublishingError(
      'VALIDATION',
      `${metadata.blockers.join(' ')} Nothing was signed.`,
    );
  }
  const { name, symbol, uri } = metadata.values;
  const remote = await validateMetadataUri({ uri, name, symbol });
  if (!remote.ok) {
    throw new PublishingError(
      'VALIDATION',
      `${remote.blockers.join(' ')} Nothing was signed.`,
    );
  }
  if (!(await isFreshBaseMint(input.baseMint))) {
    throw new PublishingError(
      'CONFLICT',
      'That mint address already exists on this cluster. A DBC launch creates a brand-new mint, so generate a fresh keypair in your wallet session.',
    );
  }

  const dbc = await client();
  const creator = new PublicKey(input.creator);
  const transaction = await dbc.creator.createPool({
    baseMint: new PublicKey(input.baseMint),
    config: new PublicKey(address),
    name,
    symbol,
    uri,
    payer: creator,
    poolCreator: creator,
  });
  transaction.feePayer = creator;
  const connection = new Connection(solanaRpcUrl(), 'confirmed');
  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  transaction.recentBlockhash = blockhash;

  const compiled = transaction.compileMessage();
  const signerKeys = compiled.accountKeys
    .slice(0, compiled.header.numRequiredSignatures)
    .map((key) => key.toBase58());
  const signerProblem = checkSignerSet(signerKeys, [creator.toBase58(), input.baseMint]);
  if (signerProblem) {
    throw new PublishingError(
      'CONFIGURATION',
      `${signerProblem} A launch can only be signed by the creator wallet and the fresh mint keypair.`,
    );
  }

  const fee = await connection.getFeeForMessage(compiled, 'confirmed');
  const balance = await connection.getBalance(creator, 'confirmed');
  const encoded = transaction
    .serialize({ requireAllSignatures: false, verifySignatures: false })
    .toString('base64');

  // Read-only pre-approval simulation. It proves the transaction succeeds with
  // the current config, fee and balance before the wallet is ever prompted, and
  // yields the exact payer cost including rent created by the program.
  const simulationResponse = await rpcRequest<{
    value: {
      err: unknown;
      logs?: string[] | null;
      accounts?: Array<{ lamports: number }> | null;
    };
  }>('simulateTransaction', [
    encoded,
    {
      encoding: 'base64',
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: 'confirmed',
      accounts: { encoding: 'base64', addresses: [creator.toBase58()] },
    },
  ]);
  const simulation = simulationResponse.value;
  if (simulation.err) {
    const diagnosis = describeMetadataSimulationFailure(simulation.logs);
    throw new PublishingError(
      'VALIDATION',
      `The launch transaction failed a read-only simulation${
        diagnosis ? `: ${diagnosis}` : ''
      } (${JSON.stringify(
        simulation.err,
      )}). Nothing was sent and no approval was requested.`,
    );
  }
  const payerAfter = simulation.accounts?.[0]?.lamports;
  const estimatedCostLamports =
    typeof payerAfter === 'number' ? Math.max(balance - payerAfter, 0) : null;

  return {
    transaction: encoded,
    inspection: {
      mint: input.baseMint,
      poolConfig: address,
      payer: creator.toBase58(),
      networkFeeLamports: fee.value,
      estimatedCostLamports,
      requiredSigners: signerKeys,
      programIds: [
        ...new Set(
          compiled.instructions.map((instruction) =>
            compiled.accountKeys[instruction.programIdIndex].toBase58(),
          ),
        ),
      ],
    },
  };
};

/**
 * Builds an unsigned creator trading-fee claim. The server verifies that the
 * pool's on-chain creator is the connected wallet; the creator signs the claim.
 */
export const buildDbcCreatorClaimTransaction = async (input: {
  pool: string;
  creator: string;
}): Promise<string> => {
  if (!isPublicKeyString(input.pool) || !isPublicKeyString(input.creator)) {
    throw new PublishingError('VALIDATION', 'The pool or creator address is invalid.');
  }

  const dbc = await client();
  const pool = await dbc.state.getPool(input.pool);
  const state = read(pool, 'poolState') ?? pool;
  const creator = asString(read(state, 'creator'));
  if (!creator || creator !== input.creator) {
    throw new PublishingError(
      'FORBIDDEN',
      'Only the current on-chain pool creator can claim creator fees.',
      403,
    );
  }

  const { U64_MAX } = await loadSdk();
  const transaction = await dbc.creator.claimCreatorTradingFeeToReceiver({
    creator: new PublicKey(input.creator),
    payer: new PublicKey(input.creator),
    pool: new PublicKey(input.pool),
    maxBaseAmount: U64_MAX,
    maxQuoteAmount: U64_MAX,
    receiver: new PublicKey(input.creator),
  });
  transaction.feePayer = new PublicKey(input.creator);
  const { blockhash } = await new Connection(solanaRpcUrl(), 'confirmed').getLatestBlockhash(
    'confirmed',
  );
  transaction.recentBlockhash = blockhash;
  return transaction
    .serialize({ requireAllSignatures: false, verifySignatures: false })
    .toString('base64');
};

/**
 * Builds the exact set of curve parameters from the immutable MOSPHER template.
 * Shared by the operator CLI and the wallet-signed web workflow so both create
 * byte-identical configs.
 */
export const buildDbcConfigCurve = async () => {
  const sdk = await loadSdk();
  const template = DBC_CONFIG_TEMPLATE;
  return sdk.buildCurve({
    token: {
      tokenType: sdk.TokenType.SPLToken,
      tokenBaseDecimal: sdk.TokenDecimal.SIX,
      tokenQuoteDecimal: template.tokenQuoteDecimal,
      tokenAuthorityOption: sdk.TokenAuthorityOption.CreatorUpdateAuthority,
      totalTokenSupply: template.totalTokenSupply,
      leftover: template.leftover,
    },
    fee: {
      baseFeeParams: {
        baseFeeMode: sdk.BaseFeeMode.FeeSchedulerLinear,
        feeSchedulerParam: {
          startingFeeBps: template.baseFee.startingFeeBps,
          endingFeeBps: template.baseFee.endingFeeBps,
          numberOfPeriod: template.baseFee.numberOfPeriod,
          totalDuration: template.baseFee.totalDurationSeconds,
        },
      },
      dynamicFeeEnabled: template.dynamicFeeEnabled,
      collectFeeMode: sdk.CollectFeeMode.QuoteToken,
      creatorTradingFeePercentage: template.creatorTradingFeePercentage,
      poolCreationFee: template.poolCreationFeeSol,
      enableFirstSwapWithMinFee: template.enableFirstSwapWithMinFee,
    },
    migration: {
      migrationOption: sdk.MigrationOption.MET_DAMM_V2,
      migrationFeeOption: sdk.MigrationFeeOption.FixedBps25,
      migrationFee: template.migrationFee,
    },
    liquidityDistribution: {
      partnerLiquidityPercentage: template.partnerLiquidityPercentage,
      partnerPermanentLockedLiquidityPercentage:
        template.partnerPermanentLockedLiquidityPercentage,
      creatorLiquidityPercentage: template.creatorLiquidityPercentage,
      creatorPermanentLockedLiquidityPercentage:
        template.creatorPermanentLockedLiquidityPercentage,
    },
    lockedVesting: {
      totalLockedVestingAmount: 0,
      numberOfVestingPeriod: 0,
      cliffUnlockAmount: 0,
      totalVestingDuration: 0,
      cliffDurationFromMigrationTime: 0,
    },
    activationType: sdk.ActivationType.Timestamp,
    percentageSupplyOnMigration: template.percentageSupplyOnMigration,
    migrationQuoteThreshold: template.migrationQuoteThresholdSol,
  });
};

export type DbcConfigTransaction = {
  transaction: string;
  config: string;
  payer: string;
  feeClaimer: string;
  leftoverReceiver: string;
  /** Signers the browser must satisfy before submission. */
  requiredSigners: string[];
  recentBlockhash: string;
  lastValidBlockHeight: number;
  /** Live pre-flight requirement, replacing the static estimate in the status. */
  requiredLamports: string;
};

/**
 * Builds an unsigned `createConfig2` transaction for the connected wallet.
 *
 * Exactly two signatures are required: the payer wallet and the fresh config
 * account, which must sign its own `SystemProgram.createAccount`. The config
 * keypair is generated in the browser and never sent to the server; the browser
 * partial-signs with it, then the wallet signs as payer and submits.
 *
 * The fee claimer and leftover receiver are **not** signers at creation — the
 * program records them as authorities — so no key for either is needed here.
 */
export const buildDbcConfigTransaction = async (input: {
  payer: string;
  config: string;
}): Promise<DbcConfigTransaction> => {
  const creation = getDbcConfigCreationStatus();
  if (!creation.allowed) {
    throw new PublishingError(
      'CONFIGURATION',
      `A wallet-signed PoolConfig cannot be built yet: ${creation.blockers.join(' ')}`,
    );
  }
  if (!isPublicKeyString(input.payer) || !isPublicKeyString(input.config)) {
    throw new PublishingError(
      'VALIDATION',
      'A valid payer wallet and fresh config address are required.',
    );
  }
  if (input.payer === input.config) {
    throw new PublishingError(
      'VALIDATION',
      'The PoolConfig account must be a fresh address, not the connected wallet.',
    );
  }
  if (!creation.feeClaimer || !creation.leftoverReceiver) {
    throw new PublishingError('CONFIGURATION', 'The MOSPHER fee roles are not configured.');
  }

  const connection = new Connection(solanaRpcUrl(), 'confirmed');
  await assertDevnetNetwork(connection);

  const program = await connection.getAccountInfo(new PublicKey(DBC_PROGRAM_ID), 'confirmed');
  if (!program?.executable) {
    throw new PublishingError(
      'CONFIGURATION',
      `The DBC program ${DBC_PROGRAM_ID} is not executable on this Devnet RPC.`,
    );
  }

  const payer = new PublicKey(input.payer);
  const config = new PublicKey(input.config);
  if (await connection.getAccountInfo(config, 'confirmed')) {
    throw new PublishingError(
      'CONFLICT',
      'That config address already exists on Devnet. Generate a fresh config keypair in this browser session.',
    );
  }

  const curve = await buildDbcConfigCurve();
  const dbc = await client();
  const transaction = await dbc.partner.createConfig2({
    ...curve,
    config,
    feeClaimer: new PublicKey(creation.feeClaimer),
    leftoverReceiver: new PublicKey(creation.leftoverReceiver),
    quoteMint: new PublicKey(DBC_QUOTE_MINT),
    payer,
  });
  transaction.feePayer = payer;
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
  transaction.recentBlockhash = blockhash;

  // Defensive signer check: the program must still require only the payer and
  // the new config account. If an SDK upgrade added another signer, the browser
  // could not satisfy it and the transaction would fail after approval.
  const compiled = transaction.compileMessage();
  const signerKeys = compiled.accountKeys
    .slice(0, compiled.header.numRequiredSignatures)
    .map((key) => key.toBase58());
  const signerProblem = checkSignerSet(signerKeys, [
    payer.toBase58(),
    config.toBase58(),
  ]);
  if (signerProblem) {
    throw new PublishingError(
      'CONFIGURATION',
      `${signerProblem} This build only supports the payer wallet and the fresh config keypair.`,
    );
  }

  const fee = await connection.getFeeForMessage(compiled, 'confirmed');
  const rent = await connection.getMinimumBalanceForRentExemption(DBC_POOL_CONFIG_ACCOUNT_SIZE);
  const balance = await connection.getBalance(payer, 'confirmed');
  const required =
    (fee.value ?? 0) + rent + DBC_CONFIG_BALANCE_BUFFER_LAMPORTS;
  if (balance < required) {
    throw new PublishingError(
      'VALIDATION',
      `The connected wallet holds ${balance} lamports but needs at least ${required} lamports (${required / 1_000_000_000} SOL) for rent, fees and a retry buffer. Fund it from the Devnet faucet.`,
    );
  }

  return {
    transaction: transaction
      .serialize({ requireAllSignatures: false, verifySignatures: false })
      .toString('base64'),
    config: config.toBase58(),
    payer: payer.toBase58(),
    feeClaimer: creation.feeClaimer,
    leftoverReceiver: creation.leftoverReceiver,
    requiredSigners: [
      'connected wallet (payer)',
      'new PoolConfig keypair (generated in this browser)',
    ],
    recentBlockhash: blockhash,
    lastValidBlockHeight,
    requiredLamports: String(required),
  };
};

/**
 * Pure comparison of an on-chain config against the immutable template.
 * A confirmed signature alone is never treated as proof.
 */
export const compareDbcConfigToTemplate = (
  snapshot: DbcConfigSnapshot,
  expected: { feeClaimer: string | null; leftoverReceiver: string | null },
): string[] => {
  const mismatches: string[] = [];
  const check = (label: string, ok: boolean) => {
    if (!ok) mismatches.push(label);
  };

  check('quote mint is wrapped SOL', snapshot.quoteMint === DBC_QUOTE_MINT);
  check(
    'migration is DAMM v2',
    snapshot.migrationOption === DBC_CONFIG_TEMPLATE.migrationOption,
  );
  check('token type is SPL Token', snapshot.tokenType === DBC_CONFIG_TEMPLATE.tokenType);
  check(
    'token decimals match the template',
    snapshot.tokenDecimal === DBC_CONFIG_TEMPLATE.tokenBaseDecimal,
  );
  check(
    'fees are collected in the quote token',
    snapshot.collectFeeMode === DBC_CONFIG_TEMPLATE.collectFeeMode,
  );
  check('config version is current', snapshot.version === CONFIG_VERSION_CURRENT);
  check(
    'first-swap-with-minimum-fee is off',
    snapshot.enableFirstSwapWithMinFee !== true,
  );
  check(
    `creator trading share is ${DBC_CONFIG_TEMPLATE.creatorTradingFeePercentage}%`,
    snapshot.creatorTradingFeePercentage ===
      DBC_CONFIG_TEMPLATE.creatorTradingFeePercentage,
  );
  check('pool creation fee is zero', snapshot.poolCreationFeeLamports === '0');
  check(
    'activation is timestamp-based',
    snapshot.activationType === DBC_CONFIG_TEMPLATE.activationType,
  );
  check(
    'fee claimer is set',
    Boolean(snapshot.feeClaimer) && snapshot.feeClaimer !== DEFAULT_PUBKEY,
  );
  check(
    'leftover receiver is set',
    Boolean(snapshot.leftoverReceiver) && snapshot.leftoverReceiver !== DEFAULT_PUBKEY,
  );
  if (expected.feeClaimer) {
    check('fee claimer matches DBC_FEE_CLAIMER', snapshot.feeClaimer === expected.feeClaimer);
  }
  if (expected.leftoverReceiver) {
    check(
      'leftover receiver matches DBC_LEFTOVER_RECEIVER',
      snapshot.leftoverReceiver === expected.leftoverReceiver,
    );
  }

  return mismatches;
};

export type DbcConfigVerification = {
  state: 'pending' | 'failed' | 'confirmed' | 'verified';
  signature: string;
  config: string;
  confirmationStatus: string | null;
  slot: number | null;
  feeClaimer: string | null;
  leftoverReceiver: string | null;
  snapshot: DbcConfigSnapshot | null;
  policy: DbcPolicy | null;
  templateMismatches: string[];
  blockers: string[];
};

export type DbcConfigChainStatus = {
  slot: number | null;
  confirmationStatus: string | null;
  err: unknown;
};

export type DbcConfigChainTransaction = {
  accountKeys: string[];
  err: unknown;
};

export type DbcConfigChainResult = {
  state: 'pending' | 'failed' | 'confirmed';
  slot: number | null;
  confirmationStatus: string | null;
  blockers: string[];
};

/**
 * Classifies the on-chain half of a configuration confirmation without any RPC.
 *
 * `confirmed` only means the chain accepted the transaction and it references
 * the expected account with the expected fee payer. It is not enough to call the
 * configuration verified: the decoded PoolConfig must still match the template.
 *
 * `pending` covers propagation gaps, unconfirmed signatures and a transaction
 * that is confirmed but not yet fetchable. `failed` covers a landed error, the
 * wrong config account and the wrong payer.
 */
export const evaluateDbcConfigChainState = (input: {
  config: string;
  payer?: string | null;
  status: DbcConfigChainStatus | null;
  transaction: DbcConfigChainTransaction | null;
}): DbcConfigChainResult => {
  const pending = (blockers: string[] = []): DbcConfigChainResult => ({
    state: 'pending',
    slot: input.status?.slot ?? null,
    confirmationStatus: input.status?.confirmationStatus ?? null,
    blockers,
  });
  const failed = (message: string): DbcConfigChainResult => ({
    state: 'failed',
    slot: input.status?.slot ?? null,
    confirmationStatus: input.status?.confirmationStatus ?? null,
    blockers: [message],
  });

  if (!input.status) return pending();
  if (input.status.err) {
    return failed(
      `The configuration transaction landed with an error: ${JSON.stringify(input.status.err)}`,
    );
  }
  if (
    input.status.confirmationStatus !== 'confirmed' &&
    input.status.confirmationStatus !== 'finalized'
  ) {
    return pending();
  }
  if (!input.transaction) return pending();
  if (input.transaction.err) {
    return failed(
      `The configuration transaction landed with an error: ${JSON.stringify(input.transaction.err)}`,
    );
  }
  if (!input.transaction.accountKeys.includes(input.config)) {
    return failed(
      'The confirmed transaction does not reference the expected PoolConfig account. Nothing was verified.',
    );
  }
  if (input.payer && input.transaction.accountKeys[0] !== input.payer) {
    return failed(
      `The transaction fee payer ${input.transaction.accountKeys[0]} does not match the connected wallet ${input.payer}.`,
    );
  }
  return {
    state: 'confirmed',
    slot: input.status.slot ?? null,
    confirmationStatus: input.status.confirmationStatus ?? null,
    blockers: [],
  };
};

/**
 * Independently confirms and verifies a config creation transaction.
 *
 * It never trusts the browser's claim that something was created: it checks the
 * signature status, the transaction's account keys and fee payer, decodes the
 * real `PoolConfig`, compares it with the immutable template and re-runs policy.
 */
export const confirmDbcConfigTransaction = async (input: {
  signature: string;
  config: string;
  payer?: string;
}): Promise<DbcConfigVerification> => {
  const creation = getDbcConfigCreationStatus();
  const base: DbcConfigVerification = {
    state: 'pending',
    signature: input.signature,
    config: input.config,
    confirmationStatus: null,
    slot: null,
    feeClaimer: creation.feeClaimer,
    leftoverReceiver: creation.leftoverReceiver,
    snapshot: null,
    policy: null,
    templateMismatches: [],
    blockers: [],
  };

  if (!isSignatureString(input.signature) || !isPublicKeyString(input.config)) {
    throw new PublishingError(
      'VALIDATION',
      'A valid transaction signature and config address are required.',
    );
  }
  if (input.payer && !isPublicKeyString(input.payer)) {
    throw new PublishingError('VALIDATION', 'The payer address is invalid.');
  }
  // A config address is only recorded in the environment after verification, so
  // creation readiness legitimately blocks here. Do not reuse it for confirmation.
  if (!creation.feeClaimer || !creation.leftoverReceiver) {
    throw new PublishingError(
      'CONFIGURATION',
      'DBC_FEE_CLAIMER and DBC_LEFTOVER_RECEIVER must be set before a config can be verified.',
    );
  }

  const connection = new Connection(solanaRpcUrl(), 'confirmed');
  await assertDevnetNetwork(connection);

  const statuses = await connection.getSignatureStatuses([input.signature], {
    searchTransactionHistory: true,
  });
  const status = statuses.value[0] ?? null;
  const statusSummary: DbcConfigChainStatus | null = status
    ? {
        slot: status.slot ?? null,
        confirmationStatus: status.confirmationStatus ?? null,
        err: status.err ?? null,
      }
    : null;

  let transactionSummary: DbcConfigChainTransaction | null = null;
  if (
    statusSummary &&
    !statusSummary.err &&
    (statusSummary.confirmationStatus === 'confirmed' ||
      statusSummary.confirmationStatus === 'finalized')
  ) {
    const transaction = await connection.getTransaction(input.signature, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });
    if (transaction) {
      transactionSummary = {
        accountKeys: transaction.transaction.message
          .getAccountKeys()
          .staticAccountKeys.map((key) => key.toBase58()),
        err: transaction.meta?.err ?? null,
      };
    }
  }

  const chain = evaluateDbcConfigChainState({
    config: input.config,
    payer: input.payer,
    status: statusSummary,
    transaction: transactionSummary,
  });
  const withChain: DbcConfigVerification = {
    ...base,
    slot: chain.slot,
    confirmationStatus: chain.confirmationStatus,
  };
  if (chain.state === 'pending') {
    return { ...withChain, blockers: chain.blockers };
  }
  if (chain.state === 'failed') {
    return { ...withChain, state: 'failed', blockers: chain.blockers };
  }

  const snapshot = await readDbcConfigSnapshot(input.config);
  if (!snapshot) {
    // Confirmed but not decodable yet: let the client retry briefly.
    return {
      ...withChain,
      blockers: ['The PoolConfig account is confirmed but not readable yet.'],
    };
  }

  const templateMismatches = compareDbcConfigToTemplate(snapshot, {
    feeClaimer: creation.feeClaimer,
    leftoverReceiver: creation.leftoverReceiver,
  });
  const policy = evaluateDbcPolicy({
    cluster: solanaCluster(),
    configAddress: input.config,
    snapshot,
    quoteMint: DBC_QUOTE_MINT,
    minCreatorTradingFeePercentage: minCreatorShare(),
  });
  const blockers = [...templateMismatches, ...policy.blockers];
  const verified = blockers.length === 0;

  return {
    ...withChain,
    state: verified ? 'verified' : 'confirmed',
    snapshot,
    policy,
    templateMismatches,
    blockers,
  };
};

export type DbcPartnerClaimEligibilityInput = {
  cluster: SolanaCluster;
  configAddress: string | null;
  onChainFeeClaimer: string | null;
  expectedFeeClaimer: string | null;
  wallet: string;
  poolConfig: string | null;
  /** `null` means the fee breakdown could not be read and is not used to block. */
  unclaimedBase?: string | null;
  unclaimedQuote?: string | null;
  requireDevnet?: boolean;
};

export type DbcPartnerClaimEligibility = {
  ok: boolean;
  /** A wallet/config mismatch is an authorisation failure, not a transient one. */
  forbidden: boolean;
  blockers: string[];
};

/**
 * Pure authorisation and eligibility check for a partner claim. The on-chain
 * program is still the final authority; this prevents building a transaction
 * that is certain to fail, or one aimed at the wrong wallet.
 */
export const evaluateDbcPartnerClaimEligibility = (
  input: DbcPartnerClaimEligibilityInput,
): DbcPartnerClaimEligibility => {
  const blockers: string[] = [];
  let forbidden = false;

  if (input.requireDevnet !== false && input.cluster !== 'devnet') {
    blockers.push('Partner claims are devnet-only in this build.');
  }
  if (!input.configAddress || !isPublicKeyString(input.configAddress)) {
    blockers.push('SOLANA_DBC_CONFIG_ADDRESS is not set, so no partner pool can be verified.');
  }
  if (!input.onChainFeeClaimer) {
    blockers.push('The configured PoolConfig has no fee claimer.');
  } else if (!canSignWithKeypair(input.onChainFeeClaimer)) {
    blockers.push('The configured fee claimer is off the ed25519 curve and cannot sign.');
  }
  if (
    input.expectedFeeClaimer &&
    input.onChainFeeClaimer &&
    input.expectedFeeClaimer !== input.onChainFeeClaimer
  ) {
    blockers.push(
      'The on-chain fee claimer does not match DBC_FEE_CLAIMER. Refusing to build a partner claim for a different wallet.',
    );
    forbidden = true;
  }
  if (input.onChainFeeClaimer && input.wallet !== input.onChainFeeClaimer) {
    blockers.push('Only the configured on-chain fee claimer can claim partner fees.');
    forbidden = true;
  }
  if (
    input.poolConfig === null ||
    (input.configAddress && input.poolConfig !== input.configAddress)
  ) {
    blockers.push('The selected pool was not created from the configured MOSPHER PoolConfig.');
  }
  if (
    input.unclaimedBase !== undefined &&
    input.unclaimedQuote !== undefined &&
    input.unclaimedBase === '0' &&
    input.unclaimedQuote === '0'
  ) {
    blockers.push('This pool has no unclaimed partner fees.');
  }

  return { ok: blockers.length === 0, forbidden, blockers };
};

export type DbcPartnerClaimTransaction = {
  transaction: string;
  pool: string;
  feeClaimer: string;
  config: string;
  receiver: string;
  /** On-chain figures shown before the wallet approves. */
  unclaimedBase: string | null;
  unclaimedQuote: string | null;
  requiredSigners: string[];
};

/**
 * Builds an unsigned partner fee claim via
 * `claimPartnerTradingFeeToReceiver`.
 *
 * The fee claimer is also the payer and the fixed receiver. For a SOL-quoted
 * pool the SDK derives a temporary wSOL account from the claimer and closes it
 * to the receiver in the same transaction, so exactly one signature is needed:
 * the connected wallet that equals `config.fee_claimer`.
 */
export const buildDbcPartnerClaimTransaction = async (input: {
  pool: string;
  feeClaimer: string;
}): Promise<DbcPartnerClaimTransaction> => {
  if (!isPublicKeyString(input.pool) || !isPublicKeyString(input.feeClaimer)) {
    throw new PublishingError('VALIDATION', 'The pool or fee claimer address is invalid.');
  }

  requireDevnet(solanaCluster());
  const address = dbcConfigAddress();
  if (!address || !isPublicKeyString(address)) {
    throw new PublishingError(
      'CONFIGURATION',
      'SOLANA_DBC_CONFIG_ADDRESS is not set, so there is no MOSPHER PoolConfig to claim from.',
    );
  }

  const dbc = await client();
  const snapshot = await readDbcConfigSnapshot(address);
  if (!snapshot) {
    throw new PublishingError(
      'CONFIGURATION',
      'The configured MOSPHER PoolConfig could not be read on this cluster.',
    );
  }

  const pool = await dbc.state.getPool(input.pool);
  const state = read(pool, 'poolState') ?? pool;
  const poolConfig = asString(read(state, 'config'));
  const breakdown = await dbc.state.getPoolFeeBreakdown(input.pool).catch(() => null);
  const partner = feeBucket(read(breakdown, 'partner'));

  const eligibility = evaluateDbcPartnerClaimEligibility({
    cluster: solanaCluster(),
    configAddress: address,
    onChainFeeClaimer: snapshot.feeClaimer,
    expectedFeeClaimer: process.env.DBC_FEE_CLAIMER?.trim() || null,
    wallet: input.feeClaimer,
    poolConfig,
    unclaimedBase: partner?.unclaimedBase ?? null,
    unclaimedQuote: partner?.unclaimedQuote ?? null,
  });
  if (!eligibility.ok) {
    if (eligibility.forbidden) {
      throw new PublishingError('FORBIDDEN', eligibility.blockers.join(' '), 403);
    }
    throw new PublishingError('CONFIGURATION', eligibility.blockers.join(' '));
  }

  const { U64_MAX } = await loadSdk();
  const feeClaimer = new PublicKey(input.feeClaimer);
  const transaction = await dbc.partner.claimPartnerTradingFeeToReceiver({
    feeClaimer,
    payer: feeClaimer,
    pool: new PublicKey(input.pool),
    maxBaseAmount: U64_MAX,
    maxQuoteAmount: U64_MAX,
    receiver: feeClaimer,
  });
  transaction.feePayer = feeClaimer;
  const { blockhash } = await new Connection(solanaRpcUrl(), 'confirmed').getLatestBlockhash(
    'confirmed',
  );
  transaction.recentBlockhash = blockhash;

  // The claim and the temporary wSOL close must both be signed by the claimer.
  const compiled = transaction.compileMessage();
  const signerKeys = compiled.accountKeys
    .slice(0, compiled.header.numRequiredSignatures)
    .map((key) => key.toBase58());
  const signerProblem = checkSignerSet(signerKeys, [feeClaimer.toBase58()]);
  if (signerProblem) {
    throw new PublishingError(
      'CONFIGURATION',
      `${signerProblem} This build only supports the connected fee-claimer wallet.`,
    );
  }

  return {
    transaction: transaction
      .serialize({ requireAllSignatures: false, verifySignatures: false })
      .toString('base64'),
    pool: input.pool,
    feeClaimer: feeClaimer.toBase58(),
    config: address,
    receiver: feeClaimer.toBase58(),
    unclaimedBase: partner?.unclaimedBase ?? null,
    unclaimedQuote: partner?.unclaimedQuote ?? null,
    requiredSigners: ['connected fee-claimer wallet'],
  };
};
