import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DBC_METADATA_LIMITS,
  checkDbcMetadata,
  describeMetadataSimulationFailure,
  utf8ByteLength,
} from '@/lib/solana/dbc-metadata';

/**
 * Metaplex measures metadata as UTF-8 bytes, not JavaScript characters. These
 * tests pin the exact boundaries that produced `Custom: 13` (UriTooLong) on the
 * first Devnet launch attempt.
 */

const META_PROGRAM = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';
const DBC_PROGRAM = 'dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN';
const HTTPS = 'https://example.com/';
const validUri = 'https://example.com/mospher-devnet-test.json';
const uriOfBytes = (bytes: number) =>
  `${HTTPS}${'a'.repeat(bytes - HTTPS.length - '.json'.length)}.json`;

const base = { name: 'MOSPHER Devnet Test', symbol: 'MSPHTEST', uri: validUri };

describe('DBC metadata limits', () => {
  it('accepts a URI of exactly 200 bytes', () => {
    const uri = uriOfBytes(200);
    assert.equal(utf8ByteLength(uri), 200);
    assert.equal(checkDbcMetadata({ ...base, uri }).ok, true);
  });

  it('rejects a 201-byte URI with the Metaplex limit', () => {
    const check = checkDbcMetadata({ ...base, uri: uriOfBytes(201) });
    assert.equal(check.ok, false);
    assert.match(check.blockers.join(' '), /201 bytes/);
    assert.match(check.blockers.join(' '), /200 UTF-8 bytes/);
  });

  it('counts UTF-8 bytes, not characters, for the name', () => {
    const name = '🌐'.repeat(20); // 20 characters, 80 bytes
    assert.equal(name.length, 40); // UTF-16 code units
    assert.equal(utf8ByteLength(name), 80);
    const check = checkDbcMetadata({ ...base, name });
    assert.equal(check.ok, false);
    assert.match(check.blockers.join(' '), /80 bytes/);
  });

  it('accepts a 32-byte name and rejects 33 bytes', () => {
    assert.equal(checkDbcMetadata({ ...base, name: 'a'.repeat(32) }).ok, true);
    const check = checkDbcMetadata({ ...base, name: 'a'.repeat(33) });
    assert.equal(check.ok, false);
    assert.match(check.blockers.join(' '), /33 bytes/);
  });

  it('accepts a 10-byte symbol and rejects 11 bytes', () => {
    assert.equal(checkDbcMetadata({ ...base, symbol: 'a'.repeat(10) }).ok, true);
    const check = checkDbcMetadata({ ...base, symbol: 'a'.repeat(11) });
    assert.equal(check.ok, false);
    assert.match(check.blockers.join(' '), /11 bytes/);
  });

  it('requires https and non-empty fields', () => {
    assert.equal(checkDbcMetadata({ ...base, uri: 'http://example.com/x' }).ok, false);
    assert.equal(checkDbcMetadata({ name: '', symbol: '', uri: '' }).ok, false);
  });

  it('checks trimmed values and returns them for sending', () => {
    const check = checkDbcMetadata({
      name: '  MOSPHER Devnet Test  ',
      symbol: ' MSPHTEST ',
      uri: `  ${validUri}  `,
    });
    assert.equal(check.ok, true);
    assert.deepEqual(check.values, base);
  });

  it('exposes the limits used by the UI', () => {
    assert.deepEqual(DBC_METADATA_LIMITS, {
      nameBytes: 32,
      symbolBytes: 10,
      uriBytes: 200,
    });
  });
});

describe('Metaplex simulation error decoding', () => {
  const invoke = `Program ${META_PROGRAM} invoke [2]`;
  const fail = (code: string) =>
    `Program ${META_PROGRAM} failed: custom program error: 0x${code}`;

  it('decodes custom 13 from the metadata program as UriTooLong', () => {
    const diagnosis = describeMetadataSimulationFailure([
      invoke,
      fail('d'),
      `Program ${DBC_PROGRAM} failed: custom program error: 0xd`,
    ]);
    assert.match(diagnosis ?? '', /URI/);
    assert.match(diagnosis ?? '', /custom 13/);
  });

  it('decodes custom 11 and 12', () => {
    assert.match(describeMetadataSimulationFailure([fail('b')]) ?? '', /name/);
    assert.match(describeMetadataSimulationFailure([fail('c')]) ?? '', /symbol/);
  });

  it('does not attribute a DBC-only custom 13 to Metaplex', () => {
    const diagnosis = describeMetadataSimulationFailure([
      `Program ${DBC_PROGRAM} failed: custom program error: 0xd`,
    ]);
    assert.equal(diagnosis, null);
  });

  it('returns null for unrelated logs', () => {
    assert.equal(describeMetadataSimulationFailure(null), null);
    assert.equal(describeMetadataSimulationFailure([invoke, 'Program log: ok']), null);
  });
});
