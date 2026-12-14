# AI provider readiness

MOSPHER's research and editorial helpers are server-side only. With no verified
provider they fall back to a **labelled deterministic source digest** and
deterministic editorial checks. The fallback is never presented as model output.

Current status in this workspace: **not live**. `npm run ai:verify` exits `2`
with "not configured": the value present for `OPENAI_API_KEY` does not match the
OpenAI key format and no `MOSPHER_AI_BASE_URL` gateway is configured. No request
has been sent to a provider, so the integration must not be described as live.

## 1. Supported providers

| Provider | `MOSPHER_AI_PROVIDER` | Default base URL | Authentication |
| --- | --- | --- | --- |
| OpenAI (or compatible gateway) | `openai` | `https://api.openai.com/v1` | `Authorization: Bearer <key>` |
| Anthropic | `anthropic` | `https://api.anthropic.com/v1` | `x-api-key: <key>` and `anthropic-version: 2023-06-01` |
| Disabled | `none` | — | No request; deterministic fallback |

The adapters send JSON-mode requests where the provider supports them and retry
once without `response_format` for compatible gateways that reject it.

## 2. Required environment

Set these **server-side only**. Never prefix them with `NEXT_PUBLIC_`.

```bash
MOSPHER_AI_PROVIDER=openai          # openai | anthropic | none
MOSPHER_AI_MODEL=<model-id>         # exact model your account can access
OPENAI_API_KEY=<server-side-key>    # or ANTHROPIC_API_KEY
MOSPHER_AI_BASE_URL=                # optional HTTPS gateway
```

Rules enforced by `lib/ai/config.ts`:

- No model name is guessed or hardcoded. `MOSPHER_AI_MODEL` is mandatory when a
  provider is enabled.
- An OpenAI key without a custom base URL must begin with `sk-`; an Anthropic key
  must begin with `sk-ant-`. A non-standard gateway key requires
  `MOSPHER_AI_BASE_URL`.
- The base URL must be HTTPS, except `localhost`/`127.0.0.1` for a local gateway.
- `MOSPHER_AI_PROVIDER=none` disables AI even when a key exists.
- With no provider variable, one is selected only if a recognised key is
  present; otherwise AI is off.

Optional controls:

| Variable | Default | Meaning |
| --- | --- | --- |
| `MOSPHER_AI_TIMEOUT_MS` | `30000` | Request timeout, 5–120 s |
| `MOSPHER_AI_MAX_OUTPUT_TOKENS` | `1400` | Output cap, 256–8000 |
| `MOSPHER_AI_HOURLY_REQUESTS` | `15` | Per-user hourly cap |
| `MOSPHER_AI_DAILY_REQUESTS` | `40` | Per-user daily cap |
| `MOSPHER_AI_CACHE_TTL_MINUTES` | `60` | Research cache TTL |
| `MOSPHER_AI_MAX_SOURCES` | `5` | External sources per request, 1–8 |
| `MOSPHER_AI_INPUT_PRICE_PER_MTOK` | unset | Optional cost estimate input price |
| `MOSPHER_AI_OUTPUT_PRICE_PER_MTOK` | unset | Optional cost estimate output price |

Deterministic fallbacks do not consume AI quota. Without both price variables,
the UI shows no monetary estimate rather than inventing one.

## 3. Verify a real provider request

When credentials are available:

```bash
npm run ai:verify
```

The script loads `.env.local`, asks the configured provider for a one-word reply,
and prints only the provider, model, latency, reply and token usage. It never
prints the key, base URL or prompt.

| Exit | Meaning |
| --- | --- |
| `0` | Provider accepted the credentials, model and endpoint |
| `2` | Not configured, or no usable adapter; fallback is active |
| `1` | Configured but the request failed (auth, model, quota, timeout) |

Only an exit `0` justifies saying the AI integration is live. Capture the
command output in the release evidence.

## 4. Fallback behaviour and labels

- Research without a provider returns a source digest assembled from the saved
  record and external sources, explicitly labelled deterministic.
- Editorial tools return deterministic checks and never claim an AI review.
- A configured provider failure is reported as an upstream error. The app does
  not silently replace a failed AI response with fabricated prose.
- Keys, base URLs and raw prompts are never included in API responses or client
  bundles.

## 5. Production checklist

1. Create a dedicated server-side key with a spending limit.
2. Confirm the model is available to that account.
3. Set the variables in the hosting provider's encrypted environment for
   Production and Preview.
4. Run `npm run ai:verify` against the deployed environment.
5. Check `/admin/ai` shows the expected provider, model and caps without keys.
6. Exercise one research request and confirm usage is recorded.
7. Rotate the key on a schedule and after any suspected exposure.
