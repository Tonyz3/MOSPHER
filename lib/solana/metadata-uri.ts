import { lookup } from 'node:dns/promises';
import { PublishingError } from '@/lib/publishing/errors';

/**
 * Validates the off-chain metadata document a DBC launch points at before a
 * transaction is built.
 *
 * Metaplex only stores the URI; wallets and explorers resolve it later. A URI
 * that 404s, serves HTML, or describes a different token produces a launch that
 * looks successful on-chain but is unusable and misleading. This validates
 * generated MOSPHER metadata as well as compatible pre-hosted creator metadata.
 */

export type MetadataFetch = (input: string, init?: RequestInit) => Promise<Response>;

export type MetadataUriCheck = {
  ok: boolean;
  blockers: string[];
  document?: Record<string, unknown>;
};

export type MetadataUriOptions = {
  fetchImpl?: MetadataFetch;
  timeoutMs?: number;
  /** Test seam; production uses DNS resolution to reject private addresses. */
  resolveHost?: (hostname: string) => Promise<string[]>;
  requireApplicationJson?: boolean;
};

const MAX_BYTES = 64 * 1024;
const DEFAULT_TIMEOUT_MS = 6_000;

const PRIVATE_HOST = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|::1$|\[::1\]$|.*\.local$|.*\.internal$)/i;
const PRIVATE_172 = /^172\.(1[6-9]|2\d|3[01])\./;
const CGNAT = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./;
const BENCHMARK = /^198\.(1[89])\./;

const isPrivateHost = (hostname: string) => {
  const host = hostname.toLowerCase();
  return (
    PRIVATE_HOST.test(host) ||
    PRIVATE_172.test(host) ||
    CGNAT.test(host) ||
    BENCHMARK.test(host) ||
    host === 'metadata.google.internal'
  );
};

/**
 * A public hostname can resolve to a private address (including encoded IPv4
 * forms such as 2130706433). Resolve once and refuse private answers. DNS
 * rebinding between this check and the fetch is still theoretically possible;
 * the caller is an authenticated creator and responses are size-capped, but a
 * pinned dispatcher would be stronger if this ever becomes anonymous.
 */
const isPrivateAddress = (address: string) => {
  const value = address.toLowerCase();
  if (value === '::' || value === '::1') return true;
  if (value.startsWith('fc') || value.startsWith('fd')) return true; // unique local
  if (/^fe[89ab]/.test(value)) return true; // link-local
  const mapped = value.startsWith('::ffff:') ? value.slice(7) : value;
  return isPrivateHost(mapped) || mapped === '0.0.0.0';
};

const defaultResolveHost = async (hostname: string) => {
  const answers = await lookup(hostname, { all: true, verbatim: true });
  return answers.map((answer) => answer.address);
};

const imageReference = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^(https:\/\/|ipfs:\/\/|ar:\/\/)/i.test(trimmed)) return null;
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (!parsed.hostname || isPrivateHost(parsed.hostname)) return null;
    } catch {
      return null;
    }
  }
  return trimmed;
};

const readBoundedText = async (response: Response) => {
  const declared = Number(response.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > MAX_BYTES) {
    throw new PublishingError('VALIDATION', 'The metadata document is larger than 64 KB.');
  }
  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).length > MAX_BYTES) {
      throw new PublishingError('VALIDATION', 'The metadata document is larger than 64 KB.');
    }
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new PublishingError('VALIDATION', 'The metadata document is larger than 64 KB.');
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
};

export const validateMetadataUri = async (
  input: { uri: string; name: string; symbol: string },
  options: MetadataUriOptions = {},
): Promise<MetadataUriCheck> => {
  const uri = input.uri.trim();
  const expectedName = input.name.trim();
  const expectedSymbol = input.symbol.trim();
  const blockers: string[] = [];

  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    return { ok: false, blockers: ['The metadata URI is not a valid URL.'] };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, blockers: ['The metadata URI must start with https://.'] };
  }
  if (isPrivateHost(parsed.hostname)) {
    return {
      ok: false,
      blockers: ['The metadata URI must resolve to a public host, not a private or local address.'],
    };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  const resolveHost = options.resolveHost ?? (options.fetchImpl ? undefined : defaultResolveHost);
  if (resolveHost) {
    try {
      const addresses = await resolveHost(hostname);
      if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
        return {
          ok: false,
          blockers: [
            'The metadata URI must resolve to a public host, not a private or local address.',
          ],
        };
      }
    } catch {
      return {
        ok: false,
        blockers: ['The metadata URI host could not be resolved.'],
      };
    }
  }

  const fetchImpl: MetadataFetch = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetchImpl(uri, {
      method: 'GET',
      // A redirect could downgrade to HTTP or pivot to a private address.
      redirect: 'error',
      signal: controller.signal,
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
  } catch {
    clearTimeout(timer);
    return {
      ok: false,
      blockers: ['The metadata URI could not be reached. Check that it is publicly available.'],
    };
  }
  clearTimeout(timer);

  if (!response.ok) {
    return {
      ok: false,
      blockers: [`The metadata URI returned HTTP ${response.status}. It must return the JSON document.`],
    };
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (!(options.requireApplicationJson ? /^application\/json\b/i : /^application\/(ld\+)?json\b/i).test(contentType)) {
    return {
      ok: false,
      blockers: ['The metadata URI must return JSON (content-type application/json).'],
    };
  }

  let document: Record<string, unknown>;
  try {
    const text = await readBoundedText(response);
    const parsedBody = JSON.parse(text) as unknown;
    if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
      return { ok: false, blockers: ['The metadata document must be a JSON object.'] };
    }
    document = parsedBody as Record<string, unknown>;
  } catch (error) {
    return {
      ok: false,
      blockers: [
        error instanceof PublishingError
          ? error.message
          : 'The metadata URI did not return valid JSON.',
      ],
    };
  }

  const name = typeof document.name === 'string' ? document.name.trim() : '';
  const symbol = typeof document.symbol === 'string' ? document.symbol.trim() : '';
  if (!name) blockers.push('The metadata document needs a name.');
  else if (name !== expectedName) {
    blockers.push(`The metadata name "${name}" does not match the token name "${expectedName}".`);
  }

  if (!symbol) blockers.push('The metadata document needs a symbol.');
  else if (symbol.toUpperCase() !== expectedSymbol.toUpperCase()) {
    blockers.push(
      `The metadata symbol "${symbol}" does not match the token symbol "${expectedSymbol}".`,
    );
  }

  if (!imageReference(document.image)) {
    blockers.push('The metadata document needs an image using https://, ipfs:// or ar://.');
  } else if (/^https:\/\//i.test(document.image as string)) {
    const imageUrl = document.image as string;
    const imageHost = new URL(imageUrl).hostname.replace(/^\[|\]$/g, '');
    let publicImageHost = true;
    if (resolveHost) {
      try {
        const addresses = await resolveHost(imageHost);
        publicImageHost = addresses.length > 0 && !addresses.some(isPrivateAddress);
      } catch {
        publicImageHost = false;
      }
    }
    if (!publicImageHost) {
      blockers.push('The token image must resolve to a public host.');
    } else {
      const imageController = new AbortController();
      const imageTimer = setTimeout(() => imageController.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
      try {
        const imageResponse = await fetchImpl(imageUrl, {
          method: 'GET', redirect: 'error', signal: imageController.signal,
          headers: { accept: 'image/*' }, cache: 'no-store',
        });
        if (imageResponse.status !== 200) blockers.push(`The token image returned HTTP ${imageResponse.status}; it must return HTTP 200.`);
        else if (!/^image\//i.test(imageResponse.headers.get('content-type') ?? '')) {
          blockers.push('The token image URL must return an image content type.');
        }
        await imageResponse.body?.cancel().catch(() => undefined);
      } catch {
        blockers.push('The token image URL could not be reached.');
      } finally {
        clearTimeout(imageTimer);
      }
    }
  }

  return { ok: blockers.length === 0, blockers, document };
};
