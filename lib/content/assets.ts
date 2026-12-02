export interface AssetMeta {
  id: string;
  symbol: string;
  name: string;
  chain: 'bitcoin' | 'ethereum' | 'solana' | 'bnb' | 'multi';
  contract?: string;
  about: string;
  /** Illustrative values used only when no CoinGecko key is configured. */
  samplePrice: number;
  sampleChange: number;
  sampleCap: number;
  sampleVolume: number;
}

export const ASSET_META: AssetMeta[] = [
  {
    id: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    chain: 'bitcoin',
    about:
      'The settlement layer the rest of the market prices against. MOSPHER tracks Bitcoin as the baseline for risk appetite across digital assets.',
    samplePrice: 94280.14,
    sampleChange: 1.84,
    sampleCap: 1_864_000_000_000,
    sampleVolume: 38_400_000_000,
  },
  {
    id: 'ethereum',
    symbol: 'ETH',
    name: 'Ethereum',
    chain: 'ethereum',
    about:
      'The largest smart-contract economy and the reference point for on-chain liquidity, staking yields and rollup activity.',
    samplePrice: 3148.62,
    sampleChange: -0.72,
    sampleCap: 379_000_000_000,
    sampleVolume: 17_900_000_000,
  },
  {
    id: 'solana',
    symbol: 'SOL',
    name: 'Solana',
    chain: 'solana',
    about:
      'High-throughput execution with a consumer-facing ecosystem. MOSPHER is built Solana-first: payments, tokens and creator rails.',
    samplePrice: 178.43,
    sampleChange: 4.21,
    sampleCap: 96_200_000_000,
    sampleVolume: 5_640_000_000,
  },
  {
    id: 'binancecoin',
    symbol: 'BNB',
    name: 'BNB',
    chain: 'bnb',
    about:
      'The exchange-linked chain and its native asset. Tracked as a read on offshore venue liquidity and retail risk appetite.',
    samplePrice: 684.2,
    sampleChange: 0.64,
    sampleCap: 99_600_000_000,
    sampleVolume: 1_910_000_000,
  },
  {
    id: 'dogecoin',
    symbol: 'DOGE',
    name: 'Dogecoin',
    chain: 'multi',
    about:
      'The market’s most-watched sentiment asset. Included because attention is itself a liquidity signal.',
    samplePrice: 0.1924,
    sampleChange: -2.06,
    sampleCap: 28_400_000_000,
    sampleVolume: 1_820_000_000,
  },
  {
    id: 'jupiter-exchange-solana',
    symbol: 'JUP',
    name: 'Jupiter',
    chain: 'solana',
    contract: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    about:
      'The routing layer that most Solana swaps pass through. A useful read on retail and aggregator volume.',
    samplePrice: 0.7281,
    sampleChange: 2.95,
    sampleCap: 1_040_000_000,
    sampleVolume: 214_000_000,
  },
  {
    id: 'pyth-network',
    symbol: 'PYTH',
    name: 'Pyth Network',
    chain: 'solana',
    contract: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    about:
      'Price infrastructure. Included because market data quality is part of market structure, not a footnote to it.',
    samplePrice: 0.3142,
    sampleChange: 6.12,
    sampleCap: 1_180_000_000,
    sampleVolume: 96_400_000,
  },
  {
    id: 'chainlink',
    symbol: 'LINK',
    name: 'Chainlink',
    chain: 'multi',
    contract: '0x514910771af9ca656af840dff83e8264ecf986ca',
    about:
      'Oracle infrastructure across chains. Included as a read on the data layer that prices the rest of the market.',
    samplePrice: 17.86,
    sampleChange: -1.12,
    sampleCap: 11_200_000_000,
    sampleVolume: 612_000_000,
  },
];

export const ASSET_BY_SYMBOL = Object.fromEntries(
  ASSET_META.map((asset) => [asset.symbol, asset]),
) as Record<string, AssetMeta>;
