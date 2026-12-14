export type SolanaCluster = 'devnet' | 'testnet' | 'mainnet-beta';

export type TokenProgram = 'spl-token' | 'token-2022';

export type MetadataSource = 'metaplex' | 'mint-only';

/** On-chain facts about a mint, read from the configured RPC. */
export interface TokenMintInfo {
  mint: string;
  cluster: SolanaCluster;
  program: TokenProgram;
  decimals: number;
  /** Raw integer supply as a string; token supplies can exceed Number.MAX_SAFE_INTEGER. */
  supply: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isInitialized: boolean;
  name?: string;
  symbol?: string;
  uri?: string;
  metadataSource: MetadataSource;
  resolvedAt: string;
}

/** A market discovered from DexScreener for the token. */
export interface DexMarket {
  dex: string;
  dexLabel: string;
  supported: boolean;
  pairAddress: string;
  url: string;
  baseSymbol?: string;
  quoteSymbol?: string;
  /** Token icon reported by the DEX index, when one exists. */
  iconUrl?: string;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24h: number | null;
  change24h: number | null;
}

export interface TokenMarketSnapshot {
  mint: string;
  markets: DexMarket[];
  source: 'DexScreener' | 'unavailable';
  fetchedAt: string;
  /** Mainnet-only discovery is called out rather than presenting an empty list as proof of no market. */
  note?: string;
  error?: string;
}

export type PaymentAsset = 'SOL' | 'USDC';

/**
 * Why a payment exists. Publication fees and paid promotion share one intent
 * and receipt model so a signature can never settle two services.
 */
export type PaymentPurpose =
  | 'publication_fee'
  | 'featured_placement'
  | 'sponsored_campaign'
  | 'premium_service';

/**
 * `verified` is the internal settled state and is displayed as "Confirmed".
 * `submitted` and `confirming` are observable progress states; `under_review`
 * is reserved for disputed or manually reviewed payments.
 */
export type PaymentIntentStatus =
  | 'pending'
  | 'submitted'
  | 'confirming'
  | 'verified'
  | 'failed'
  | 'expired'
  | 'under_review';

/**
 * The server-side intent. Amounts are fixed by the server and never accepted
 * from the client. `amountBaseUnits` is a decimal string because SOL lamports
 * and USDC base units can exceed a JavaScript safe integer in aggregate.
 */
export interface PaymentIntent {
  id: string;
  /** Publication the payment relates to. Kept as `articleId` for compatibility. */
  articleId: string;
  creatorId: string;
  purpose: PaymentPurpose;
  campaignId?: string;
  serviceKey: string;
  asset: PaymentAsset;
  amount: string;
  amountBaseUnits: string;
  decimals: number;
  cluster: SolanaCluster;
  reference: string;
  walletAddress: string;
  treasuryAddress: string;
  memo: string;
  status: PaymentIntentStatus;
  createdAt: string;
  expiresAt: string;
  signature?: string;
  payerAddress?: string;
  verifiedAt?: string;
  failureReason?: string;
}

/** What the browser may see before signing. Contains no secrets. */
export interface PaymentIntentView {
  id: string;
  articleId: string;
  purpose: PaymentPurpose;
  campaignId?: string;
  serviceKey: string;
  asset: PaymentAsset;
  amount: string;
  cluster: SolanaCluster;
  reference: string;
  treasuryAddress: string;
  memo: string;
  expiresAt: string;
  transaction: string;
  explorerUrl: string;
}

/** A payment the server has verified against the chain. */
export interface VerifiedPayment {
  id: string;
  intentId: string;
  articleId: string;
  creatorId: string;
  purpose: PaymentPurpose;
  campaignId?: string;
  serviceKey: string;
  asset: PaymentAsset;
  amount: string;
  amountBaseUnits: string;
  cluster: SolanaCluster;
  signature: string;
  payerAddress: string;
  verifiedAt: string;
}

export interface FeeSchedule {
  asset: PaymentAsset;
  amount: string;
  decimals: number;
}

/** Public capability surface. Never includes keys or server-only settings. */
export interface PublicSolanaConfig {
  cluster: SolanaCluster;
  rpcConfigured: boolean;
  treasuryConfigured: boolean;
  treasuryAddress: string | null;
  usdcMint: string;
  usdcConfigured: boolean;
  fees: FeeSchedule[];
  feeRequired: boolean;
  explorerCluster: 'devnet' | 'testnet' | '' ;
  paymentsAvailable: boolean;
  unavailableReason?: string;
}

/**
 * A token candidate returned by the discovery search. `verified` means the mint
 * was resolved against the configured cluster; a name/symbol match alone is not
 * identity. `coingeckoId` is attached only when CoinGecko maps the coin to the
 * same Solana mint.
 */
export interface TokenSearchCandidate {
  mint: string;
  name?: string;
  symbol?: string;
  decimals?: number;
  program?: TokenProgram;
  metadataSource?: MetadataSource;
  cluster: SolanaCluster;
  verified: boolean;
  coingeckoId?: string;
  iconUrl?: string;
  sources: Array<'mint' | 'dexscreener' | 'coingecko'>;
  markets?: TokenMarketSnapshot;
  note?: string;
}

export interface TokenSearchResult {
  query: string;
  cluster: SolanaCluster;
  candidates: TokenSearchCandidate[];
  /** Upstream or validation context, e.g. CoinGecko rate limiting. */
  notice?: string;
  searchedAt: string;
}

export interface PumpFunStatus {
  available: false;
  prepared: true;
  reason: string;
  requiredEnv: string[];
  /** Never true in this build; there is no verified integration to claim. */
  verified: false;
}
