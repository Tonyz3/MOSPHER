/**
 * The immutable MOSPHER Devnet Meteora DBC PoolConfig template.
 *
 * This module is deliberately **plain data with no imports**. It is shared by:
 * - the wallet-signed web workflow (`lib/solana/dbc.ts`, server only);
 * - the optional operator CLI (`scripts/create-dbc-config.ts`);
 * - the Creator Studio UI, which renders the same values for review.
 *
 * Numeric fields mirror the SDK's numeric enums. `tests/dbc-wallet-flow.test.ts`
 * pins each value to the installed SDK so a dependency upgrade cannot silently
 * change the economy. Changing any value here changes every pool created from
 * the config, so it must be an explicit product decision followed by a new
 * PoolConfig and a new `SOLANA_DBC_CONFIG_ADDRESS`.
 */
export const DBC_CONFIG_TEMPLATE = {
  /** `TokenType.SPLToken` — this build does not launch Token-2022 mints. */
  tokenType: 0,
  /** `TokenDecimal.SIX`. */
  tokenBaseDecimal: 6,
  tokenQuoteDecimal: 9,
  /** `TokenAuthorityOption.CreatorUpdateAuthority` — metadata only, no mint authority. */
  tokenAuthorityOption: 0,
  totalTokenSupply: 1_000_000_000,
  /** Fixed supply: nothing is reserved for curve leftovers. */
  leftover: 0,
  baseFee: {
    startingFeeBps: 500,
    endingFeeBps: 100,
    numberOfPeriod: 10,
    totalDurationSeconds: 3600,
  },
  dynamicFeeEnabled: false,
  /** `CollectFeeMode.QuoteToken` — fees accrue in SOL. */
  collectFeeMode: 0,
  /** MOSPHER's confirmed split of the non-protocol trading fee. */
  creatorTradingFeePercentage: 80,
  /** Zero pool-creation fee; MOSPHER policy rejects anything else. */
  poolCreationFeeSol: 0,
  enableFirstSwapWithMinFee: false,
  /** `MigrationOption.MET_DAMM_V2`. */
  migrationOption: 1,
  /** `MigrationFeeOption.FixedBps25` (0.25%). */
  migrationFeeOption: 0,
  migrationFee: { feePercentage: 0, creatorFeePercentage: 0 },
  percentageSupplyOnMigration: 20,
  migrationQuoteThresholdSol: 10,
  /**
   * Locked migrated liquidity: 100% to the pool creator, 0% to the partner.
   * Confirmed product decision; do not change without explicit approval.
   */
  partnerLiquidityPercentage: 0,
  partnerPermanentLockedLiquidityPercentage: 0,
  creatorLiquidityPercentage: 0,
  creatorPermanentLockedLiquidityPercentage: 100,
  /** `ActivationType.Timestamp`. */
  activationType: 1,
} as const;

/** Derived from the confirmed creator share, never entered separately. */
export const DBC_PARTNER_TRADING_FEE_PERCENTAGE =
  100 - DBC_CONFIG_TEMPLATE.creatorTradingFeePercentage;

/**
 * Observed Devnet `PoolConfig` data length for SDK 2.0.1 / program 0.2.2. It is
 * only used for rent estimates and funding checks; the confirmation step
 * decodes the real account.
 */
export const DBC_POOL_CONFIG_ACCOUNT_SIZE = 1048;

/**
 * Rent for the 1,048-byte account at the standard mainnet/devnet rate. Used only
 * for the pre-flight estimate shown to the operator; the builder re-reads the
 * live rent and the wallet's balance before returning a transaction.
 */
export const DBC_CONFIG_ESTIMATED_RENT_LAMPORTS = 3_028_200;

/** Even a two-signature transaction is 5,000 lamports per signature. */
export const DBC_CONFIG_ESTIMATED_FEE_LAMPORTS = 10_000;

/** Extra lamports kept for the signature fee and a retry. */
export const DBC_CONFIG_BALANCE_BUFFER_LAMPORTS = 1_000_000;

export type DbcTemplateRow = { label: string; value: string };

/**
 * Human-readable review rows. Kept in one place so the CLI, the API response
 * and the UI cannot describe the template differently.
 */
export const describeDbcConfigTemplate = (): DbcTemplateRow[] => {
  const template = DBC_CONFIG_TEMPLATE;
  return [
    { label: 'Network', value: 'Solana Devnet only' },
    { label: 'Quote mint', value: 'Wrapped SOL (So111…1112)' },
    { label: 'Token program', value: 'SPL Token (not Token-2022)' },
    { label: 'Base decimals', value: String(template.tokenBaseDecimal) },
    {
      label: 'Total supply',
      value: `${template.totalTokenSupply.toLocaleString('en-US')} (fixed, leftover ${template.leftover})`,
    },
    { label: 'Supply on migration', value: `${template.percentageSupplyOnMigration}%` },
    { label: 'Migration target', value: 'DAMM v2' },
    { label: 'Migration fee', value: 'FixedBps25 (0.25%)' },
    {
      label: 'Migration threshold',
      value: `${template.migrationQuoteThresholdSol} SOL`,
    },
    {
      label: 'Bonding-curve fee',
      value: `${template.baseFee.startingFeeBps} bps → ${template.baseFee.endingFeeBps} bps over ${template.baseFee.numberOfPeriod} periods`,
    },
    { label: 'Dynamic fee', value: template.dynamicFeeEnabled ? 'On' : 'Off' },
    { label: 'Fee collection', value: 'Quote token (SOL)' },
    {
      label: 'Creator trading share',
      value: `${template.creatorTradingFeePercentage}% of the non-protocol fee`,
    },
    {
      label: 'Partner trading share',
      value: `${DBC_PARTNER_TRADING_FEE_PERCENTAGE}% of the non-protocol fee`,
    },
    { label: 'Pool creation fee', value: `${template.poolCreationFeeSol} SOL` },
    { label: 'First swap with minimum fee', value: 'Off' },
    { label: 'Token update authority', value: 'Creator (metadata only, no mint authority)' },
    { label: 'Locked migration LP', value: '100% to the pool creator, 0% to the partner' },
    { label: 'Locked vesting', value: 'None' },
    { label: 'Activation', value: 'Timestamp' },
  ];
};
