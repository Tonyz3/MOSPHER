import { lookup } from 'node:dns/promises';
import { PublishingError } from '@/lib/publishing/errors';
import { sanitizeAiText } from '@/lib/ai/safety';
import type { AiSourceDocument } from '@/lib/ai/types';

/**
 * Safe external-source retrieval.
 *
 * Only public HTTP(S) documents on ports 80/443 are fetched. Private addresses,
 * credentials, local hostnames and cloud metadata endpoints are rejected before
 * and after DNS resolution. Redirects are followed manually and re-validated.
 * The extracted text is capped and treated as untrusted data downstream.
 */

const MAX_BYTES = 1_500_000;
const MAX_TEXT = 12_000;
const USER_AGENT = 'MOSPHER-Research/1.0 (+https://mospher.example/standards)';

const privateIpv4 = (address: string) => {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
};

export const isPrivateAddress = (address: string): boolean => {
  const value = address.toLowerCase().split('%')[0];
  if (value.includes(':')) {
    if (value === '::' || value === '::1') return true;
    if (value.startsWith('fc') || value.startsWith('fd')) return true;
    if (value.startsWith('fe8') || value.startsWith('fe9') || value.startsWith('fea') || value.startsWith('feb')) {
      return true;
    }
    if (value.startsWith('::ffff:')) return isPrivateAddress(value.slice(7));
    return false;
  }
  return privateIpv4(value);
};

const blockedHostname = (hostname: string) => {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === '169.254.169.254'
  );
};

/** Pure structural URL check used by request validation and tests. */
export const parseHttpUrl = (raw: string): string | null => {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (blockedHostname(url.hostname)) return null;
  if (url.port && url.port !== '80' && url.port !== '443') return null;
  if (url.hostname.startsWith('[') && isPrivateAddress(url.hostname.slice(1, -1))) return null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname) && isPrivateAddress(url.hostname)) return null;
  url.hash = '';
  return url.toString();
};

const assertResolvablePublicHost = async (url: URL) => {
  if (blockedHostname(url.hostname)) {
    throw new PublishingError('VALIDATION', 'Private and local source URLs are not allowed.');
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname) || url.hostname.includes(':')) {
    if (isPrivateAddress(url.hostname)) {
      throw new PublishingError('VALIDATION', 'Private source addresses are not allowed.');
    }
    return;
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(url.hostname, { all: true });
  } catch {
    throw new PublishingError('UPSTREAM', `Could not resolve ${url.hostname}.`);
  }
  if (addresses.length === 0) {
    throw new PublishingError('UPSTREAM', `Could not resolve ${url.hostname}.`);
  }
  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new PublishingError('VALIDATION', 'The source resolves to a private address and was not fetched.');
  }
};

const decodeEntities = (value: string) =>
  value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&[a-z]+;/gi, ' ');

const firstMatch = (html: string, patterns: RegExp[]) => {
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeEntities(match[1].replace(/<[^>]+>/g, ' ').trim());
  }
  return '';
};

export const extractDocument = (html: string, url: string) => {
  const title =
    firstMatch(html, [
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i,
      /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)/i,
      /<title[^>]*>([\s\S]*?)<\/title>/i,
      /<h1[^>]*>([\s\S]*?)<\/h1>/i,
    ]) || new URL(url).hostname;
  const publisher =
    firstMatch(html, [
      /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i,
      /<meta[^>]+name=["']application-name["'][^>]+content=["']([^"']+)/i,
    ]) || new URL(url).hostname.replace(/^www\./, '');
  const publishedAt =
    firstMatch(html, [
      /<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)/i,
      /<meta[^>]+name=["']date["'][^>]+content=["']([^"']+)/i,
      /"datePublished"\s*:\s*"([^"]+)"/i,
      /<time[^>]+datetime=["']([^"']+)/i,
    ]) || undefined;

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form[\s\S]*?<\/form>/gi, ' ')
    .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const text = sanitizeAiText(decodeEntities(cleaned).replace(/[ \t]{2,}/g, ' '), MAX_TEXT);
  return {
    title: sanitizeAiText(title, 300),
    publisher: sanitizeAiText(publisher, 160),
    publishedAt: publishedAt && !Number.isNaN(new Date(publishedAt).getTime()) ? new Date(publishedAt).toISOString() : undefined,
    text,
    wordCount: text ? text.split(/\s+/).length : 0,
  };
};

const readLimited = async (response: Response) => {
  const length = Number(response.headers.get('content-length') ?? 0);
  if (length > MAX_BYTES) {
    throw new PublishingError('UPSTREAM', 'The source document is too large to analyse safely.');
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new PublishingError('UPSTREAM', 'The source document is too large to analyse safely.');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
};

export const fetchSourceDocument = async (
  rawUrl: string,
  id: string,
  timeoutMs = 15_000,
): Promise<AiSourceDocument> => {
  const parsedValue = parseHttpUrl(rawUrl);
  if (!parsedValue) {
    throw new PublishingError('VALIDATION', 'Use a public http(s) source URL.');
  }
  let url = new URL(parsedValue);
  const fetchedAt = new Date().toISOString();

  for (let redirect = 0; redirect < 3; redirect += 1) {
    await assertResolvablePublicHost(url);
    const response = await fetch(url, {
      redirect: 'manual',
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml,text/plain;q=0.8',
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new PublishingError('UPSTREAM', 'The source returned a redirect without a location.');
      }
      const next = new URL(location, url);
      const validated = parseHttpUrl(next.toString());
      if (!validated) {
        throw new PublishingError('VALIDATION', 'The source redirected to a disallowed URL.');
      }
      url = new URL(validated);
      continue;
    }

    if (!response.ok) {
      throw new PublishingError('UPSTREAM', `The source returned HTTP ${response.status}.`);
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType && !/text\/html|text\/plain|application\/xhtml/i.test(contentType)) {
      throw new PublishingError('VALIDATION', 'Only public HTML or plain-text sources are supported.');
    }
    const html = await readLimited(response);
    const document = extractDocument(html, url.toString());
    if (document.text.length < 80) {
      throw new PublishingError('UPSTREAM', 'The source did not expose enough readable article text.');
    }
    return {
      id,
      url: url.toString(),
      title: document.title,
      publisher: document.publisher,
      ...(document.publishedAt ? { publishedAt: document.publishedAt } : {}),
      fetchedAt,
      excerpt: document.text,
      wordCount: document.wordCount,
      state: 'fetched',
    };
  }

  throw new PublishingError('UPSTREAM', 'The source redirected too many times.');
};

export const unavailableSource = (
  rawUrl: string,
  id: string,
  error: unknown,
): AiSourceDocument => {
  const parsed = parseHttpUrl(rawUrl);
  return {
    id,
    url: parsed ?? rawUrl,
    publisher: (() => {
      try {
        return new URL(parsed ?? rawUrl).hostname.replace(/^www\./, '');
      } catch {
        return 'Unknown publisher';
      }
    })(),
    title: 'Source unavailable',
    fetchedAt: new Date().toISOString(),
    excerpt: '',
    wordCount: 0,
    state: 'unavailable',
    error: error instanceof PublishingError ? error.message : 'The source could not be fetched.',
  };
};
