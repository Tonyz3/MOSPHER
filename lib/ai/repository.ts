import { createHash, randomUUID } from 'node:crypto';
import {
  assessRisk,
  buildEditorSuggestions,
  buildEventBriefing,
  buildResearchDigest,
  compareSourceDocuments,
  extractClaims,
  findDuplicateCandidates,
  marketContextFromSnapshot,
  summariseArticle,
  tokenize,
} from '@/lib/ai/analysis';
import { estimateCost, publicAiStatus, readAiConfig, usageBudgetError } from '@/lib/ai/config';
import { buildResearchDraft } from '@/lib/ai/draft';
import {
  interpretClaims,
  interpretComparison,
  interpretEditor,
  interpretEventBriefing,
  interpretResearch,
  interpretSummary,
} from '@/lib/ai/interpret';
import {
  localCreateResearchPublicationLink,
  localCreateResearchSession,
  localDeleteResearchSession,
  localFindCachedAnalysis,
  localGetResearchSession,
  localListResearchSessions,
  localListUsage,
  localRecordUsage,
  localSaveAnalysis,
  localUpdateResearchSession,
} from '@/lib/ai/local-store';
import { parseJsonObject, resolveProvider } from '@/lib/ai/provider';
import { fetchSourceDocument, unavailableSource } from '@/lib/ai/sources';
import {
  supabaseCreateResearchPublicationLink,
  supabaseCreateResearchSession,
  supabaseDeleteResearchSession,
  supabaseFindCachedAnalysis,
  supabaseGetResearchSession,
  supabaseListResearchSessions,
  supabaseListUsage,
  supabaseRecordUsage,
  supabaseSaveAnalysis,
  supabaseUpdateResearchSession,
} from '@/lib/ai/supabase';
import { AI_SYSTEM_GUARDRAIL } from '@/lib/ai/safety';
import {
  claimsPrompt,
  comparePrompt,
  editorPrompt,
  eventBriefingPrompt,
  researchPrompt,
  summaryPrompt,
} from '@/lib/ai/prompts';
import type {
  AiAnalysisRecord,
  AiSourceDocument,
  AiTask,
  AiUsageCounts,
  AiUsageRecord,
  AiUsageSummary,
  ArticleSummaryResult,
  ClaimAnalysisResult,
  DuplicateCandidate,
  DuplicateResult,
  EditorSuggestionResult,
  EventBriefingResult,
  ResearchResult,
  ResearchSession,
  RiskAssessment,
  SourceComparisonResult,
} from '@/lib/ai/types';
import type {
  ArticleAnalysisInput,
  CompareInput,
  DuplicateInput,
  EditorInput,
  ResearchInput,
} from '@/lib/ai/validation';
import { requireAdministrator, requireProfile } from '@/lib/publishing/auth';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import { hasSupabaseServiceRole } from '@/lib/supabase/env';
import { createArticle, listMyArticles } from '@/lib/publishing/articles';
import { getPublishedStories } from '@/lib/publishing/public';
import { PublishingError } from '@/lib/publishing/errors';
import { getMyEvent } from '@/lib/events/repository';
import { getEventRelatedStories } from '@/lib/events/public';
import type { PublishingEvent } from '@/lib/events/types';
import type { Story } from '@/lib/types';

/**
 * AI research service.
 *
 * Every function requires an authenticated profile. Provider output is only a
 * proposal: deterministic analysis is the floor, source ids and quotes are
 * validated, and no function publishes, verifies or deletes editorial records.
 */

const aiBackend = () =>
  isSupabaseConfigured() && hasSupabaseServiceRole()
    ? 'supabase'
    : 'local';

const store = {
  createSession: (session: ResearchSession) =>
    aiBackend() === 'supabase'
      ? supabaseCreateResearchSession(session)
      : localCreateResearchSession(session),
  listSessions: (userId: string, savedOnly?: boolean) =>
    aiBackend() === 'supabase'
      ? supabaseListResearchSessions(userId, { savedOnly })
      : localListResearchSessions(userId, { savedOnly }),
  getSession: (userId: string, id: string) =>
    aiBackend() === 'supabase'
      ? supabaseGetResearchSession(userId, id)
      : localGetResearchSession(userId, id),
  updateSession: (
    userId: string,
    id: string,
    patch: Partial<Pick<ResearchSession, 'title' | 'saved' | 'publicationId'>>,
  ) =>
    aiBackend() === 'supabase'
      ? supabaseUpdateResearchSession(userId, id, patch)
      : localUpdateResearchSession(userId, id, patch),
  deleteSession: (userId: string, id: string) =>
    aiBackend() === 'supabase'
      ? supabaseDeleteResearchSession(userId, id)
      : localDeleteResearchSession(userId, id),
  link: (link: {
    researchSessionId: string;
    publicationId: string;
    createdBy: string;
    createdAt: string;
  }) =>
    aiBackend() === 'supabase'
      ? supabaseCreateResearchPublicationLink(link)
      : localCreateResearchPublicationLink(link),
  saveAnalysis: (record: AiAnalysisRecord) =>
    aiBackend() === 'supabase' ? supabaseSaveAnalysis(record) : localSaveAnalysis(record),
  findCached: (userId: string, kind: AiTask, hash: string, since: string) =>
    aiBackend() === 'supabase'
      ? supabaseFindCachedAnalysis(userId, kind, hash, since)
      : localFindCachedAnalysis(userId, kind, hash, since),
  recordUsage: (record: AiUsageRecord) =>
    aiBackend() === 'supabase' ? supabaseRecordUsage(record) : localRecordUsage(record),
  listUsage: (userId?: string) =>
    aiBackend() === 'supabase' ? supabaseListUsage(userId) : localListUsage(userId),
};

export const hashOf = (...parts: (string | number | boolean | undefined)[]) =>
  createHash('sha256')
    .update(parts.filter((part) => part !== undefined).join('\u0000'))
    .digest('hex');

const storyBody = (story: Story) =>
  story.blocks
    .map((block) => {
      if (block.type === 'list') return block.items.join(' ');
      if (block.type === 'callout') return `${block.title} ${block.text}`;
      if (block.type === 'quote') {
        return `${block.text}${block.attribution ? ` — ${block.attribution}` : ''}`;
      }
      return block.text;
    })
    .join(' ');

const nowIso = () => new Date().toISOString();

const sourceBudget = (configured: number) => Math.min(configured, 8);

/** Fetch user-supplied URLs with a hard cap, never failing the whole research. */
export const collectSourceDocuments = async (
  urls: string[],
  limit: number,
  timeoutMs = 15_000,
): Promise<AiSourceDocument[]> => {
  const selected = urls.slice(0, sourceBudget(limit));
  const documents = await Promise.all(
    selected.map(async (url, index) => {
      const id = `source-${index + 1}`;
      try {
        return await fetchSourceDocument(url, id, Math.min(timeoutMs, 15_000));
      } catch (error) {
        return unavailableSource(url, id, error);
      }
    }),
  );
  return documents;
};

const textDocuments = (texts: string[]): AiSourceDocument[] =>
  texts.slice(0, 8).map((text, index) => ({
    id: `source-${index + 1}`,
    url: '',
    publisher: `Supplied source ${index + 1}`,
    title: `Supplied source ${index + 1}`,
    fetchedAt: nowIso(),
    excerpt: text,
    wordCount: text.split(/\s+/).filter(Boolean).length,
    state: 'provided',
  }));

const matchingStorySources = async (query: string, asset: string | undefined) => {
  const stories = await getPublishedStories();
  const queryTokens = new Set(tokenize(`${query} ${asset ?? ''}`));
  const scored = stories
    .map((story) => {
      const storyTokens = new Set(tokenize(`${story.title} ${story.dek} ${storyBody(story)}`));
      let overlap = 0;
      for (const token of queryTokens) if (storyTokens.has(token)) overlap += 1;
      return { story, score: overlap };
    })
    .filter((entry) => entry.score > 0 && (!asset || entry.story.assets.includes(asset)))
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);
  return scored.map(
    ({ story }, index): AiSourceDocument => ({
      id: `mospher-${index + 1}`,
      url: `/news/${story.slug}`,
      publisher: 'MOSPHER',
      title: story.title,
      publishedAt: story.publishedAt,
      fetchedAt: nowIso(),
      excerpt: `${story.title}. ${story.dek} ${storyBody(story)}`,
      wordCount: storyBody(story).split(/\s+/).filter(Boolean).length,
      state: 'provided',
    }),
  );
};

type Attempt<T> =
  | { ok: true; value: T; provider: string; model: string; cached: boolean }
  | { ok: false; provider: string; model: string; reason: string };

const readConfigSafely = () => {
  try {
    return { config: readAiConfig(), error: null as string | null };
  } catch (error) {
    return {
      config: null,
      error:
        error instanceof PublishingError
          ? error.message
          : 'The AI provider configuration is invalid.',
    };
  }
};

const usageCounts = async (userId: string): Promise<AiUsageCounts> => {
  const records = await store.listUsage(userId);
  const now = Date.now();
  const counted = records.filter((record) => record.status !== 'cached');
  return {
    lastHour: counted.filter(
      (record) => now - new Date(record.createdAt).getTime() <= 60 * 60 * 1_000,
    ).length,
    lastDay: counted.filter(
      (record) => now - new Date(record.createdAt).getTime() <= 24 * 60 * 60 * 1_000,
    ).length,
  };
};

export const currentAiUsage = async () => {
  const profile = await requireProfile();
  const status = publicAiStatus();
  const counts = await usageCounts(profile.id);
  return {
    counts,
    hourlyLimit: status.hourlyRequests,
    dailyLimit: status.dailyRequests,
    status,
  };
};

const assertBudget = async (userId: string) => {
  const config = readAiConfig();
  const counts = await usageCounts(userId);
  const budgetError = usageBudgetError(counts, config);
  if (budgetError) {
    throw new PublishingError('RATE_LIMITED', budgetError);
  }
  return config;
};

const recordUsage = async (
  userId: string,
  task: AiTask,
  provider: string,
  model: string,
  status: AiUsageRecord['status'],
  requestHash: string,
  usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number; estimatedCostUsd?: number },
  errorCode?: string,
) => {
  try {
    await store.recordUsage({
      id: randomUUID(),
      userId,
      task,
      provider,
      model,
      status,
      ...(usage?.inputTokens === undefined ? {} : { inputTokens: usage.inputTokens }),
      ...(usage?.outputTokens === undefined ? {} : { outputTokens: usage.outputTokens }),
      ...(usage?.totalTokens === undefined ? {} : { totalTokens: usage.totalTokens }),
      ...(usage?.estimatedCostUsd === undefined ? {} : { estimatedCostUsd: usage.estimatedCostUsd }),
      ...(errorCode ? { errorCode } : {}),
      requestHash,
      createdAt: nowIso(),
    });
  } catch (error) {
    // Usage accounting must never destroy a completed analysis.
    console.error('AI usage record failed', error);
  }
};

/**
 * Attempt a provider call and validate its output. A missing key, provider
 * outage or invalid JSON returns a labelled fallback instead of fake AI output.
 */
const attemptAi = async <T>(args: {
  userId: string;
  task: AiTask;
  system: string;
  prompt: string;
  requestHash: string;
  interpret: (raw: Record<string, unknown>) => T;
  cache?: { kind: AiTask; hash: string };
}): Promise<Attempt<T>> => {
  const { config, error } = readConfigSafely();
  if (!config || error) {
    return { ok: false, provider: 'none', model: '', reason: error ?? 'AI is not configured.' };
  }
  if (!config.configured) {
    return {
      ok: false,
      provider: 'none',
      model: '',
      reason:
        'No AI provider is configured. This result comes from deterministic source analysis, not a language model.',
    };
  }

  if (args.cache && config.cacheTtlMinutes > 0) {
    const since = new Date(Date.now() - config.cacheTtlMinutes * 60_000).toISOString();
    const cached = await store.findCached(args.userId, args.cache.kind, args.cache.hash, since);
    if (cached) {
      await recordUsage(args.userId, args.task, 'cache', cached.model, 'cached', args.cache.hash);
      return {
        ok: true,
        value: cached.result as T,
        provider: cached.provider,
        model: cached.model,
        cached: true,
      };
    }
  }

  await assertBudget(args.userId);
  const provider = resolveProvider();
  if (!provider) {
    return {
      ok: false,
      provider: 'none',
      model: '',
      reason: 'The AI provider is not available. Deterministic analysis is shown instead.',
    };
  }

  try {
    const completion = await provider.complete({
      system: args.system,
      prompt: args.prompt,
    });
    const parsed = parseJsonObject(completion.text);
    const value = args.interpret(parsed);
    const estimatedCostUsd = estimateCost(
      completion.usage.inputTokens,
      completion.usage.outputTokens,
      config,
    );
    await recordUsage(
      args.userId,
      args.task,
      provider.id,
      provider.model,
      'success',
      args.requestHash,
      { ...completion.usage, ...(estimatedCostUsd === undefined ? {} : { estimatedCostUsd }) },
    );
    return { ok: true, value, provider: provider.id, model: provider.model, cached: false };
  } catch (error) {
    const code = error instanceof PublishingError ? error.code : 'UPSTREAM';
    const reason =
      error instanceof PublishingError
        ? error.message
        : 'The AI provider response could not be used. Deterministic analysis is shown instead.';
    console.error('AI provider attempt failed', code, reason);
    const status =
      code === 'RATE_LIMITED' ? 'rate_limited' : code === 'CONFIGURATION' ? 'unavailable' : 'error';
    await recordUsage(
      args.userId,
      args.task,
      provider.id,
      provider.model,
      status,
      args.requestHash,
      undefined,
      code,
    );
    return { ok: false, provider: provider.id, model: provider.model, reason };
  }
};

const saveAnalysis = async (args: {
  userId: string;
  kind: AiTask;
  inputHash: string;
  result: unknown;
  publicationId?: string;
  eventId?: string;
  provider?: string;
  model?: string;
  mode?: AiAnalysisRecord['mode'];
}) => {
  const meta = args.result as { mode?: AiAnalysisRecord['mode']; provider?: string; model?: string };
  try {
    await store.saveAnalysis({
      id: randomUUID(),
      ownerId: args.userId,
      kind: args.kind,
      ...(args.publicationId ? { publicationId: args.publicationId } : {}),
      ...(args.eventId ? { eventId: args.eventId } : {}),
      inputHash: args.inputHash,
      result: args.result,
      mode: args.mode ?? meta.mode ?? 'heuristic',
      provider: args.provider ?? meta.provider ?? 'none',
      model: args.model ?? meta.model ?? '',
      createdAt: nowIso(),
    });
  } catch (error) {
    console.error('AI analysis persistence failed', error);
  }
};

const withReason = (caveat: string, reason?: string) =>
  reason ? `${caveat} ${reason}` : caveat;

/* ------------------------------------------------------------------ *
 * Research
 * ------------------------------------------------------------------ */

export const runResearch = async (input: ResearchInput): Promise<ResearchSession> => {
  const profile = await requireProfile();
  const config = readAiConfig();
  const sourceUrls = input.sourceUrls.slice(0, config.maxResearchSources);
  const [provided, matched] = await Promise.all([
    collectSourceDocuments(sourceUrls, config.maxResearchSources, config.timeoutMs),
    matchingStorySources(input.question, input.asset),
  ]);
  const sources = [...provided, ...matched];
  let market: import('@/lib/ai/types').MarketContext | undefined;
  if (input.asset) {
    try {
      const { getMarketSnapshot } = await import('@/lib/markets');
      market = marketContextFromSnapshot(await getMarketSnapshot(), input.asset);
    } catch {
      market = undefined;
    }
  }

  const requestHash = hashOf(
    'research',
    input.question,
    input.topic,
    input.asset,
    input.depth,
    ...sources.map((source) => `${source.id}:${source.url}:${source.excerpt.length}`),
  );

  const baseline = buildResearchDigest(
    { question: input.question, topic: input.topic, asset: input.asset, depth: input.depth },
    sources,
    market,
  );

  const attempt = await attemptAi<ResearchResult>({
    userId: profile.id,
    task: 'research',
    system: AI_SYSTEM_GUARDRAIL,
    prompt: researchPrompt({
      question: input.question,
      ...(input.topic ? { topic: input.topic } : {}),
      ...(input.asset ? { asset: input.asset } : {}),
      depth: input.depth,
      sources,
      ...(market ? { market } : {}),
    }),
    requestHash,
    interpret: (raw) =>
      interpretResearch(
        raw,
        sources,
        attemptProviderName(),
        attemptModelName(),
        market,
      ),
  });

  const result: ResearchResult = attempt.ok
    ? attempt.value
    : {
        ...baseline,
        limitations: [attempt.reason, ...baseline.limitations],
        caveat: withReason(baseline.caveat, 'AI assistance was not used for this result.'),
      };

  const timestamp = nowIso();
  const session: ResearchSession = {
    id: randomUUID(),
    ownerId: profile.id,
    title: input.question.replace(/\s+/g, ' ').trim().slice(0, 180),
    question: input.question,
    ...(input.topic ? { topic: input.topic } : {}),
    ...(input.asset ? { asset: input.asset } : {}),
    depth: input.depth,
    status: result.findings.length > 0 || result.sources.length > 0 ? 'complete' : 'failed',
    result,
    saved: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await saveAnalysis({
    userId: profile.id,
    kind: 'research',
    inputHash: requestHash,
    result,
  });

  return store.createSession(session);
};

/**
 * The provider name and model are needed inside the interpreter callback before
 * `attemptAi` returns. These helpers read the validated runtime config; they are
 * never exposed to the browser.
 */
const attemptProviderName = () => {
  try {
    return readAiConfig().provider;
  } catch {
    return 'none';
  }
};
const attemptModelName = () => {
  try {
    return readAiConfig().model;
  } catch {
    return '';
  }
};

export const listResearch = async (options: { savedOnly?: boolean } = {}) => {
  const profile = await requireProfile();
  return store.listSessions(profile.id, options.savedOnly);
};

export const getResearch = async (sessionId: string) => {
  const profile = await requireProfile();
  return store.getSession(profile.id, sessionId);
};

export const updateResearch = async (
  sessionId: string,
  patch: { title?: string; saved?: boolean },
) => {
  const profile = await requireProfile();
  return store.updateSession(profile.id, sessionId, patch);
};

export const deleteResearch = async (sessionId: string) => {
  const profile = await requireProfile();
  return store.deleteSession(profile.id, sessionId);
};

export const convertResearchToDraft = async (
  sessionId: string,
  options: { findingIndexes?: number[]; title?: string } = {},
) => {
  const profile = await requireProfile();
  const session = await store.getSession(profile.id, sessionId);
  const draft = buildResearchDraft(session, {
    ...(options.findingIndexes ? { findingIndexes: options.findingIndexes } : {}),
    ...(options.title ? { title: options.title } : {}),
    now: nowIso(),
  });

  const article = await createArticle(draft);

  await store.link({
    researchSessionId: session.id,
    publicationId: article.id,
    createdBy: profile.id,
    createdAt: nowIso(),
  });

  return article;
};

/* ------------------------------------------------------------------ *
 * Comparison
 * ------------------------------------------------------------------ */

export const compareSources = async (input: CompareInput): Promise<SourceComparisonResult> => {
  const profile = await requireProfile();
  const config = readAiConfig();
  const sources = await collectSourceDocuments(
    input.sourceUrls,
    Math.min(6, config.maxResearchSources + 1),
    config.timeoutMs,
  );
  const readable = sources.filter((source) => source.state !== 'unavailable');
  if (readable.length < 2) {
    throw new PublishingError(
      'VALIDATION',
      'At least two supplied sources must be readable before they can be compared.',
    );
  }
  const requestHash = hashOf(
    'compare',
    ...sources.map((source) => `${source.id}:${source.url}:${source.excerpt.length}`),
  );
  const baseline = compareSourceDocuments(sources);
  const attempt = await attemptAi<SourceComparisonResult>({
    userId: profile.id,
    task: 'compare',
    system: AI_SYSTEM_GUARDRAIL,
    prompt: comparePrompt(sources),
    requestHash,
    cache: { kind: 'compare', hash: requestHash },
    interpret: (raw) =>
      interpretComparison(raw, sources, attemptProviderName(), attemptModelName()),
  });
  const result: SourceComparisonResult = attempt.ok
    ? attempt.value
    : {
        ...baseline,
        missingContext: [attempt.reason, ...baseline.missingContext],
        caveat: withReason(baseline.caveat, 'AI assistance was not used for this comparison.'),
      };
  await saveAnalysis({
    userId: profile.id,
    kind: 'compare',
    inputHash: requestHash,
    result,
  });
  return result;
};

/* ------------------------------------------------------------------ *
 * Duplicate detection
 * ------------------------------------------------------------------ */

const candidateFromArticle = (article: Awaited<ReturnType<typeof listMyArticles>>[number]): DuplicateCandidate => ({
  id: article.id,
  slug: article.slug,
  title: article.title,
  dek: article.dek,
  body: article.body,
  ...(article.publishedAt ? { publishedAt: article.publishedAt } : {}),
  updatedAt: article.updatedAt,
  ...(article.eventSlug ? { eventSlug: article.eventSlug } : {}),
  assets: article.assets,
  url: `/studio/new?draft=${article.id}`,
  ownDraft: article.status !== 'published',
});

const candidateFromStory = (story: Story): DuplicateCandidate => ({
  id: `published-${story.slug}`,
  slug: story.slug,
  title: story.title,
  dek: story.dek,
  body: storyBody(story),
  publishedAt: story.publishedAt,
  ...(story.updatedAt ? { updatedAt: story.updatedAt } : {}),
  ...(story.eventSlug ? { eventSlug: story.eventSlug } : {}),
  assets: story.assets,
  url: `/news/${story.slug}`,
  ownDraft: false,
});

export const checkDuplicates = async (input: DuplicateInput): Promise<DuplicateResult> => {
  const profile = await requireProfile();
  const [mine, stories] = await Promise.all([
    listMyArticles().catch(() => []),
    getPublishedStories(),
  ]);
  const candidates: DuplicateCandidate[] = [
    ...mine.filter((article) => article.status !== 'published').map(candidateFromArticle),
    ...stories.map(candidateFromStory),
  ];
  const result = findDuplicateCandidates(
    {
      title: input.title,
      dek: input.dek,
      body: input.body,
      assets: input.assets,
      ...(input.eventSlug ? { eventSlug: input.eventSlug } : {}),
      ...(input.articleId ? { articleId: input.articleId } : {}),
    },
    candidates,
  );
  await saveAnalysis({
    userId: profile.id,
    kind: 'duplicates',
    inputHash: hashOf('duplicates', input.title, input.dek, input.body, ...input.assets),
    result,
    ...(input.articleId ? { publicationId: input.articleId } : {}),
  });
  return result;
};

/* ------------------------------------------------------------------ *
 * Summaries
 * ------------------------------------------------------------------ */

export const summariseDraft = async (
  input: ArticleAnalysisInput,
): Promise<ArticleSummaryResult> => {
  const profile = await requireProfile();
  const requestHash = hashOf('summarise', input.title, input.dek, input.body, ...input.assets);
  const baseline = summariseArticle(input);
  const attempt = await attemptAi<ArticleSummaryResult>({
    userId: profile.id,
    task: 'summarise',
    system: AI_SYSTEM_GUARDRAIL,
    prompt: summaryPrompt({
      title: input.title,
      dek: input.dek,
      body: input.body,
      assets: input.assets,
    }),
    requestHash,
    cache: { kind: 'summarise', hash: requestHash },
    interpret: (raw) =>
      interpretSummary(raw, input, attemptProviderName(), attemptModelName()),
  });
  const result = attempt.ok ? attempt.value : { ...baseline, caveat: withReason(baseline.caveat, attempt.reason) };
  await saveAnalysis({
    userId: profile.id,
    kind: 'summarise',
    inputHash: requestHash,
    result,
    ...(input.articleId ? { publicationId: input.articleId } : {}),
  });
  return result;
};

/* ------------------------------------------------------------------ *
 * Claims, risk and editor assistance
 * ------------------------------------------------------------------ */

export const analyseClaims = async (
  input: ArticleAnalysisInput,
): Promise<ClaimAnalysisResult> => {
  const profile = await requireProfile();
  const sources = textDocuments(input.sourceTexts);
  const requestHash = hashOf(
    'claims',
    input.title,
    input.dek,
    input.body,
    ...input.sourceTexts.map((text) => text.length),
  );
  const baseline = extractClaims(input, sources);
  const attempt = await attemptAi<ClaimAnalysisResult>({
    userId: profile.id,
    task: 'claims',
    system: AI_SYSTEM_GUARDRAIL,
    prompt: claimsPrompt({
      title: input.title,
      dek: input.dek,
      body: input.body,
      sources,
    }),
    requestHash,
    cache: { kind: 'claims', hash: requestHash },
    interpret: (raw) =>
      interpretClaims(
        raw,
        { title: input.title, dek: input.dek, body: input.body, sources },
        attemptProviderName(),
        attemptModelName(),
      ),
  });
  const result = attempt.ok ? attempt.value : { ...baseline, caveat: withReason(baseline.caveat, attempt.reason) };
  await saveAnalysis({
    userId: profile.id,
    kind: 'claims',
    inputHash: requestHash,
    result,
    ...(input.articleId ? { publicationId: input.articleId } : {}),
  });
  return result;
};

export const analyseRisk = async (input: ArticleAnalysisInput): Promise<RiskAssessment> => {
  const profile = await requireProfile();
  const risk = assessRisk(input);
  await saveAnalysis({
    userId: profile.id,
    kind: 'risk',
    inputHash: hashOf('risk', input.title, input.dek, input.body, ...input.sourceTexts.map((text) => text.length)),
    result: risk,
    mode: 'heuristic',
    provider: 'none',
    model: '',
    ...(input.articleId ? { publicationId: input.articleId } : {}),
  });
  return risk;
};

export const editorAssist = async (input: EditorInput): Promise<EditorSuggestionResult> => {
  const profile = await requireProfile();
  const config = readAiConfig();
  const fetched = await collectSourceDocuments(
    [...new Set(input.sources.flatMap((source) => (source.url ? [source.url] : [])))],
    Math.min(3, config.maxResearchSources),
    Math.min(config.timeoutMs, 12_000),
  );
  const sources: AiSourceDocument[] = [
    ...fetched,
    ...textDocuments(input.sourceTexts),
  ].map((source, index) => ({ ...source, id: `source-${index + 1}` }));

  const events = input.events.slice(0, 50);
  const requestHash = hashOf(
    'editor',
    input.action,
    input.title,
    input.dek,
    input.body,
    ...input.sources.map((source) => `${source.publisher}:${source.title}:${source.url ?? ''}`),
  );
  const baselineInput = {
    title: input.title,
    dek: input.dek,
    body: input.body,
    sources: input.sources,
    assets: input.assets,
    ...(input.eventSlug ? { eventSlug: input.eventSlug } : {}),
    events,
  };
  const baseline = buildEditorSuggestions(baselineInput);
  const attempt = await attemptAi<EditorSuggestionResult>({
    userId: profile.id,
    task: 'editor',
    system: AI_SYSTEM_GUARDRAIL,
    prompt: editorPrompt({
      title: input.title,
      dek: input.dek,
      body: input.body,
      sources,
      assets: input.assets,
      events,
    }),
    requestHash,
    cache: { kind: 'editor', hash: requestHash },
    interpret: (raw) =>
      interpretEditor(
        raw,
        baselineInput,
        attemptProviderName(),
        attemptModelName(),
        events.map((event) => event.slug),
      ),
  });
  const result = attempt.ok ? attempt.value : { ...baseline, caveat: withReason(baseline.caveat, attempt.reason) };
  await saveAnalysis({
    userId: profile.id,
    kind: 'editor',
    inputHash: requestHash,
    result,
    ...(input.articleId ? { publicationId: input.articleId } : {}),
  });
  return result;
};

/* ------------------------------------------------------------------ *
 * Event briefing
 * ------------------------------------------------------------------ */

export const eventBriefing = async (eventId: string): Promise<EventBriefingResult> => {
  const profile = await requireProfile();
  const event = await getMyEvent(eventId);
  const stories = await getEventRelatedStories(event);
  const baseline = buildEventBriefing(event, stories);
  const record = {
    timelineTitles: event.timeline.map((entry) => entry.title),
    storySentences: stories.flatMap((story) =>
      `${story.title}. ${story.dek} ${storyBody(story)}`
        .split(/(?<=[.!?])\s+/)
        .map((sentence) => sentence.trim())
        .filter((sentence) => sentence.length >= 24),
    ),
    eventText: `${event.title} ${event.description} ${stories
      .map((story) => `${story.title} ${story.dek} ${storyBody(story)}`)
      .join(' ')}`,
    conflicts: baseline.conflicts,
  };
  const requestHash = hashOf(
    'event_briefing',
    event.id,
    event.updatedAt,
    ...event.timeline.map((entry) => `${entry.at}:${entry.title}`),
    ...stories.map((story) => story.slug),
  );
  const attempt = await attemptAi<EventBriefingResult>({
    userId: profile.id,
    task: 'event_briefing',
    system: AI_SYSTEM_GUARDRAIL,
    prompt: eventBriefingPrompt({
      eventTitle: event.title,
      description: event.description,
      timeline: event.timeline.map((entry) => ({
        at: entry.at,
        kind: entry.kind,
        title: entry.title,
        ...(entry.note ? { note: entry.note } : {}),
      })),
      stories: stories.map((story) => ({ title: story.title, dek: story.dek })),
    }),
    requestHash,
    cache: { kind: 'event_briefing', hash: requestHash },
    interpret: (raw) =>
      interpretEventBriefing(
        raw,
        baseline,
        attemptProviderName(),
        attemptModelName(),
        record,
      ),
  });
  const result = attempt.ok ? attempt.value : { ...baseline, caveat: withReason(baseline.caveat, attempt.reason) };
  await saveAnalysis({
    userId: profile.id,
    kind: 'event_briefing',
    inputHash: requestHash,
    result,
    eventId: event.id,
  });
  return result;
};

/* ------------------------------------------------------------------ *
 * Admin usage
 * ------------------------------------------------------------------ */

export const aiUsageSummary = async (): Promise<AiUsageSummary> => {
  await requireAdministrator();
  const records = await store.listUsage();
  const success = records.filter((record) => record.status === 'success');
  const totalTokens = records.reduce((sum, record) => sum + (record.totalTokens ?? 0), 0);
  const costs = records
    .map((record) => record.estimatedCostUsd)
    .filter((cost): cost is number => typeof cost === 'number');
  const byTask = new Map<AiTask, number>();
  const byUser = new Map<string, number>();
  for (const record of records) {
    byTask.set(record.task, (byTask.get(record.task) ?? 0) + 1);
    byUser.set(record.userId, (byUser.get(record.userId) ?? 0) + 1);
  }
  return {
    totalRequests: records.length,
    successRequests: success.length,
    errors: records.filter((record) => record.status === 'error').length,
    unavailable: records.filter((record) => record.status === 'unavailable').length,
    totalTokens,
    estimatedCostUsd: costs.length ? Number(costs.reduce((sum, cost) => sum + cost, 0).toFixed(6)) : null,
    byTask: [...byTask.entries()].map(([task, count]) => ({ task, count })),
    byUser: [...byUser.entries()].map(([userId, count]) => ({ userId, count })).slice(0, 50),
    recent: records.slice(0, 25),
  };
};

export const aiOverviewStatus = () => publicAiStatus();

export const researchEventContext = async (event: PublishingEvent) =>
  event.timeline.map((entry) => ({ at: entry.at, title: entry.title }));
