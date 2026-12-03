/**
 * Minimal base58 (Bitcoin alphabet) codec.
 *
 * Solana addresses and signatures are base58 strings. Keeping this local avoids
 * pulling a transitive dependency into the client bundle just to validate a
 * public key. Decoding is canonical-checked by callers: a 32-byte key must
 * round-trip to the same string, so malformed or non-canonical input is
 * rejected rather than silently coerced.
 */

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const INDEX = new Map<string, number>(
  [...ALPHABET].map((character, index) => [character, index]),
);

export class Base58Error extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'Base58Error';
  }
}

export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;

  const digits: number[] = [];
  for (let i = zeros; i < bytes.length; i += 1) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j += 1) {
      carry += digits[j] * 256;
      digits[j] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }

  let output = '1'.repeat(zeros);
  for (let i = digits.length - 1; i >= 0; i -= 1) output += ALPHABET[digits[i]];
  return output;
}

export function decodeBase58(value: string): Uint8Array {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Base58Error('Expected a non-empty base58 string.');
  }

  let zeros = 0;
  while (zeros < value.length && value[zeros] === '1') zeros += 1;

  const bytes: number[] = [];
  for (const character of value) {
    const digit = INDEX.get(character);
    if (digit === undefined) {
      throw new Base58Error('Contains a character that is not valid base58.');
    }
    let carry = digit;
    for (let i = 0; i < bytes.length; i += 1) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  const output = new Uint8Array(zeros + bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    output[zeros + bytes.length - 1 - i] = bytes[i];
  }
  return output;
}

export const decodeBase58Strict = (value: string, expectedLength: number): Uint8Array => {
  const bytes = decodeBase58(value);
  if (bytes.length !== expectedLength) {
    throw new Base58Error(`Expected ${expectedLength} bytes, received ${bytes.length}.`);
  }
  if (encodeBase58(bytes) !== value) {
    throw new Base58Error('The value is not a canonical base58 encoding.');
  }
  return bytes;
};

export const isPublicKeyString = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length < 32 || value.length > 44) return false;
  try {
    decodeBase58Strict(value, 32);
    return true;
  } catch {
    return false;
  }
};

export const isSignatureString = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length < 80 || value.length > 90) return false;
  try {
    decodeBase58Strict(value, 64);
    return true;
  } catch {
    return false;
  }
};
