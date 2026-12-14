# Solana wallet and payments readiness

On-chain publication fees are implemented server-side for SOL and USDC, and the
browser now has a full wallet-connection flow. **Payments are disabled unless a
valid treasury address is configured.** A client can never unlock publishing by
claiming it paid: the publish gate reads a server-verified receipt.

Current state in this workspace (09 December 2026):

- Wallet connection, account switching, network warnings and the payment UI are
  implemented and covered by unit and Playwright tests. A visible **Connect
  wallet** entry is in the public header (desktop and mobile), the Studio header
  and the payout surface, while public reading never requires a wallet.
- `SOLANA_TREASURY_ADDRESS` is configured for this workspace and
  `npm run solana:verify` reports SOL and USDC payment readiness as PASS. No
  funded devnet settlement has been executed yet: the remaining blocker is a
  funded disposable payer wallet, not configuration.
- Verification is exercised against controlled RPC fixtures (signature, block
  time, payer, memo, treasury delta, USDC mint). Automated tests never use real
  funds.
- The configured devnet USDC mint
  (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`) was checked on 09 December
  2026: it exists on devnet, uses the SPL Token program and has 6 decimals. The
  configured RPC's genesis hash matches devnet.
- Creator payouts have **no ledger and no execution path**. `/studio/payouts`
  links and verifies a payout wallet, then states plainly that payout execution
  is unavailable. A publication fee is never treated as creator earnings.
- Creator **token** fees are separate from publication fees and live entirely
  on-chain in Meteora DBC. See `docs/METEORA_DBC.md`; the studio reads real
  pools and claims with the creator's own wallet only.

## 1. Wallet transports

| Transport | Wallets | Notes |
| --- | --- | --- |
| Injected provider | Phantom, Solflare, Backpack | Preferred when present; best `signAndSendTransaction` compatibility |
| Solana Wallet Standard | Any installed wallet exposing `standard:connect` plus `solana:signMessage` / `solana:signAndSendTransaction` | Discovered automatically; deduplicated against injected wallets |
| Mobile universal link | Phantom, Solflare, Backpack | Opens the current page in the wallet's in-app browser; no WalletConnect relay |

Every connection is explicit, every signature is approved inside the wallet, and
the app only receives a public address and signatures. **MOSPHER never asks for,
receives or stores a seed phrase or private key.**

WalletConnect / Reown AppKit is deliberately **not** used. It would add a second
connection stack, a project id, relay traffic and a React 19 peer-dependency
surface on top of the existing `@solana/web3.js` v1 flow, without adding a wallet
that the injected and Wallet Standard transports do not already reach. Mobile
browsers use each wallet's universal browse link instead.

The UI handles connect, disconnect, silent reconnect, account changes, a visible
network badge, network mismatch, wrong payer, rejected connection, locked wallet,
unsupported method, copy-address and a missing-wallet install path.

## 2. Required configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `SOLANA_CLUSTER` | `devnet` | `devnet`, `testnet` or `mainnet-beta` |
| `SOLANA_RPC_URL` | public cluster endpoint | RPC used for mint lookups and payment verification |
| `SOLANA_TREASURY_ADDRESS` | unset | Valid base58 destination; payments stay disabled without it |
| `SOLANA_USDC_MINT` | Circle devnet/mainnet mint | Required on testnet; USDC stays disabled without a valid mint |
| `SOLANA_FEE_SOL` | `0.01` | Fixed server-side SOL fee |
| `SOLANA_FEE_USDC` | `5` | Fixed server-side USDC fee |
| `SOLANA_PUBLICATION_FEE_REQUIRED` | `false` | When `true`, publishing requires a verified receipt |
| `SOLANA_WALLET_SECRET` | per-process secret | HMAC key for wallet-link challenges; set in production |

The RPC's genesis hash must match `SOLANA_CLUSTER`. A custom RPC cannot silently
settle a devnet intent on mainnet; the server refuses to build or verify a
payment when they disagree. Public RPCs rate-limit and can lag confirmation; use
a paid endpoint for anything beyond manual devnet testing.

## 3. Readiness probe

```bash
npm run solana:verify
```

It prints the cluster, whether the treasury is valid, whether the RPC genesis
matches, whether the USDC mint is a usable 6-decimal mint and which blockers
remain. It exits non-zero when SOL payments cannot be accepted. The same data is
available at `GET /api/solana/readiness`. Neither output contains the RPC URL or
any key.

A healthy devnet report from this workspace with the treasury configured:

```text
Cluster: devnet
Treasury configured: PASS
RPC genesis matches: PASS
USDC mint usable: PASS
SOL payments ready: PASS
USDC payments ready: PASS
Mandatory publication fee: off
```

Before a treasury is configured the same probe reports
`Treasury configured: FAIL`, `SOL payments ready: FAIL` and the blocker
`SOLANA_TREASURY_ADDRESS is not set, so no payment can be accepted.`

## 4. Creator payout wallet

Creator payouts are **not implemented**. There is no earnings ledger, no payout
queue and no automatic transfer. `/studio/payouts` is deliberately explicit
about that:

- It reuses the same challenge-and-signature ownership proof as `/studio/profile`.
  The user connects a wallet, signs the server-issued message, and the server
  verifies the Ed25519 signature before writing `profiles.wallet_address`.
- It shows the linked address, verification time, network and the supported
  assets for the configured cluster (SOL, plus USDC when a valid mint exists).
- It shows only real records. The "fee receipts you paid" table lists
  server-verified publication fees and is labelled **not earnings**; balances,
  pending payouts and paid-out totals read "not available" or "0 recorded"
  rather than a fabricated number.
- Unlinking is a two-step confirmation and immediately blocks wallet-backed
  actions until a wallet is linked again.

A future payout executor must add its own ledger and operator review. It must not
reuse the publication-fee receipt as an earnings balance, and it must never pay
out automatically.

## 5. What the verifier checks

`app/api/solana/payments/[id]/verify` fetches the transaction with
`commitment: 'confirmed'` and then `lib/solana/verification.ts` requires **all**
of the following before recording a receipt:

1. The RPC returned transaction metadata.
2. `meta.err` is empty; a failed transaction never settles.
3. The returned signatures include the submitted signature.
4. `blockTime` is present (an unconfirmed transaction has no settlement time).
5. The block time is not more than 5 minutes before the intent was created.
6. The block time is not more than 10 minutes after the intent expired.
7. The fee payer is the wallet linked to the creator account and signed.
8. A Memo instruction contains the intent reference.
9. For SOL, the treasury's lamport delta is at least the exact required amount.
10. For USDC, the treasury-owned token accounts for the configured mint gained at
    least the exact base-unit amount.

A missing or unconfirmed transaction returns a retryable error and records
nothing. Underpayment, wrong payer, wrong memo, wrong mint, replay and expired
intents are rejected. The payment store settles an intent once; a replayed
signature cannot create a second receipt. The browser's success message and any
client-supplied address are never treated as proof.

`lib/solana/fee-gate.ts` is the only publish gate. It reads the service catalogue
and the server-side receipt. If a fee is mandatory and no treasury is configured,
publishing is **blocked** rather than silently waived.

## 6. Funded devnet verification

Do this only with disposable devnet wallets. The required values must be real,
verified values; do not invent a treasury address or mint.

1. Generate a payer wallet and a separate treasury wallet, then fund the payer
   from `https://faucet.solana.com`. The public RPC airdrop endpoint is not
   reliable here.
2. Set `SOLANA_CLUSTER=devnet`, `SOLANA_RPC_URL` to a devnet RPC you control and
   `SOLANA_TREASURY_ADDRESS` to the treasury address.
3. Run `npm run solana:verify` and confirm `SOL payments ready: PASS` and
   `USDC mint usable: PASS`.
4. Keep `SOLANA_PUBLICATION_FEE_REQUIRED=false` until the whole flow passes.
5. Sign in, open `/studio/profile`, connect the payer wallet and sign the link
   challenge. Confirm the shortened address, copy it, switch accounts once and
   switch back.
6. Create a draft and start a publication-fee intent. Confirm the UI shows the
   purpose, amount, asset, network, full recipient, expiry and status.
7. Approve the exact SOL transfer in the wallet. Confirm the signature appears,
   then the server records the receipt and the draft can publish.
8. Repeat for USDC. The treasury must be able to receive the configured mint; a
   missing associated token account is created by the payment transaction and
   funded by the payer.
9. Negative checks, each of which must leave publishing blocked:
   - reject the wallet request;
   - switch the wallet to the wrong network;
   - submit an unconfirmed signature;
   - underpay;
   - pay from a different wallet;
   - omit or alter the memo;
   - replay a used signature;
   - submit an expired intent.
10. Record the signatures and the before/after treasury balances as release
    evidence.

## 7. Mainnet checklist

Do not enable mainnet because a devnet test passed. Before mainnet:

- Use a dedicated treasury key held in a controlled signer, never in the app
  repository or a client bundle.
- Use a paid, rate-limit-safe RPC and confirm its genesis hash.
- Confirm the canonical USDC mint and that the treasury can receive it.
- Set a low fee first, verify the exact base-unit conversion, then raise it.
- Keep `SOLANA_PUBLICATION_FEE_REQUIRED` off until a real payment has been
  observed end to end in staging.
- Monitor verification failures, RPC lag and replay attempts.
- Refund execution and creator payouts are **not implemented**. Do not promise
  them. A refund records a state only, and `/studio/payouts` links a destination
  without executing a payout or showing an invented balance.
- Never use real funds in automated tests. Use fixtures.

## 8. Commands and coverage

```bash
npm test                 # wallet helpers, readiness, verification and payment store
npm run solana:verify    # live read-only configuration probe
npm run typecheck
npm run lint
npm run build
npm run test:e2e:local   # includes the wallet connect/copy/reject/change suite
```

Coverage includes matched payments, underpayment, failed transactions, missing
confirmation, wrong payer, wrong signature, missing memo, USDC mint/owner deltas,
cluster genesis separation, fee parsing, replay protection, wallet formatting,
network mapping, error translation, readiness evaluation, the visible header
wallet entry, checkout's verified-wallet prerequisite, the payout page's
unavailable-execution state, a real Ed25519 ownership signature, pending checkout
intent creation, connect, copy, account change, disconnect, rejection and the
no-wallet state.
