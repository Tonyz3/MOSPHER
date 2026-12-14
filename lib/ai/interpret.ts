import {
  buildEditorSuggestions,
  detectAssets,
  extractClaims,
  normaliseText,
  summariseArticle,
} from '@/lib/ai/analysis';
import { asString, asStringArray, quoteAppearsInSource, sanitizeAiText } from '@/lib/ai/safety';
import {
  researchDepths,
  type AiMode,
  type AiSourceDocument,
  type ArticleSummaryResult,
  type ClaimAnalysisResult,
  type ClaimAssessment,
  type ClaimKind,
  type ComparedClaim,
  type Corroboration,
  type EditorSuggestionResult,
  type EventBriefingResult,
  type ExtractedClaim,
  type MarketContext,
  type ResearchFinding,
  type ResearchFindingKind,
  type ResearchResult,
  type RiskAssessment,
  type RiskIndicator,
  type SourceComparisonResult,
} from '@/lib/ai/types';

/**
 * AI output validation.
 *
 * Model output is untrusted. Every identifier, quote, date and asset is
 * checked against the request before it reaches the editor. Unsupported fields
 * are dropped; the deterministic analysis remains the floor, never an invented
 * fact.
 */

const findingKinds: ResearchFindingKind[] = [
  'confirmed',
  'source_claim',
  'conflict',
  'unverified',
  'missing',
  'interpretation',
];
const claimKinds: ClaimKind[] = ['factual', 'opinion', 'prediction'];
const assessments: ClaimAssessment[] = [
  'supported',
  'partially_supported',
  'contradicted',
  'insufficient_evidence',
  'opinion_or_prediction',
];
const severities: RiskIndicator['severity'][] = ['info', 'caution', 'high'];

const records = (value: unknown, limit: number): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object').slice(0, limit)
    : [];

const sourceIndex = (sources: AiSourceDocument[]) => new Map(sources.map((source) => [source.id, source]));

const validIds = (value: unknown, index: Map<string, AiSourceDocument>) =>
  asStringArray(value, 12, 80).filter((id) => index.has(id));

const quoteInAnyCited = (quote: string, ids: string[], index: Map<string, AiSourceDocument>) =>
  Boolean(quote) && ids.some((id) => quoteAppearsInSource(quote, index.get(id)?.excerpt ?? ''));

const aiMeta = (provider: string, model: string) => ({
  mode: 'ai' as AiMode,
  provider,
  model,
  generatedAt: new Date().toISOString(),
});

const textIn = (text: string, haystack: string) => {
  const needle = normaliseText(text);
  if (needle.length < 12) return false;
  return normaliseText(haystack).includes(needle);
};

const dateAppears = (date: string, haystack: string) => {
  const clean = date.trim();
  if (clean.length < 4) return false;
  return haystack.toLowerCase().includes(clean.toLowerCase());
};

export const interpretResearch = (
  raw: Record<string, unknown>,
  sources: AiSourceDocument[],
  provider: string,
  model: string,
  market?: MarketContext,
): ResearchResult => {
  const index = sourceIndex(sources);
  const findings: ResearchFinding[] = [];
  for (const item of records(raw.findings, 30)) {
    const kind = findingKinds.includes(asString(item.kind, 40) as ResearchFindingKind)
      ? (asString(item.kind, 40) as ResearchFindingKind)
      : 'source_claim';
    const text = asString(item.text, 1_200);
    if (text.length < 12) continue;
    let sourceIds = validIds(item.sourceIds, index);
    let quote = asString(item.quote, 1_200);
    if (quote && !quoteInAnyCited(quote, sourceIds, index)) quote = '';
    if (kind === 'confirmed' && (!quote || sourceIds.length === 0)) {
      // A claim becomes a source claim when the verbatim citation does not hold.
      findings.push({
        text,
        kind: sourceIds.length ? 'source_claim' : 'unverified',
        sourceIds,
        ...(item.note ? { note: asString(item.note, 800) } : {}),
      });
      continue;
    }
    if ((kind === 'source_claim' || kind === 'conflict' || kind === 'missing') && sourceIds.length === 0) {
      continue;
    }
    if (kind === 'conflict' && sourceIds.length < 2) continue;
    if (kind === 'interpretation') sourceIds = sourceIds.slice(0, 3);
    findings.push({
      text,
      kind,
      sourceIds,
      ...(quote ? { quote } : {}),
      ...(item.note ? { note: asString(item.note, 800) } : {}),
    });
  }

  const limitations = asStringArray(raw.limitations, 8, 500);
  return {
    overview:
      asString(raw.overview, 2_000) ||
      'The provider returned no overview. Review the cited findings and sources directly.',
    findings,
    limitations: [
      ...limitations,
      'AI-assisted. Findings are limited to the supplied sources; source independence and truth are not established automatically.',
      ...(sources.some((source) => source.state === 'unavailable')
        ? ['At least one supplied source could not be read.']
        : []),
      ...(market?.mode === 'sample'
        ? ['Live market data was unavailable; sample figures are not used as evidence.']
        : []),
    ],
    sources,
    ...(market ? { marketContext: market } : {}),
    ...aiMeta(provider, model),
    caveat:
      'AI-assisted research from user-supplied and matched MOSPHER sources. Verified-style confidence is not proof, and no verification status changes automatically.',
  };
};

export const interpretComparison = (
  raw: Record<string, unknown>,
  sources: AiSourceDocument[],
  provider: string,
  model: string,
): SourceComparisonResult => {
  const index = sourceIndex(sources);
  const claims: ComparedClaim[] = [];
  for (const item of records(raw.claims, 20)) {
    const claim = asString(item.claim, 1_000);
    if (claim.length < 12) continue;
    const supporting = validIds(item.supportingSourceIds, index);
    const disputing = validIds(item.disputingSourceIds, index);
    if (supporting.length === 0) continue;
    const contested = disputing.length > 0;
    const corroboration: Corroboration = contested
      ? 'contested'
      : supporting.length >= 2
        ? 'multiple-sources'
        : 'single-source';
    claims.push({
      id: `comparison-${claims.length + 1}`,
      claim,
      supportingSourceIds: supporting,
      disputingSourceIds: disputing,
      corroboration,
      independence: 'not-established',
      notes:
        asString(item.notes, 800) ||
        (contested
          ? 'Supplied sources disagree. Check the primary record.'
          : 'Independence is not established; shared origin cannot be ruled out.'),
      timestamps: supporting.map((sourceId) => ({
        sourceId,
        ...(index.get(sourceId)?.publishedAt ? { publishedAt: index.get(sourceId)!.publishedAt! } : {}),
      })),
    });
  }
  return {
    sources,
    claims,
    sharedContext: asStringArray(raw.sharedContext, 6, 600),
    differences: asStringArray(raw.differences, 6, 600),
    missingContext: [
      ...asStringArray(raw.missingContext, 6, 600),
      'Source independence has not been established. Repeated syndication is not corroboration.',
    ],
    independenceNote:
      'MOSPHER does not treat multiple domains as independent corroboration. The comparison shows what each supplied source states, not what is true.',
    ...aiMeta(provider, model),
    caveat:
      'AI-assisted comparison of the supplied documents. Advisory only; it does not change verification.',
  };
};

export const interpretSummary = (
  raw: Record<string, unknown>,
  input: { title: string; dek: string; body: string; assets: string[]; articleId?: string; slug?: string },
  provider: string,
  model: string,
): ArticleSummaryResult => {
  const fallback = summariseArticle(input);
  const haystack = `${input.title}\n${input.dek}\n${input.body}`;
  const allowedAssets = new Set([
    ...input.assets,
    ...detectAssets(haystack),
  ]);
  return {
    ...fallback,
    short: asString(raw.short, 1_000) || fallback.short,
    detailed: asString(raw.detailed, 6_000) || fallback.detailed,
    keyTakeaways: asStringArray(raw.keyTakeaways, 6, 600).length
      ? asStringArray(raw.keyTakeaways, 6, 600)
      : fallback.keyTakeaways,
    importantDates: records(raw.importantDates, 8)
      .map((item) => ({
        label: asString(item.label, 160) || asString(item.date, 80),
        date: asString(item.date, 80),
      }))
      .filter((item) => item.label && item.date && dateAppears(item.date, haystack)),
    entities: asStringArray(raw.entities, 12, 120).length
      ? asStringArray(raw.entities, 12, 120)
      : fallback.entities,
    assets: asStringArray(raw.assets, 12, 12)
      .map((value) => value.toUpperCase())
      .filter((value) => allowedAssets.has(value)),
    developments: asStringArray(raw.developments, 8, 600).length
      ? asStringArray(raw.developments, 8, 600)
      : fallback.developments,
    marketRelevance: asString(raw.marketRelevance, 1_200) || fallback.marketRelevance,
    ...aiMeta(provider, model),
    caveat:
      'AI-assisted summary of the supplied article. It links to the original and is not a replacement; it adds no outside facts.',
  };
};

const mergeRisk = (
  fallback: RiskAssessment,
  raw: unknown,
): RiskAssessment => {
  const indicators = [...fallback.indicators];
  const seen = new Set(indicators.map((indicator) => indicator.code));
  const extra: RiskIndicator[] = [];
  const container = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  for (const item of records(container.indicators, 10)) {
    const code = asString(item.code, 60).replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
    const label = asString(item.label, 120);
    const severity = severities.includes(asString(item.severity, 20) as RiskIndicator['severity'])
      ? (asString(item.severity, 20) as RiskIndicator['severity'])
      : 'info';
    const explanation = asString(item.explanation, 700);
    if (!code || !label || !explanation || seen.has(code)) continue;
    seen.add(code);
    extra.push({ code, label, severity, explanation });
  }
  return {
    indicators: [...indicators, ...extra].slice(0, 14),
    summary: asString(container.summary, 1_000) || fallback.summary,
    caveat: fallback.caveat,
  };
};

export const interpretClaims = (
  raw: Record<string, unknown>,
  input: { title: string; dek: string; body: string; sources: AiSourceDocument[] },
  provider: string,
  model: string,
): ClaimAnalysisResult => {
  const fallback = buildClaimsFallback(input);
  const index = sourceIndex(input.sources);
  const draft = `${input.title}\n${input.dek}\n${input.body}`;
  const claims: ExtractedClaim[] = [];
  for (const item of records(raw.claims, 12)) {
    const text = asString(item.text, 1_200);
    if (!textIn(text, draft)) continue;
    const kind = claimKinds.includes(asString(item.kind, 20) as ClaimKind)
      ? (asString(item.kind, 20) as ClaimKind)
      : 'factual';
    let assessment = assessments.includes(asString(item.assessment, 40) as ClaimAssessment)
      ? (asString(item.assessment, 40) as ClaimAssessment)
      : 'insufficient_evidence';
    const supportingSourceIds = validIds(item.supportingSourceIds, index);
    const contradictingSourceIds = validIds(item.contradictingSourceIds, index);
    if (kind !== 'factual') assessment = 'opinion_or_prediction';
    else if (assessment === 'contradicted' && contradictingSourceIds.length === 0) {
      assessment = 'insufficient_evidence';
    } else if (
      (assessment === 'supported' || assessment === 'partially_supported') &&
      supportingSourceIds.length === 0
    ) {
      assessment = 'insufficient_evidence';
    } else if (assessment === 'supported' && supportingSourceIds.length < 2) {
      assessment = 'partially_supported';
    }
    claims.push({
      id: `claim-${claims.length + 1}`,
      text,
      kind,
      assessment,
      supportingSourceIds,
      contradictingSourceIds,
      ...(asString(item.missingContext, 600) ? { missingContext: asString(item.missingContext, 600) } : {}),
      ...(asString(item.editorialQuestion, 400)
        ? { editorialQuestion: asString(item.editorialQuestion, 400) }
        : {}),
    });
    if (claims.length >= 8) break;
  }
  return {
    claims: claims.length ? claims : fallback.claims,
    risk: mergeRisk(fallback.risk, raw.risk),
    ...aiMeta(provider, model),
    caveat:
      'AI-assisted claim notes are advisory. They never change verification and are not a truth verdict.',
  };
};

const buildClaimsFallback = (input: {
  title: string;
  dek: string;
  body: string;
  sources: AiSourceDocument[];
}) => extractClaims(input, input.sources);

export const interpretEditor = (
  raw: Record<string, unknown>,
  input: Parameters<typeof buildEditorSuggestions>[0],
  provider: string,
  model: string,
  allowedEvents: string[],
): EditorSuggestionResult => {
  const fallback = buildEditorSuggestions(input);
  const draft = `${input.title}\n${input.dek}\n${input.body}`;
  const allowedAssets = new Set([
    ...input.assets,
    ...detectAssets(draft),
  ]);
  const headlineSuggestions = asStringArray(raw.headlineSuggestions, 5, 200).filter(Boolean);
  const eventSlug = asString(raw.eventSlug, 160);
  return {
    ...fallback,
    headlineSuggestions: headlineSuggestions.length
      ? [...new Set([...headlineSuggestions, ...fallback.headlineSuggestions])].slice(0, 5)
      : fallback.headlineSuggestions,
    summary: asString(raw.summary, 1_000) || fallback.summary,
    notes: [...new Set([...asStringArray(raw.notes, 8, 500), ...fallback.notes])].slice(0, 10),
    unsupportedClaims: asStringArray(raw.unsupportedClaims, 8, 800).filter((text) => textIn(text, draft)),
    missingCitations: asStringArray(raw.missingCitations, 8, 800).filter((text) => textIn(text, draft)),
    tags: [...new Set([...asStringArray(raw.tags, 10, 40), ...fallback.tags])].slice(0, 10),
    assets: asStringArray(raw.assets, 12, 12)
      .map((value) => value.toUpperCase())
      .filter((value) => allowedAssets.has(value)),
    eventSlug: eventSlug && allowedEvents.includes(eventSlug) ? eventSlug : fallback.eventSlug,
    editorialQuestions: [
      ...new Set([...asStringArray(raw.editorialQuestions, 6, 400), ...fallback.editorialQuestions]),
    ].slice(0, 6),
    ...aiMeta(provider, model),
  };
};

export const interpretEventBriefing = (
  raw: Record<string, unknown>,
  fallback: EventBriefingResult,
  provider: string,
  model: string,
  record: { timelineTitles: string[]; storySentences: string[]; eventText: string; conflicts: string[] },
): EventBriefingResult => {
  const allowedDevelopments = [...record.timelineTitles, ...record.storySentences];
  const developments = asStringArray(raw.developments, 8, 600).filter((value) =>
    allowedDevelopments.some((allowed) => normaliseText(allowed) === normaliseText(value)),
  );
  const conflicts = asStringArray(raw.conflicts, 6, 600).filter((value) =>
    record.conflicts.some((allowed) => textIn(value, allowed) || textIn(allowed, value)),
  );
  const entities = asStringArray(raw.entities, 12, 120).filter((value) => textIn(value, record.eventText));
  return {
    ...fallback,
    headline: asString(raw.headline, 200) || fallback.headline,
    developments: developments.length ? developments : fallback.developments,
    conflicts: conflicts.length ? conflicts : fallback.conflicts,
    entities: entities.length ? entities : fallback.entities,
    suggestedSources: [...new Set([...asStringArray(raw.suggestedSources, 8, 400), ...fallback.suggestedSources])].slice(0, 8),
    ...aiMeta(provider, model),
    caveat:
      'AI-assisted briefing of the existing event record. Verification, chronology and corrections are unchanged.',
  };
};

export const summariseForFallback = summariseArticle;
export const researchDepthLabels: Record<string, string> = Object.fromEntries(
  researchDepths.map((depth) => [depth, depth[0].toUpperCase() + depth.slice(1)]),
);
export const stripAiText = sanitizeAiText;
