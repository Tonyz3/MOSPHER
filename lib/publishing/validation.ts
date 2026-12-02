import { ASSET_META } from '@/lib/content/assets';
import { storyCategories } from '@/lib/content/stories';
import type { StoryCategory, Verification } from '@/lib/types';
import { PublishingError } from '@/lib/publishing/errors';
import type { ArticleInput, ArticleSource } from '@/lib/publishing/types';

const allowedCategories = storyCategories.filter(
  (category): category is StoryCategory => category !== 'All',
);

const allowedVerifications: Verification[] = [
  'verified',
  'unverified',
  'disputed',
  'corrected',
  'retracted',
];

const assetSymbols = new Set(ASSET_META.map((asset) => asset.symbol));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const string = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const boolean = (value: unknown, fallback = false) =>
  typeof value === 'boolean' ? value : fallback;

export const slugify = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'story';

export const readMinutes = (body: string) => {
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  return Math.min(60, Math.max(1, Math.ceil(words / 200)));
};

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'MO';

const normaliseUrl = (value: string) => {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
};

export function validateArticleInput(payload: unknown): ArticleInput {
  if (!isRecord(payload)) {
    throw new PublishingError('VALIDATION', 'Send the article as a JSON object.');
  }

  const fields: Record<string, string> = {};
  const title = string(payload.title);
  const dek = string(payload.dek);
  const body = string(payload.body);
  const category = string(payload.category);
  const verification = string(payload.verification);

  if (title.length < 15) fields.title = 'Headlines need at least 15 characters.';
  if (title.length > 180) fields.title = 'Keep the headline under 180 characters.';
  if (dek.length < 40) fields.dek = 'The standfirst needs at least 40 characters.';
  if (dek.length > 360) fields.dek = 'Keep the standfirst under 360 characters.';
  if (body.length < 300) fields.body = 'The body needs at least 300 characters.';
  if (!allowedCategories.includes(category as StoryCategory)) {
    fields.category = 'Choose one of the publication desks.';
  }
  if (!allowedVerifications.includes(verification as Verification)) {
    fields.verification = 'Choose a valid verification state.';
  }

  const rawSources = Array.isArray(payload.sources) ? payload.sources : [];
  if (rawSources.length > 12) fields.sources = 'Attach no more than 12 sources.';
  const sources: ArticleSource[] = [];
  rawSources.forEach((item, index) => {
    if (!isRecord(item)) {
      fields.sources = `Source ${index + 1} is invalid.`;
      return;
    }
    const publisher = string(item.publisher);
    const sourceTitle = string(item.title);
    const rawUrl = string(item.url);
    if (!publisher && !sourceTitle && !rawUrl) return;
    if (!publisher) fields[`sources.${index}.publisher`] = 'Name the publisher.';
    if (!sourceTitle) fields[`sources.${index}.title`] = 'Name the document.';
    const url = normaliseUrl(rawUrl);
    if (url === null) fields[`sources.${index}.url`] = 'Use a full http(s) URL or leave it blank.';
    if (publisher && sourceTitle) {
      sources.push({ publisher, title: sourceTitle, ...(url ? { url } : {}) });
    }
  });

  const rawAssets = Array.isArray(payload.assets) ? payload.assets : [];
  const assets = [...new Set(rawAssets.map((asset) => string(asset)))];
  if (assets.some((symbol) => !assetSymbols.has(symbol))) {
    fields.assets = 'Only the tracked MOSPHER assets can be linked.';
  }

  if (Object.keys(fields).length > 0) {
    throw new PublishingError('VALIDATION', 'Check the highlighted fields.', 422, fields);
  }

  const eventSlug = string(payload.eventSlug).slice(0, 120);

  return {
    title,
    dek,
    body,
    category: category as StoryCategory,
    verification: verification as Verification,
    sources,
    assets: assets.filter((symbol) => assetSymbols.has(symbol)),
    ...(eventSlug ? { eventSlug } : {}),
    developing: boolean(payload.developing),
    featured: boolean(payload.featured),
    sponsored: boolean(payload.sponsored),
  };
}

export function validateProfileInput(payload: unknown) {
  if (!isRecord(payload)) {
    throw new PublishingError('VALIDATION', 'Send the profile as a JSON object.');
  }
  const fields: Record<string, string> = {};
  const displayName = string(payload.displayName);
  const username = string(payload.username).toLowerCase();
  const bio = string(payload.bio);

  if (displayName.length < 2) fields.displayName = 'Use at least two characters.';
  if (displayName.length > 80) fields.displayName = 'Keep the name under 80 characters.';
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(username)) {
    fields.username = 'Use 3–30 lowercase letters, numbers, hyphens or underscores.';
  }
  if (bio.length > 400) fields.bio = 'Keep the bio under 400 characters.';

  if (Object.keys(fields).length > 0) {
    throw new PublishingError('VALIDATION', 'Check the highlighted fields.', 422, fields);
  }

  return { displayName, username, bio };
}

export function validateCorrectionInput(payload: unknown) {
  if (!isRecord(payload)) {
    throw new PublishingError('VALIDATION', 'Send the correction as a JSON object.');
  }
  const summary = string(payload.summary);
  const originalText = string(payload.originalText);
  const correctedText = string(payload.correctedText);
  if (summary.length < 10) {
    throw new PublishingError('VALIDATION', 'Describe the correction in at least 10 characters.');
  }
  if (summary.length > 600) {
    throw new PublishingError('VALIDATION', 'Keep the correction note under 600 characters.');
  }
  return {
    summary,
    ...(originalText ? { originalText } : {}),
    ...(correctedText ? { correctedText } : {}),
  };
}

export function validateRetractionInput(payload: unknown) {
  if (!isRecord(payload)) {
    throw new PublishingError('VALIDATION', 'Send the retraction as a JSON object.');
  }
  const reason = string(payload.reason);
  if (reason.length < 20) {
    throw new PublishingError('VALIDATION', 'Give a public reason of at least 20 characters.');
  }
  if (reason.length > 800) {
    throw new PublishingError('VALIDATION', 'Keep the reason under 800 characters.');
  }
  return { reason };
}

export const parseArticleBody = (body: string) => {
  const chunks = body
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  return chunks.map((chunk) => {
    if (chunk.startsWith('## ')) return { type: 'h2' as const, text: chunk.slice(3).trim() };
    if (chunk.startsWith('> ')) {
      const lines = chunk.split('\n').map((line) => line.replace(/^>\s?/, '').trim());
      const last = lines[lines.length - 1];
      const attribution = last?.startsWith('— ') ? last.slice(2).trim() : undefined;
      const quote = (attribution ? lines.slice(0, -1) : lines).join(' ').trim();
      return { type: 'quote' as const, text: quote, ...(attribution ? { attribution } : {}) };
    }
    if (chunk.split('\n').every((line) => line.trim().startsWith('- '))) {
      return {
        type: 'list' as const,
        items: chunk
          .split('\n')
          .map((line) => line.trim().replace(/^-\s*/, ''))
          .filter(Boolean),
      };
    }
    return { type: 'p' as const, text: chunk.replace(/\n/g, ' ') };
  });
};
