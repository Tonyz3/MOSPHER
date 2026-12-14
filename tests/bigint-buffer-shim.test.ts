import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { toBigIntBE, toBigIntLE, toBufferBE, toBufferLE } from 'bigint-buffer';

const require = createRequire(import.meta.url);

// The project targets ES2017, so use BigInt() calls rather than literals.
const bi = (value: string | number) => BigInt(value);

test('bigint-buffer resolves to the audited pure-JavaScript shim', () => {
  const resolved = require.resolve('bigint-buffer');
  assert.match(resolved.replaceAll('\\', '/'), /vendor\/bigint-buffer\/dist\/node\.js$/);

  const source = readFileSync(resolved, 'utf8');
  assert.doesNotMatch(source, /node-gyp|require\('bindings'\)|require\("bindings"\)/);
  assert.doesNotMatch(source, /converter\.toBigInt|converter\.fromBigInt/);
});

test('toBigIntLE and toBigIntBE decode empty, short, exact and oversized buffers', () => {
  assert.equal(toBigIntLE(Buffer.alloc(0)), bi(0));
  assert.equal(toBigIntBE(Buffer.alloc(0)), bi(0));

  assert.equal(toBigIntLE(Buffer.from([1])), bi(1));
  assert.equal(toBigIntBE(Buffer.from([1])), bi(1));

  assert.equal(toBigIntLE(Buffer.from([1, 0, 0, 0, 0, 0, 0, 0])), bi(1));
  assert.equal(toBigIntBE(Buffer.from([0, 0, 0, 0, 0, 0, 0, 1])), bi(1));

  // 4 KiB is far larger than the native 8-byte path that carried the CVE.
  const oversized = Buffer.alloc(4096, 0xff);
  const expected = (bi(1) << bi(32768)) - bi(1);
  assert.equal(toBigIntLE(oversized), expected);
  assert.equal(toBigIntBE(oversized), expected);
});

test('buffer encoding matches little- and big-endian byte order', () => {
  assert.deepEqual(
    toBufferLE(bi('0x0102030405060708'), 8),
    Buffer.from([8, 7, 6, 5, 4, 3, 2, 1]),
  );
  assert.deepEqual(
    toBufferBE(bi('0x0102030405060708'), 8),
    Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]),
  );
  assert.deepEqual(toBufferLE(bi(1), 1), Buffer.from([1]));
  assert.deepEqual(toBufferBE(bi(1), 1), Buffer.from([1]));
});

test('all Solana layout widths round-trip through the shim', () => {
  const values = [bi(0), bi(1), bi(255), bi(256), bi('0xffffffffffffffff'), bi('123456789012345678901234567890')];

  for (const width of [1, 2, 4, 8, 16, 24, 32]) {
    for (const value of values) {
      if (value >= bi(1) << bi(width * 8)) continue;
      assert.equal(toBigIntLE(toBufferLE(value, width)), value, `LE width ${width}`);
      assert.equal(toBigIntBE(toBufferBE(value, width)), value, `BE width ${width}`);
    }
  }
});
