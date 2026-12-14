/**
 * Metaplex Token Metadata limits for a DBC launch.
 *
 * The DBC program forwards `name`, `symbol` and `uri` unchanged into
 * `CreateMetadataAccountV3`. Metaplex measures these as UTF-8 bytes, not
 * JavaScript characters, and returns its own custom errors from the CPI:
 *
 *   0xb (11) NameTooLong
 *   0xc (12) SymbolTooLong
 *   0xd (13) UriTooLong
 *
 * A top-level `InstructionError: [0, {Custom: 13}]` therefore does not mean
 * Meteora's `PoolIsCompleted` (that is Anchor code 6013); the logs show the
 * failing `metaqbxx…` CPI. Checking bytes here prevents the opaque failure
 * before a transaction is built.
 */

export const DBC_METADATA_LIMITS = {
  nameBytes: 32,
  symbolBytes: 10,
  uriBytes: 200,
} as const;

export type DbcMetadataInput = {
  name: string;
  symbol: string;
  uri: string;
};

export type DbcMetadataCheck = {
  ok: boolean;
  blockers: string[];
  /** UTF-8 byte length of each trimmed value. */
  bytes: { name: number; symbol: number; uri: number };
  max: typeof DBC_METADATA_LIMITS;
  /** Trimmed values that would be sent on-chain. */
  values: { name: string; symbol: string; uri: string };
};

export const utf8ByteLength = (value: string): number =>
  new TextEncoder().encode(value).length;

export const checkDbcMetadata = (input: DbcMetadataInput): DbcMetadataCheck => {
  const values = {
    name: input.name.trim(),
    symbol: input.symbol.trim(),
    uri: input.uri.trim(),
  };
  const bytes = {
    name: utf8ByteLength(values.name),
    symbol: utf8ByteLength(values.symbol),
    uri: utf8ByteLength(values.uri),
  };
  const blockers: string[] = [];

  if (!values.name) {
    blockers.push('A token name is required.');
  } else if (bytes.name > DBC_METADATA_LIMITS.nameBytes) {
    blockers.push(
      `The token name is ${bytes.name} bytes. Metaplex accepts at most ${DBC_METADATA_LIMITS.nameBytes} UTF-8 bytes; shorten it.`,
    );
  }

  if (!values.symbol) {
    blockers.push('A token symbol is required.');
  } else if (bytes.symbol > DBC_METADATA_LIMITS.symbolBytes) {
    blockers.push(
      `The token symbol is ${bytes.symbol} bytes. Metaplex accepts at most ${DBC_METADATA_LIMITS.symbolBytes} UTF-8 bytes; shorten it.`,
    );
  }

  if (!values.uri) {
    blockers.push('An https metadata URI is required.');
  } else if (!/^https:\/\//i.test(values.uri)) {
    blockers.push('The metadata URI must start with https://.');
  } else if (bytes.uri > DBC_METADATA_LIMITS.uriBytes) {
    blockers.push(
      `The metadata URI is ${bytes.uri} bytes. Metaplex accepts at most ${DBC_METADATA_LIMITS.uriBytes} UTF-8 bytes; shorten it.`,
    );
  }

  return {
    ok: blockers.length === 0,
    blockers,
    bytes,
    max: DBC_METADATA_LIMITS,
    values,
  };
};

const METADATA_PROGRAM_ID = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';

/**
 * Turns a Metaplex CPI failure in simulation logs into a readable cause.
 * Returns null when the logs do not identify a known metadata length error,
 * so an unrelated failure is never mislabelled.
 */
export const describeMetadataSimulationFailure = (
  logs: string[] | null | undefined,
): string | null => {
  const text = (logs ?? []).join('\n');
  const failed = (code: string) =>
    new RegExp(`${METADATA_PROGRAM_ID}[^\\n]*failed: custom program error: 0x${code}`, 'i').test(
      text,
    );

  if (failed('d')) {
    return `Metaplex rejected the metadata URI as too long (custom 13 / UriTooLong; maximum ${DBC_METADATA_LIMITS.uriBytes} UTF-8 bytes).`;
  }
  if (failed('b')) {
    return `Metaplex rejected the token name as too long (custom 11 / NameTooLong; maximum ${DBC_METADATA_LIMITS.nameBytes} UTF-8 bytes).`;
  }
  if (failed('c')) {
    return `Metaplex rejected the token symbol as too long (custom 12 / SymbolTooLong; maximum ${DBC_METADATA_LIMITS.symbolBytes} UTF-8 bytes).`;
  }
  return null;
};
