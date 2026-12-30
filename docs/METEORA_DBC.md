# Meteora Dynamic Bonding Curve

MOSPHER supports **optional** creator token launches on Meteora's Dynamic
Bonding Curve (DBC), plus a read-only creator fee dashboard. Publishing a story
never requires a token, and a token is never an endorsement, a support mechanism
or a price claim.

Launch metadata is generated and hosted by MOSPHER using Supabase Storage; see
[`TOKEN_METADATA_HOSTING.md`](TOKEN_METADATA_HOSTING.md) for the bucket and
creator/publication attribution contract.

This document records what was verified against primary sources, what the code
does, and what is deliberately unavailable. Last reviewed **11 December 2026**.

## 1. Sources and versions

| Item | Value |
| --- | --- |
| DBC program (mainnet and devnet) | `dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN` |
| Pool authority | `FhVo3mqL8PW5pH5U2CN4XE33DokiyZnUwuGpH2hmHLuM` |
| SDK | `@meteora-ag/dynamic-bonding-curve-sdk` **2.0.1** (MIT) |
| Runtime | `@solana/web3.js` v1, `@solana/spl-token` v0.4 |
| Docs | Meteora DBC docs and the SDK's bundled `docs.md` |

The SDK is imported dynamically and used only on the server. It is not part of
the client bundle. No paid Meteora API, subscription or hosted indexer is used.
Pool and fee reads go directly to the configured Solana RPC.

## 2. Do we need a Meteora partnership?

No, for a **SOL-quoted SPL-token launch**. MOSPHER can create its own partner
`PoolConfig` permissionlessly with `createConfig2`; any payer can create a
config. No approval, allowlist or private key from Meteora is required.

A MOSPHER config would set:

- `fee_claimer` and `leftover_receiver` to MOSPHER-controlled addresses;
- wrapped SOL (`So11111111111111111111111111111111111111112`) as the quote mint;
- DAMM v2 migration (`MigrationOption.MET_DAMM_V2`);
- SPL Token (not Token-2022);
- quote-token fee collection;
- **zero** pool-creation fee;
- an explicit `creator_trading_fee_percentage`.

The config is created **once**, from an administrator session in
`/studio/tokens`, by the connected wallet. No operator keypair file is required:
the wallet is the payer and one signer, and a fresh config keypair is generated
in the browser and discarded after signing. An optional CLI path
(`npm run dbc:config`) remains for a funded local keypair. The app reads the
created config on-chain and evaluates policy. `docs/METEORA_DBC.md` and
`lib/solana/dbc.ts` are the source of truth for that policy.

## 3. Fee mechanics

| Phase | Who pays | Where the fee goes |
| --- | --- | --- |
| Bonding curve | Traders | Meteora protocol fee (20%), optional referral fee, then the remainder split between the pool creator and the config's partner (`fee_claimer`) by `creator_trading_fee_percentage` |
| After graduation (DAMM v2) | LPs / traders | DAMM v2 pool fees, not DBC creator trading fees |

Important limits:

- A creator earns a share of **trading fees on their DBC pool**, not a share of
  every token purchase everywhere. The dashboard says this explicitly.
- The protocol takes 20% of the trading fee. A referral, when present, takes 20%
  of the protocol portion. The remaining amount is split by the configured
  creator percentage.
- With an 80% creator share and no referral, a trading fee of `F` is split as:
  protocol `0.20F`, creator `0.64F` and partner `0.16F`. The 80/20 setting
  applies to the post-protocol remainder (`0.80F`), not to `F` itself.
- The partner share accrues to `fee_claimer`. Claiming it requires that signer.
  MOSPHER does not custody the signer. A wallet action in `/studio/tokens` lets
  the connected wallet claim partner fees **only when it equals the on-chain
  `fee_claimer`**; the server builds an unsigned transaction and the wallet
  signs. No arbitrary receiver is accepted.
- Creator fees are claimable by the **current on-chain pool creator**, who signs
  the claim with their own wallet. Creator and partner claims are strictly
  separate: the creator can never claim partner fees, and the fee claimer can
  never claim creator fees. The DBC program enforces the signer for both.
- The pool-creation fee is optional and can be zero. MOSPHER policy rejects a
  non-zero creation fee.
- The program stores fees, not trading volume. The UI shows eligible volume as
  **not published on-chain** rather than estimating it.

## 4. What the dashboard reads

`listCreatorDbcPools` uses `client.state`:

- `getPoolsByCreator` — pools really created by the connected wallet;
- `getPoolConfig` — quote mint, creator share, migration option, decimals;
- `getPoolFeeBreakdown` — unclaimed/claimed/total creator and partner fees;
- `getPoolQuoteTokenCurveProgress` — curve progress.

`migrationProgress` is mapped as:

| Value | Meaning |
| --- | --- |
| 0 | Bonding curve |
| 1 | Curve complete / post-bonding |
| 2 | Locked vesting |
| 3 | Migrated to DAMM v2 |

No balance, fee or pool is fabricated. If the RPC or an account read fails, the
UI shows an error or an unavailable state.

`listPartnerDbcPools` reads partner data separately with
`getPoolsByConfig`. It requires the connected wallet to equal the on-chain
`fee_claimer` before returning anything; the claim transaction is still checked
by the program when it is signed.

## 5. Creation flow

`POST /api/solana/dbc/create` builds an **unsigned** `createPool` transaction.
The flow is:

1. The browser generates a fresh mint keypair with `Keypair.generate()`.
2. The public key is sent to the API; the secret key never leaves the browser.
3. The API checks policy, rejects an existing mint address, compiles the
   transaction and refuses unless the only required signers are the creator
   wallet and the new mint keypair. It reads the network fee and runs a
   **read-only simulation**; a simulation error blocks approval.
4. The API returns the unsigned transaction plus an inspection record: mint,
   `PoolConfig`, payer, network fee, estimated total cost including rent,
   required signers and program ids.
5. The UI shows that record and waits. Nothing is signed on build.
6. Only after an explicit **Approve in wallet** does the browser partial-sign
   with the mint keypair and ask the connected wallet to sign and send. Discard
   destroys the mint keypair and drops the transaction.

The DBC program creates the SPL mint, Metaplex metadata and vaults itself. The
creator does not pre-create the mint.

### Metadata limits and `Custom: 13`

The DBC program forwards `name`, `symbol` and `uri` unchanged into Metaplex
`CreateMetadataAccountV3`, which measures them as **UTF-8 bytes**, not
JavaScript characters:

| Field | Maximum |
| --- | --- |
| name | 32 bytes |
| symbol | 10 bytes |
| uri | 200 bytes |

Exceeding any of these makes the `metaqbxx…` CPI fail with its own code:
`0xb` (11) `NameTooLong`, `0xc` (12) `SymbolTooLong`, `0xd` (13) `UriTooLong`.
The failed instruction is DBC's, so RPC reports a top-level
`InstructionError: [0, {"Custom":13}]`. That is **not** Meteora's
`PoolIsCompleted` (Anchor 6013). Only the logs identify the real program:

```
Program metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s failed: custom program error: 0xd
```

`lib/solana/dbc-metadata.ts` therefore checks byte lengths before a transaction
is built, the form shows per-field byte counters, and a simulation failure is
annotated with the decoded Metaplex cause when the logs prove it.

Creation stays disabled unless **all** of these are true:

- `SOLANA_CLUSTER=devnet`;
- `SOLANA_DBC_CONFIG_ADDRESS` points at a real `PoolConfig`;
- that config passes every policy check;
- `SOLANA_DBC_ENABLE_CREATE=true`;
- `SOLANA_DBC_VERIFIED=true` for the verified badge only.

The MOSPHER Devnet PoolConfig now exists at
`AXnJvRM17k1Hg3TqFCz9fdahjnUhEWcZnSQoSAUR1Cjp`, created by signature
`5yjMGrnQRtZHXmJ1aMJdBhHQmU8bBEHHBkx79pP8hCKJtkN3unhTZzABkQmBC4axDRUfv9phaVuKWzFyAaZtx2dq`.
It is registered in `SOLANA_DBC_CONFIG_ADDRESS` and passes the read-only policy
check. Creation remains disabled (`SOLANA_DBC_ENABLE_CREATE=false`) until a
funded Devnet launch has been simulated and completed. The verified badge stays
off until the launch and a creator-fee claim have succeeded.

### Wallet-signed creation

`POST /api/solana/dbc/config/prepare` (administrator only) builds an **unsigned**
`createConfig2` transaction. The flow mirrors token creation:

1. The browser generates a fresh config keypair with `Keypair.generate()`.
2. Only its public key goes to the API; the secret key never leaves the browser.
3. The API checks creation readiness, that the account does not already exist,
   that the RPC is Devnet, and that the wallet can cover rent, fee and buffer.
   It returns the unsigned transaction and exactly two required signers: the
   payer wallet and the config keypair.
4. The browser partial-signs with the config keypair.
5. The connected wallet signs as payer and sends.

`POST /api/solana/dbc/config/confirm` then verifies the result. A signature is
**not** accepted as proof: it checks the signature status, rejects a landed
error, confirms the transaction references the expected config and that the fee
payer matches the connected wallet, decodes the real `PoolConfig`, compares it
with the immutable template (fee claimer, leftover receiver, 80/20 split, zero
creation fee, DAMM v2, SPL, quote-token fees) and re-runs policy. The client
polls until `verified`, `failed`, or a bounded timeout.

The config keypair is held only in a `useRef` in the browser tab. It is never
rendered, logged, serialized to the server, stored or reused. If the browser tab
is closed before approval, nothing is lost: generate a new keypair.

## 6. Claim flow

`POST /api/solana/dbc/claim` re-reads the pool and refuses unless the connected
wallet is the current on-chain creator. It returns an unsigned
`claimCreatorTradingFeeToReceiver` transaction, which the creator signs.

`POST /api/solana/dbc/claim-partner` builds a partner claim for the connected
fee-claimer wallet. Before building it re-reads the `PoolConfig` and the pool and
refuses unless **all** of these hold:

- the on-chain `fee_claimer` equals `DBC_FEE_CLAIMER`;
- the connected wallet equals that on-chain `fee_claimer`;
- the pool's `config` equals `SOLANA_DBC_CONFIG_ADDRESS`;
- the program reports unclaimed partner fees (when the breakdown is readable).

The transaction is `claimPartnerTradingFeeToReceiver` with the fee claimer as
payer and the **fixed** receiver, so no arbitrary receiver can be supplied. For a
SOL-quoted pool the SDK creates and closes a temporary wSOL account derived from
the claimer, so exactly one signature is required. The route also asserts that
the compiled transaction has exactly that one required signer before returning
it. The wallet signs and sends.

Only fees the program reports as unclaimed can be claimed. There is no MOSPHER
ledger, no automatic payout and no key custody.

## 7. Devnet limits

- Meteora's automatic migration keeper is **mainnet-only**. A completed devnet
  curve does not graduate automatically. Use `https://migrator.meteora.ag/` manually.
- At least 10% of migrated liquidity must stay locked on day 1; DAMM v2 vesting
  locks are capped at 2 years.
- New configs cannot use `RateLimiter`; use a linear/exponential scheduler.
- Token decimals must be 6–9.
- DexScreener indexes mainnet only, so a devnet token may have no discoverable
  market. The UI says so instead of implying zero liquidity.
- No mainnet creation, no real-money flow and no mandatory publication fee is
  enabled.

## 8. Policy blockers

Creation is blocked when, among other checks:

- the cluster is not devnet;
- there is no valid config address or the config cannot be read;
- the quote mint is not wrapped SOL;
- the config has no usable fee claimer;
- migration is not DAMM v2;
- the token type is not SPL Token;
- decimals are outside 6–9;
- fees are collected in the output token;
- the config is a legacy version;
- the first-swap-with-minimum-fee path is enabled;
- the creator share is below the configured minimum or above 100;
- the pool-creation fee is non-zero.

Warnings (not blockers) cover a default leftover receiver, a partial creator
share, an unreadable creation fee and manual devnet migration.

## 9. Configuration

```dotenv
SOLANA_DBC_CONFIG_ADDRESS=
SOLANA_DBC_ENABLE_CREATE=false
SOLANA_DBC_VERIFIED=false
SOLANA_DBC_MIN_CREATOR_FEE_PERCENT=50
DBC_FEE_CLAIMER=<on-curve Devnet wallet that will sign partner claims>
DBC_LEFTOVER_RECEIVER=<valid 32-byte Devnet address, never the zero address>
```

Setting a config address alone does not enable creation. Setting
`SOLANA_DBC_ENABLE_CREATE=true` without a valid config still leaves creation
disabled, because policy is evaluated first.

### Creating the Devnet PoolConfig

The recommended path is wallet-signed and in-app: open `/studio/tokens` as an
administrator, connect a funded Devnet wallet, review the template and approve
the transaction in the wallet. No local keypair file is involved.

The **Prepare config transaction** control mirrors the server rules on the
client: it enables only for an administrator whose linked payout wallet matches
the connected wallet, on Devnet, with creation allowed and no config yet. Every
other state renders an explicit reason next to the disabled control — readiness
still loading, a status read failure, environment blockers, no wallet, a wrong
network, a wallet/profile mismatch, an already-configured config, or a
transaction already prepared or submitted. The button never silently disables
and the page never treats a signature as proof; confirmation still re-checks the
chain and the decoded config.

The template lives in `lib/solana/dbc-config-template.ts` so the web flow, the
API and the optional CLI create byte-identical configs. Enum values are mapped
explicitly and pinned by tests.

`npm run dbc:config` (`scripts/create-dbc-config.ts`) is an optional operator
CLI. Without `DBC_OPERATOR_KEYPAIR` it prints the template and cost and stops.
With a funded Devnet keypair it can build and, only with `--send --yes`, send the
creation. It refuses any cluster except Devnet, checks the RPC genesis hash and
the program deployment, and never prints key material. Its in-memory config
keypair signs once and is discarded.

| Role | Who | Why |
| --- | --- | --- |
| Operator payer | The connected wallet in `/studio/tokens`, or the keypair at `DBC_OPERATOR_KEYPAIR` for the CLI | Pays rent and fees and signs the creation transaction. Never stored by the app. |
| Partner fee claimer | `DBC_FEE_CLAIMER` | Accrues the partner share of trading fees. It must be the on-curve address of a wallet whose key can sign claims; an off-curve PDA or deposit-only treasury address cannot sign and would make the partner share permanently unclaimable. |
| Leftover receiver | `DBC_LEFTOVER_RECEIVER` | Receives any unallocated curve supply. The template sets leftover to zero, so nothing is expected to arrive. |
| Creator wallet | The end user who launches a token | Signs `createPool` and later creator-fee claims. It is not part of the config and is never custodied by MOSPHER. |

These roles are deliberately separate inputs. The script refuses to use
`SOLANA_TREASURY_ADDRESS` as the fee claimer unless
`DBC_ALLOW_TREASURY_AS_CLAIMER=true` is set explicitly.

```dotenv
# Optional: only needed for the CLI --send path. The in-app flow needs no keypair.
DBC_OPERATOR_KEYPAIR=/absolute/path/to/devnet-operator.json
DBC_FEE_CLAIMER=<dedicated Devnet wallet that can sign claims>
DBC_LEFTOVER_RECEIVER=<dedicated Devnet wallet, never the zero address>
```

```bash
npm run dbc:config                 # print template/policy/cost; no send
npm run dbc:config -- --send --yes # optional CLI send after explicit approval
```

The reviewed template is:

| Field | Value |
| --- | --- |
| Quote mint | Wrapped SOL `So11111111111111111111111111111111111111112` |
| Token program | SPL Token (not Token-2022) |
| Base decimals | 6 |
| Total supply | 1,000,000,000 (fixed; leftover 0) |
| Supply on migration | 20% |
| Migration | DAMM v2, `FixedBps25` (0.25%) |
| Migration quote threshold | 10 SOL |
| Fee collection | Quote token (SOL) |
| Bonding-curve fee | 500 bps → 100 bps over 10 periods / 3600 s |
| Dynamic fee | Off |
| Creator trading share | 80% of the non-protocol fee |
| Partner trading share | 20% of the non-protocol fee |
| Pool creation fee | 0 SOL |
| First swap with minimum fee | Off |
| Token update authority | Creator (metadata only, no mint authority) |
| Locked migration LP | 100% to the pool creator |
| Locked vesting | None |
| Activation | Timestamp |

Expected Devnet cost: **10,000 lamports** transaction fee (two signatures) plus
**3,028,200 lamports** rent for the 1,048-byte `PoolConfig` account, total
**3,038,200 lamports (0.0030382 SOL)**. The script requires a further 0.001 SOL
buffer, so the payer needs at least **0.0040382 SOL**. Rent stays locked while
the config exists. No priority fee is added by default.

The config is immutable. Changing a fee, curve, migration or liquidity value
means creating a new config and updating `SOLANA_DBC_CONFIG_ADDRESS`; existing
pools keep the config they were created with.

After creation, keep creation off and verify the read path:

```dotenv
SOLANA_DBC_CONFIG_ADDRESS=<printed by the script>
SOLANA_DBC_ENABLE_CREATE=false
```

```bash
npm run dbc:verify
```

The check exits 0 when the config exists and passes policy, even while the
creation switch is off.

There is one bootstrap constraint: the launch builder refuses unless
`SOLANA_DBC_ENABLE_CREATE=true`, so the first funded smoke test must run with
creation temporarily on and verification still off:

1. Keep `SOLANA_DBC_ENABLE_CREATE=false` and `SOLANA_DBC_VERIFIED=false` while
   reviewing this change.
2. Run `npm run dbc:verify`; it must report the config as readable and
   policy-compliant.
3. For the approved smoke test only, set `SOLANA_DBC_ENABLE_CREATE=true` and keep
   `SOLANA_DBC_VERIFIED=false`.
4. Fund a Devnet creator wallet, launch one token from `/studio/tokens`, then
   claim creator fees with that wallet. Exercise a partner claim with the
   fee-claimer wallet if that path is in scope.
5. On success, keep creation on and set `SOLANA_DBC_VERIFIED=true`. On any
   failure, set `SOLANA_DBC_ENABLE_CREATE=false` and `SOLANA_DBC_VERIFIED=false`
   immediately.

Do not set `SOLANA_DBC_VERIFIED=true` as a substitute for the smoke test; it only
lights the verified badge and is gated behind creation being on.

The Studio summary distinguishes the **on-chain** partner fee claimer decoded
from the config from the **expected** value in `DBC_FEE_CLAIMER`, and an
unreadable config from a missing one. A configured config whose read fails is
never reported as "not configured", and the setup terms label their template
values as targets.

## 10. Where creators find it

- The Studio navigation has **Tokens & launches**, and the Studio overview has a
  matching button.
- The story editor shows a **Meteora token launch** entry next to token
  association. It is a status summary and a link, not a second launch form.
- `/studio/tokens` is the single launch workspace: PoolConfig setup, readiness,
  required fields, fee terms, the unsigned launch, created pools, creator fee
  claims and MOSPHER partner fees.
- The PoolConfig setup panel advances through honest phases: missing →
  prepared → approval required → submitted → confirmed → verified. It never
  auto-submits and never treats a signature as verification.
- The partner-fee panel appears only when the connected wallet equals the on-chain
  fee claimer; every other wallet sees who the claimer is and nothing more.

The workspace always renders one of three states:

| State | Meaning | Controls |
| --- | --- | --- |
| Preview | No usable `PoolConfig`, so Devnet configuration and verification are pending | Form fields are editable for review; the launch button is disabled |
| Configuration ready | The config passed policy, but creation is switched off | Launch button remains disabled until a verified Devnet test |
| Launch enabled | Operator turned on creation | Launch button is active; the creator's wallet still signs |

The preview form never sends a request beyond reading status. It does not imply
that a token exists, and it never displays a mint until a real transaction has
been submitted.

## 11. Explicit non-goals

- No Pump.fun launch path. `lib/solana/pumpfun.ts` remains a hard-disabled stub.
- No automatic token creation.
- No key, seed-phrase or mint-keypair custody. No keypair file is read, and no
  secret is requested or stored.
- No in-app swap on devnet and no implied "buy to support" flow.
- No fabricated balances, earnings, claims or market data.
