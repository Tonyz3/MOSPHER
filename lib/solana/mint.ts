import { PublicKey } from '@solana/web3.js';
import { PublishingError } from '@/lib/publishing/errors';
import { isPublicKeyString } from '@/lib/solana/base58';
import { solanaCluster } from '@/lib/solana/config';
import { getAccountInfo } from '@/lib/solana/rpc';
import type { MetadataSource, TokenMintInfo, TokenProgram } from '@/lib/solana/types';

const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const METAPLEX_PROGRAM = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';

type ParsedMintInfo = {
  decimals?: number;
  supply?: string;
  mintAuthority?: string | null;
  freezeAuthority?: string | null;
  isInitialized?: boolean;
};

type ParsedMintAccount = {
  program?: string;
  parsed?: { type?: string; info?: ParsedMintInfo };
};

class Reader {
  private offset = 0;
  constructor(private readonly data: Uint8Array) {}

  private assert(length: number) {
    if (this.offset + length > this.data.length) {
      throw new Error('Metadata account is shorter than its declared layout.');
    }
  }

  u8() {
    this.assert(1);
    return this.data[this.offset++];
  }

  bytes(length: number) {
    this.assert(length);
    const slice = this.data.slice(this.offset, this.offset + length);
    this.offset += length;
    return slice;
  }

  u32() {
    this.assert(4);
    const view = new DataView(this.data.buffer, this.data.byteOffset + this.offset, 4);
    this.offset += 4;
    return view.getUint32(0, true);
  }

  string() {
    const length = this.u32();
    if (length > 2_000) throw new Error('Metadata string is implausibly long.');
    return new TextDecoder().decode(this.bytes(length)).replace(/\u0000+$/g, '').trim();
  }
}

const readMetaplexMetadata = async (
  mint: string,
): Promise<{ name: string; symbol: string; uri: string } | null> => {
  try {
    const mintKey = new PublicKey(mint);
    const [metadataAddress] = PublicKey.findProgramAddressSync(
      [Buffer.from('metadata'), new PublicKey(METAPLEX_PROGRAM).toBuffer(), mintKey.toBuffer()],
      new PublicKey(METAPLEX_PROGRAM),
    );

    const account = await getAccountInfo(metadataAddress.toBase58(), 'base64');
    if (!account || !Array.isArray(account.data)) return null;
    const encoded = account.data[0];
    if (typeof encoded !== 'string') return null;

    const bytes = Buffer.from(encoded, 'base64');
    const reader = new Reader(bytes);
    const key = reader.u8();
    if (key !== 4) return null; // MetadataV1
    reader.bytes(32); // update authority
    const storedMint = reader.bytes(32);
    if (Buffer.from(mintKey.toBuffer()).compare(Buffer.from(storedMint)) !== 0) return null;

    const name = reader.string();
    const symbol = reader.string();
    const uri = reader.string();
    return { name, symbol, uri };
  } catch {
    // Missing or non-Metaplex metadata is not a mint failure. The caller labels
    // the result as mint-only rather than inventing a name or symbol.
    return null;
  }
};

/**
 * Reads and validates a mint against the configured cluster.
 *
 * This is the only place token metadata enters the system. Client-supplied
 * names, symbols and decimals are never trusted; the server resolves them from
 * the mint account (and Metaplex metadata when present) on every attach.
 */
export const resolveMint = async (mint: string): Promise<TokenMintInfo> => {
  if (!isPublicKeyString(mint)) {
    throw new PublishingError('VALIDATION', 'Enter a valid Solana mint address.', 422, {
      mint: 'Enter a base58 Solana mint address (32 bytes).',
    });
  }

  const account = await getAccountInfo(mint, 'jsonParsed');
  if (!account) {
    throw new PublishingError(
      'NOT_FOUND',
      `No account exists for that mint on ${solanaCluster()}. Check the address and cluster.`,
      404,
      { mint: `No mint account found on ${solanaCluster()}.` },
    );
  }

  if (account.owner !== TOKEN_PROGRAM && account.owner !== TOKEN_2022_PROGRAM) {
    throw new PublishingError(
      'VALIDATION',
      'That address is not an SPL token mint. It is owned by another program.',
      422,
      { mint: 'The account is not owned by the SPL Token or Token-2022 program.' },
    );
  }

  const program: TokenProgram = account.owner === TOKEN_2022_PROGRAM ? 'token-2022' : 'spl-token';
  const parsed = account.data as ParsedMintAccount;
  const info = parsed?.parsed?.info;
  if (!info || typeof info.decimals !== 'number' || typeof info.supply !== 'string') {
    throw new PublishingError(
      'VALIDATION',
      'The mint account is not initialized or could not be decoded.',
      422,
      { mint: 'The mint account could not be decoded as an initialized SPL mint.' },
    );
  }

  const metadata = await readMetaplexMetadata(mint);
  const metadataSource: MetadataSource = metadata ? 'metaplex' : 'mint-only';

  return {
    mint,
    cluster: solanaCluster(),
    program,
    decimals: info.decimals,
    supply: info.supply,
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    isInitialized: info.isInitialized !== false,
    ...(metadata?.name ? { name: metadata.name } : {}),
    ...(metadata?.symbol ? { symbol: metadata.symbol } : {}),
    ...(metadata?.uri ? { uri: metadata.uri } : {}),
    metadataSource,
    resolvedAt: new Date().toISOString(),
  };
};
