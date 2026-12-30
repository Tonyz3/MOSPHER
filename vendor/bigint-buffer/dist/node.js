'use strict';

/*
 * MOSPHER security remediation for CVE-2025-3194 / GHSA-3gc7-fjrx-p6mg.
 *
 * This is the pure-JavaScript half of bigint-buffer 1.1.5, which is the only
 * half that ever runs when the optional native addon is unavailable. The
 * native binding is deliberately not loaded. All conversions below operate on
 * JavaScript strings and dynamically sized Buffers, so a short or long input
 * cannot overrun a fixed native allocation.
 *
 * The upstream package is Apache-2.0. Behaviour is intentionally identical to
 * its `converter === undefined` branches so @solana/buffer-layout-utils and
 * @solana/web3.js keep working unchanged.
 */

Object.defineProperty(exports, '__esModule', { value: true });

/**
 * Convert a little-endian buffer into a BigInt.
 * @param {Buffer} buf The little-endian buffer to convert.
 * @returns {bigint} A BigInt with the little-endian representation of buf.
 */
function toBigIntLE(buf) {
  const reversed = Buffer.from(buf);
  reversed.reverse();
  const hex = reversed.toString('hex');
  if (hex.length === 0) {
    return BigInt(0);
  }
  return BigInt(`0x${hex}`);
}
exports.toBigIntLE = toBigIntLE;

/**
 * Convert a big-endian buffer into a BigInt.
 * @param {Buffer} buf The big-endian buffer to convert.
 * @returns {bigint} A BigInt with the big-endian representation of buf.
 */
function toBigIntBE(buf) {
  const hex = Buffer.from(buf).toString('hex');
  if (hex.length === 0) {
    return BigInt(0);
  }
  return BigInt(`0x${hex}`);
}
exports.toBigIntBE = toBigIntBE;

/**
 * Convert a BigInt to a little-endian buffer.
 * @param {bigint} num The BigInt to convert.
 * @param {number} width The number of bytes in the resulting buffer.
 * @returns {Buffer} A little-endian buffer representation of num.
 */
function toBufferLE(num, width) {
  const hex = num.toString(16);
  const buffer = Buffer.from(hex.padStart(width * 2, '0').slice(0, width * 2), 'hex');
  buffer.reverse();
  return buffer;
}
exports.toBufferLE = toBufferLE;

/**
 * Convert a BigInt to a big-endian buffer.
 * @param {bigint} num The BigInt to convert.
 * @param {number} width The number of bytes in the resulting buffer.
 * @returns {Buffer} A big-endian buffer representation of num.
 */
function toBufferBE(num, width) {
  const hex = num.toString(16);
  return Buffer.from(hex.padStart(width * 2, '0').slice(0, width * 2), 'hex');
}
exports.toBufferBE = toBufferBE;
