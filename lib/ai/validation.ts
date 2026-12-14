import { PublishingError } from '@/lib/publishing/errors';
import { asString, asStringArray } from '@/lib/ai/safety';
import { parseHttpUrl } from '@/lib/ai/sources';
import { researchDepths } from '@/lib/ai/types';
import type { ResearchDepth } from '@/lib/ai/types';

export interface ResearchInput {
  question: string;
  topic?: string;
  asset?: string;
  depth: ResearchDepth;
  sourceUrls: string[];
}

export interface CompareInput {
  sourceUrls: string[];
}

export interface SourceLink {
  publisher: string;
  title: string;
  url?: string;
}

export interface ArticleAnalysisInput {
  title: string;
  dek: string;
  body: string;
  sourceTexts: string[];
  sources: SourceLink[];
  assets: string[];
  articleId?: string;
  slug?: string;
}

export type EditorAction = 'headline' | 'summary' | 'tags' | 'claims' | 'risk' | 'all';

export interface EditorInput extends ArticleAnalysisInput {
  action: EditorAction;
  eventSlug?: string;
  events: { slug: string; title: string; state?: string }[];
}

export interface DuplicateInput {
  title: string;
  dek: string;
  body: string;
  assets: string[];
  eventSlug?: string;
  articleId?: string;
}

const fail = (fields: Record<string, string>): never => {
  throw new PublishingError('VALIDATION', 'Check the highlighted fields.', 422, fields);
};

const validUrlList = (raw: unknown, field: string, max: number) => {
  const values = asStringArray(raw, max, 2_000);
  if (!Array.isArray(raw)) return [];
  if (raw.length > max) fail({ [field]: `Use no more than ${max} sources.` });
  const urls: string[] = [];
  values.forEach((value, index) => {
    if (!value) return;
    const parsed = parseHttpUrl(value);
    if (parsed) {
      if (!urls.includes(parsed)) urls.push(parsed);
    } else {
      fail({ [`${field}.${index}`]: 'Use a public http(s) URL.' });
    }
  });
  return urls;
};

export const validateResearchInput = (payload: unknown): ResearchInput => {
  if (!payload || typeof payload !== 'object') {
    throw new PublishingError('VALIDATION', 'Send the research request as a JSON object.');
  }
  const record = payload as Record<string, unknown>;
  const question = asString(record.question, 1_200);
  const topic = asString(record.topic, 160);
  const asset = asString(record.asset, 12).toUpperCase();
  const depth = asString(record.depth, 20) as ResearchDepth;
  if (question.length < 12) fail({ question: 'Ask a research question of at least 12 characters.' });
  if (question.length > 1_200) fail({ question: 'Keep the research question under 1,200 characters.' });
  if (!researchDepths.includes(depth)) fail({ depth: 'Choose brief, standard or deep.' });
  if (asset && !/^[A-Z0-9]{2,12}$/.test(asset)) fail({ asset: 'Use a short asset symbol.' });
  return {
    question,
    ...(topic ? { topic } : {}),
    ...(asset ? { asset } : {}),
    depth,
    sourceUrls: validUrlList(record.sourceUrls, 'sourceUrls', 8),
  };
};

export const validateCompareInput = (payload: unknown): CompareInput => {
  if (!payload || typeof payload !== 'object') {
    throw new PublishingError('VALIDATION', 'Send the comparison request as a JSON object.');
  }
  const sourceUrls = validUrlList((payload as Record<string, unknown>).sourceUrls, 'sourceUrls', 6);
  if (sourceUrls.length < 2) fail({ sourceUrls: 'Add at least two distinct public source URLs.' });
  return { sourceUrls };
};

export const validateArticleInput = (payload: unknown): ArticleAnalysisInput => {
  if (!payload || typeof payload !== 'object') {
    throw new PublishingError('VALIDATION', 'Send the article as a JSON object.');
  }
  const record = payload as Record<string, unknown>;
  const title = asString(record.title, 300);
  const dek = asString(record.dek, 600);
  const body = asString(record.body, 60_000);
  if (body.length < 80) fail({ body: 'Add at least 80 characters before analysing this draft.' });
  const sourceTexts = Array.isArray(record.sourceTexts)
    ? record.sourceTexts
        .map((value) => asString(value, 8_000))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const sources = Array.isArray(record.sources)
    ? record.sources
        .map((value) => {
          if (!value || typeof value !== 'object') return null;
          const item = value as Record<string, unknown>;
          const publisher = asString(item.publisher, 160);
          const title = asString(item.title, 300);
          const rawUrl = asString(item.url, 2_000);
          const url = rawUrl ? parseHttpUrl(rawUrl) : null;
          if (!publisher || !title) return null;
          if (rawUrl && !url) return null;
          return { publisher, title, ...(url ? { url } : {}) };
        })
        .filter((value): value is SourceLink => Boolean(value))
        .slice(0, 8)
    : [];
  return {
    title,
    dek,
    body,
    sourceTexts,
    sources,
    assets: asStringArray(record.assets, 12, 12).map((value) => value.toUpperCase()),
    ...(asString(record.articleId, 80) ? { articleId: asString(record.articleId, 80) } : {}),
    ...(asString(record.slug, 160) ? { slug: asString(record.slug, 160) } : {}),
  };
};

export const validateEditorInput = (payload: unknown): EditorInput => {
  const base = validateArticleInput(payload);
  const record = payload as Record<string, unknown>;
  const action = asString(record.action, 20) as EditorAction;
  if (!['headline', 'summary', 'tags', 'claims', 'risk', 'all'].includes(action)) {
    fail({ action: 'Choose a supported editorial action.' });
  }
  const events = Array.isArray(record.events)
    ? record.events
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const item = entry as Record<string, unknown>;
          const slug = asString(item.slug, 160);
          const title = asString(item.title, 300);
          return slug && title ? { slug, title, ...(asString(item.state, 40) ? { state: asString(item.state, 40) } : {}) } : null;
        })
        .filter((entry): entry is { slug: string; title: string; state?: string } => Boolean(entry))
        .slice(0, 50)
    : [];
  return {
    ...base,
    action,
    events,
    ...(asString(record.eventSlug, 160) ? { eventSlug: asString(record.eventSlug, 160) } : {}),
  };
};

export const validateDuplicateInput = (payload: unknown): DuplicateInput => {
  if (!payload || typeof payload !== 'object') {
    throw new PublishingError('VALIDATION', 'Send the draft as a JSON object.');
  }
  const record = payload as Record<string, unknown>;
  const title = asString(record.title, 300);
  const body = asString(record.body, 60_000);
  if (title.length < 5) fail({ title: 'Add a headline before checking for duplicates.' });
  return {
    title,
    dek: asString(record.dek, 600),
    body,
    assets: asStringArray(record.assets, 12, 12).map((value) => value.toUpperCase()),
    ...(asString(record.eventSlug, 160) ? { eventSlug: asString(record.eventSlug, 160) } : {}),
    ...(asString(record.articleId, 80) ? { articleId: asString(record.articleId, 80) } : {}),
  };
};

export const validateResearchUpdate = (payload: unknown) => {
  if (!payload || typeof payload !== 'object') {
    throw new PublishingError('VALIDATION', 'Send the update as a JSON object.');
  }
  const record = payload as Record<string, unknown>;
  const title = asString(record.title, 180);
  const saved = typeof record.saved === 'boolean' ? record.saved : undefined;
  if (title && title.length < 3) fail({ title: 'Use a title of at least 3 characters.' });
  if (title === '' && 'title' in record) fail({ title: 'Use a title of at least 3 characters.' });
  return { ...(title ? { title } : {}), ...(saved === undefined ? {} : { saved }) };
};
