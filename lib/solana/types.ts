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

export type PaymentIntentStatus = 'pending' | 'verified' | 'expired' | 'failed';

/**
 * The server-side intent. Amounts are fixed by the server and never accepted
 * from the client. `amountBaseUnits` is a decimal string because SOL lamports
 * and USDC base units can exceed a JavaScript safe integer in aggregate.
 */
export interface PaymentIntent {
  id: string;
  articleId: string;
  creatorId: string;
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
  pumpfun: PumpFunStatus;
}

export interface PumpFunStatus {
  available: false;
  prepared: true;
  reason: string;
  requiredEnv: string[];
  /** Never true in this build; there is no verified integration to claim. */
  verified: false;
}
