# CoinGecko integration

MOSPHER uses CoinGecko server-side for the market board and market-wide
aggregates. The key never reaches the browser.

Current status: the configured paid **Analyst/Pro** key works. The last
verification returned `PASS` for ping, eight tracked assets and the global
endpoint. **The key expires on 31 December 2026**; replace it before then.

## 1. Configuration

| Variable | Values | Meaning |
| --- | --- | --- |
| `COINGECKO_API_KEY` | key string, or empty | Server-side only; never prefix with `NEXT_PUBLIC_` |
| `COINGECKO_API_TIER` | `demo` (default), `pro`/`paid`/`analyst` | Selects host and header that match the key |

Resolution in `lib/coingecko.ts`:

| Key | Tier | Base URL | Header |
| --- | --- | --- | --- |
| Present | `pro` / `paid` / `analyst` | `https://pro-api.coingecko.com/api/v3` | `x-cg-pro-api-key` |
| Present | `demo` or unset | `https://api.coingecko.com/api/v3` | `x-cg-demo-api-key` |
| Absent | public | `https://api.coingecko.com/api/v3` | none |

`COINGECKO_API_TIER` is ignored when no key is present. A Pro key sent to the
demo host (or the reverse) returns `401`/`403`; the error text tells the operator
to check that the tier matches the key.

## 2. Server-only handling

- The key is read only in `lib/coingecko.ts`, which is imported by server
  components and the markets API route.
- No client component imports the key or receives it in a payload.
- The build is checked for key material; the verification script prints only the
  endpoint tier, never the key.
- Do not add `NEXT_PUBLIC_` to either CoinGecko variable.

## 3. Requests, rate limits and caching

- Price request: `/coins/markets` for eight tracked IDs with 24h change and
  7-day sparkline.
- Aggregate request: `/global`.
- Timeout: 8 seconds per request.
- Cache: Next data cache revalidates every **30 seconds** with a key and
  **60 seconds** on the keyless public endpoint.
- Within one render, React `cache()` prevents the same snapshot from being
  fetched twice.

Error handling:

| Upstream | Behaviour |
| --- | --- |
| `429` | Labelled sample board; message says CoinGecko is rate-limiting and retries automatically |
| `5xx` | Labelled sample board; message says upstream error |
| Network/timeout | Labelled sample board; message says CoinGecko could not be reached |
| `401`/`403` | Configuration error identifying the tier/key mismatch |
| Partial asset list | The **whole** board falls back to labelled sample values, never a mix of live and sample prices |

Live data is never fabricated. When the board is sample data, the UI says so and
shows the reason. Sample sparklines are deterministic so server and client
renders agree.

## 4. Attribution and timestamps

- Asset links point to `https://www.coingecko.com/en/coins/<id>`.
- The board and detail pages label the source as CoinGecko when live and
  "sample"/"illustrative" when not.
- Per-asset `last_updated` is carried through to the UI.
- The aggregate `updated_at` is converted to the snapshot's `updatedAt`.
- The aggregate shown on MOSPHER is explicitly a tracked-asset aggregate, not a
  claim to be CoinGecko's global market cap.

Keep the CoinGecko attribution and source labels visible. Do not remove them to
make the board look self-sourced.

## 5. Verify

```bash
npm run coingecko:verify
```

Expected shape with the paid key:

```text
CoinGecko endpoint: pro (pro-api.coingecko.com)
PASS ping: ...
PASS /coins/markets: 8 tracked assets (BTC, ETH, BNB, SOL)
PASS /global: <n> active cryptocurrencies
CoinGecko connection and existing market-data endpoints passed. No key was printed.
```

Exit `0` means the host, header, key and both endpoints are working. A `401`/`403`
means the tier and key disagree; a `429` means the plan's rate limit was hit.

## 6. Key expiry: 31 December 2026

The current key expires at the end of **31 December 2026**. Before that date:

1. Create a replacement key in the CoinGecko developer dashboard on the same
   plan, or upgrade the plan first if the Analyst tier is changing.
2. Confirm the key type and set `COINGECKO_API_TIER` to match (`pro` for
   Analyst/Pro, `demo` for Demo).
3. Update `COINGECKO_API_KEY` in the hosting provider's encrypted environment
   for Production and Preview. Do not commit it or put it in `.env.example`.
4. Redeploy so the server picks up the new environment.
5. Run `npm run coingecko:verify` against the deployed environment.
6. Load `/markets` and `/markets/<symbol>` and confirm the live badge, source
   link and updated timestamp.
7. Revoke the old key after the new one is verified.

If the key expires before replacement, the site keeps working with clearly
labelled sample market values; it does not break or present stale data as live.
