# bigint-buffer (pure JavaScript)

This directory is a local, auditable replacement for the npm package
`bigint-buffer@1.1.5`, which is unmaintained and affected by
[CVE-2025-3194 / GHSA-3gc7-fjrx-p6mg](https://github.com/advisories/GHSA-3gc7-fjrx-p6mg)
(a buffer overflow in the optional native `toBigIntLE()` binding).

## Why this exists

`@solana/web3.js@1.x` and `@solana/buffer-layout-utils` depend on
`bigint-buffer`. There is no patched upstream release: 1.1.5 is the latest
version ever published. Upgrading to `@solana/web3.js@3` is a full API rewrite
(the package is now built on `@solana/kit`) and is not a safe release-prep
change for this codebase.

The vulnerable code is only the native addon. The package already falls back to
pure JavaScript whenever `bindings` cannot load a compiled binary, which is the
normal outcome on serverless platforms. This copy keeps that fallback and
removes the native path entirely, so the vulnerable C code cannot be loaded on
any machine.

## Behaviour

Identical to the upstream pure-JS branches:

- `toBigIntLE(buf)` / `toBigIntBE(buf)` read a dynamically sized buffer.
- `toBufferLE(num, width)` / `toBufferBE(num, width)` write a dynamically
  allocated buffer.
- Empty buffers decode to `0n`.

No native addon, no install script, no `bindings` dependency.

## How it is wired

`package.json` declares this directory as a dependency named
`bigint-buffer@1.1.6` and uses a `$bigint-buffer` override so every transitive
consumer resolves here. Unit tests live in
`tests/bigint-buffer-shim.test.ts`.

Upstream project: https://github.com/no2chem/bigint-buffer (Apache-2.0).
