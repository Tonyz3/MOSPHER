import { PublishingError } from '@/lib/publishing/errors';
import { readAiConfig } from '@/lib/ai/config';
import type { AiRuntimeConfig, AiTokenUsage } from '@/lib/ai/types';

/**
 * Provider transport.
 *
 * The application only ever calls a provider from the server. Keys are read
 * from server-only environment variables and are never placed in a response.
 * Both adapters ask for a JSON object; the caller validates every field again.
 */

export interface AiCompletionRequest {
  system: string;
  prompt: string;
  maxOutputTokens?: number;
  temperature?: number;
}

export interface AiCompletion {
  text: string;
  usage: AiTokenUsage;
}

export interface AiProvider {
  id: 'openai' | 'anthropic';
  model: string;
  complete(request: AiCompletionRequest): Promise<AiCompletion>;
}

type OpenAiResponse = {
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  error?: { message?: string; type?: string; code?: string };
};

type AnthropicResponse = {
  content?: { type?: string; text?: string }[];
  usage?: { input_tokens?: number; output_tokens?: number };
  error?: { message?: string; type?: string };
};

const readErrorBody = async (response: Response) => {
  try {
    const text = await response.text();
    return text.slice(0, 600);
  } catch {
    return '';
  }
};

const providerFailure = async (response: Response, provider: string) => {
  const body = await readErrorBody(response);
  if (response.status === 429) {
    return new PublishingError(
      'RATE_LIMITED',
      `The ${provider} account is rate limited. Try again later or use the deterministic analysis tools.`,
    );
  }
  if (response.status === 401 || response.status === 403) {
    return new PublishingError(
      'CONFIGURATION',
      `The ${provider} provider rejected the configured credentials. Check the server-side key and model access.`,
    );
  }
  if (response.status === 404) {
    return new PublishingError(
      'CONFIGURATION',
      `The ${provider} provider did not recognise the configured model or endpoint. Check MOSPHER_AI_MODEL and MOSPHER_AI_BASE_URL.`,
    );
  }
  if (response.status === 400 && /model/i.test(body)) {
    return new PublishingError(
      'CONFIGURATION',
      `The ${provider} provider rejected the configured model. Set MOSPHER_AI_MODEL to a model your account can access.`,
    );
  }
  return new PublishingError(
    'UPSTREAM',
    `The ${provider} provider returned HTTP ${response.status}. No editorial record was changed.`,
  );
};

const usageFrom = (
  inputTokens: number | undefined,
  outputTokens: number | undefined,
  totalTokens: number | undefined,
): AiTokenUsage => ({
  ...(typeof inputTokens === 'number' ? { inputTokens } : {}),
  ...(typeof outputTokens === 'number' ? { outputTokens } : {}),
  ...(typeof totalTokens === 'number'
    ? { totalTokens }
    : typeof inputTokens === 'number' && typeof outputTokens === 'number'
      ? { totalTokens: inputTokens + outputTokens }
      : {}),
});

const postJson = async (url: string, init: RequestInit, timeoutMs: number) => {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new PublishingError(
        'UPSTREAM',
        'The AI provider did not respond before the configured timeout. Nothing was published or changed.',
      );
    }
    throw new PublishingError(
      'UPSTREAM',
      'The AI provider could not be reached. Check server egress and provider configuration.',
    );
  }
};

const openAiProvider = (config: AiRuntimeConfig, key: string): AiProvider => ({
  id: 'openai',
  model: config.model,
  async complete(request) {
    const buildBody = (withResponseFormat: boolean) =>
      JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: request.system },
          { role: 'user', content: request.prompt },
        ],
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxOutputTokens ?? config.maxOutputTokens,
        ...(withResponseFormat ? { response_format: { type: 'json_object' } } : {}),
      });
    const headers = {
      'content-type': 'application/json',
      authorization: `Bearer ${key}`,
    };
    const url = `${config.baseUrl}/chat/completions`;
    let response = await postJson(
      url,
      { method: 'POST', headers, body: buildBody(true) },
      config.timeoutMs,
    );
    if (response.status === 400) {
      // Some compatible gateways do not implement response_format. Retry once
      // without it; the caller still validates the returned JSON.
      const body = await readErrorBody(response.clone());
      if (/response_format|json_object/i.test(body)) {
        response = await postJson(
          url,
          { method: 'POST', headers, body: buildBody(false) },
          config.timeoutMs,
        );
      }
    }
    if (!response.ok) throw await providerFailure(response, 'OpenAI');
    let payload: OpenAiResponse;
    try {
      payload = (await response.json()) as OpenAiResponse;
    } catch {
      throw new PublishingError('UPSTREAM', 'The AI provider returned an unreadable response.');
    }
    const text = payload.choices?.[0]?.message?.content;
    if (!text || !text.trim()) {
      throw new PublishingError('UPSTREAM', 'The AI provider returned an empty response.');
    }
    return {
      text,
      usage: usageFrom(
        payload.usage?.prompt_tokens,
        payload.usage?.completion_tokens,
        payload.usage?.total_tokens,
      ),
    };
  },
});

const anthropicProvider = (config: AiRuntimeConfig, key: string): AiProvider => ({
  id: 'anthropic',
  model: config.model,
  async complete(request) {
    const response = await postJson(
      `${config.baseUrl}/messages`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: request.maxOutputTokens ?? config.maxOutputTokens,
          temperature: request.temperature ?? 0.2,
          system: request.system,
          messages: [{ role: 'user', content: request.prompt }],
        }),
      },
      config.timeoutMs,
    );
    if (!response.ok) throw await providerFailure(response, 'Anthropic');
    let payload: AnthropicResponse;
    try {
      payload = (await response.json()) as AnthropicResponse;
    } catch {
      throw new PublishingError('UPSTREAM', 'The AI provider returned an unreadable response.');
    }
    const text = (payload.content ?? [])
      .filter((block) => block.type === 'text' || typeof block.text === 'string')
      .map((block) => block.text ?? '')
      .join('\n')
      .trim();
    if (!text) throw new PublishingError('UPSTREAM', 'The AI provider returned an empty response.');
    return {
      text,
      usage: usageFrom(payload.usage?.input_tokens, payload.usage?.output_tokens, undefined),
    };
  },
});

/** Return a configured provider, or null when no provider is configured. */
export const resolveProvider = (): AiProvider | null => {
  const config = readAiConfig();
  if (!config.configured) return null;
  if (config.provider === 'openai') {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) return null;
    return openAiProvider(config, key);
  }
  if (config.provider === 'anthropic') {
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    if (!key) return null;
    return anthropicProvider(config, key);
  }
  return null;
};

/** Extract a JSON object from a model response without trusting the wrapper. */
export const parseJsonObject = (text: string): Record<string, unknown> => {
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new PublishingError('UPSTREAM', 'The AI response did not contain a JSON object.');
  }
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new PublishingError('UPSTREAM', 'The AI response was not valid JSON.');
  }
};
