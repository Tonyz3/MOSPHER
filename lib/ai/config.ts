import { PublishingError } from '@/lib/publishing/errors';
import type { AiRuntimeConfig } from '@/lib/ai/types';

/**
 * Server-only AI configuration.
 *
 * The browser never receives a provider key. When no key is present the app
 * stays fully usable: research falls back to a labelled source digest and the
 * editorial tools fall back to deterministic checks. That is deliberately not
 * presented as AI output.
 */

const numberInRange = (value: string | undefined, fallback: number, min: number, max: number) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
};

const optionalNumber = (value: string | undefined) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

export const aiProviderBaseUrl = (provider: 'openai' | 'anthropic') =>
  provider === 'openai' ? 'https://api.openai.com/v1' : 'https://api.anthropic.com/v1';

const configuredProvider = (): 'openai' | 'anthropic' | 'none' => {
  const explicit = (process.env.MOSPHER_AI_PROVIDER ?? '').trim().toLowerCase();
  if (explicit === 'openai' || explicit === 'anthropic') return explicit;
  if (explicit === 'none' || explicit === 'disabled') return 'none';
  if (explicit) {
    throw new PublishingError(
      'CONFIGURATION',
      'MOSPHER_AI_PROVIDER must be openai, anthropic or none.',
    );
  }
  if (process.env.OPENAI_API_KEY?.trim()) return 'openai';
  if (process.env.ANTHROPIC_API_KEY?.trim()) return 'anthropic';
  return 'none';
};

export const readAiConfig = (): AiRuntimeConfig => {
  const provider = configuredProvider();
  const base = {
    timeoutMs: numberInRange(process.env.MOSPHER_AI_TIMEOUT_MS, 30_000, 5_000, 120_000),
    maxOutputTokens: numberInRange(process.env.MOSPHER_AI_MAX_OUTPUT_TOKENS, 1_400, 256, 8_000),
    dailyRequests: numberInRange(process.env.MOSPHER_AI_DAILY_REQUESTS, 40, 1, 1_000),
    hourlyRequests: numberInRange(process.env.MOSPHER_AI_HOURLY_REQUESTS, 15, 1, 500),
    cacheTtlMinutes: numberInRange(process.env.MOSPHER_AI_CACHE_TTL_MINUTES, 60, 0, 1_440),
    maxResearchSources: numberInRange(process.env.MOSPHER_AI_MAX_SOURCES, 5, 1, 8),
  };

  if (provider === 'none') {
    return {
      provider,
      model: '',
      baseUrl: '',
      configured: false,
      ...base,
      inputPricePerMillion: optionalNumber(process.env.MOSPHER_AI_INPUT_PRICE_PER_MTOK),
      outputPricePerMillion: optionalNumber(process.env.MOSPHER_AI_OUTPUT_PRICE_PER_MTOK),
    };
  }

  const key =
    provider === 'openai'
      ? process.env.OPENAI_API_KEY?.trim()
      : process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) {
    throw new PublishingError(
      'CONFIGURATION',
      `MOSPHER_AI_PROVIDER=${provider} requires ${
        provider === 'openai' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY'
      }. Set it server-side; never expose it to the browser.`,
    );
  }

  const requestedBase = (process.env.MOSPHER_AI_BASE_URL ?? '').trim();
  const expectedPrefix = provider === 'openai' ? 'sk-' : 'sk-ant-';
  if (!requestedBase && !key.startsWith(expectedPrefix)) {
    throw new PublishingError(
      'CONFIGURATION',
      `${
        provider === 'openai' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY'
      } does not look like an ${provider === 'openai' ? 'OpenAI' : 'Anthropic'} key. Expected a value beginning with ${expectedPrefix}. If you use a compatible gateway, set MOSPHER_AI_BASE_URL and its gateway key instead.`,
    );
  }

  const model = (process.env.MOSPHER_AI_MODEL ?? '').trim();
  if (!model) {
    throw new PublishingError(
      'CONFIGURATION',
      'Set MOSPHER_AI_MODEL to a model that your provider account can access. No model name is guessed by the application.',
    );
  }

  const baseUrl = requestedBase || aiProviderBaseUrl(provider);
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new PublishingError('CONFIGURATION', 'MOSPHER_AI_BASE_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new PublishingError(
      'CONFIGURATION',
      'MOSPHER_AI_BASE_URL must use HTTPS (localhost is allowed for local gateways).',
    );
  }

  return {
    provider,
    model,
    baseUrl: baseUrl.replace(/\/+$/, ''),
    configured: true,
    ...base,
    inputPricePerMillion: optionalNumber(process.env.MOSPHER_AI_INPUT_PRICE_PER_MTOK),
    outputPricePerMillion: optionalNumber(process.env.MOSPHER_AI_OUTPUT_PRICE_PER_MTOK),
  };
};

/** Safe public status for UI. No key, base URL or secret is included. */
export const publicAiStatus = () => {
  try {
    const config = readAiConfig();
    return {
      configured: config.configured,
      provider: config.provider,
      model: config.configured ? config.model : '',
      dailyRequests: config.dailyRequests,
      hourlyRequests: config.hourlyRequests,
      maxResearchSources: config.maxResearchSources,
      pricingConfigured: Boolean(config.inputPricePerMillion || config.outputPricePerMillion),
    };
  } catch (error) {
    return {
      configured: false,
      provider: 'none' as const,
      model: '',
      dailyRequests: 40,
      hourlyRequests: 15,
      maxResearchSources: 5,
      pricingConfigured: false,
      configurationError:
        error instanceof PublishingError ? error.message : 'AI configuration is invalid.',
    };
  }
};

export const estimateCost = (
  inputTokens: number | undefined,
  outputTokens: number | undefined,
  config: Pick<AiRuntimeConfig, 'inputPricePerMillion' | 'outputPricePerMillion'>,
) => {
  if (!config.inputPricePerMillion && !config.outputPricePerMillion) return undefined;
  const input = ((inputTokens ?? 0) / 1_000_000) * (config.inputPricePerMillion ?? 0);
  const output = ((outputTokens ?? 0) / 1_000_000) * (config.outputPricePerMillion ?? 0);
  return Number((input + output).toFixed(6));
};

/**
 * Pure usage-limit check. Cached records are excluded by the caller, so a cache
 * hit never consumes quota. Returns the user-facing reason when a cap is hit.
 */
export const usageBudgetError = (
  counts: { lastHour: number; lastDay: number },
  config: Pick<AiRuntimeConfig, 'hourlyRequests' | 'dailyRequests'>,
): string | null => {
  if (counts.lastHour >= config.hourlyRequests) {
    return `Hourly AI limit reached (${config.hourlyRequests}). Deterministic tools remain available; try again later.`;
  }
  if (counts.lastDay >= config.dailyRequests) {
    return `Daily AI limit reached (${config.dailyRequests}). Deterministic tools remain available; try again later.`;
  }
  return null;
};
