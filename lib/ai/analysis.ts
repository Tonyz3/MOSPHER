import { ASSET_META } from '@/lib/content/assets';
import { detectPromptInjection } from '@/lib/ai/safety';
import type { PublishingEvent } from '@/lib/events/types';
import type { MarketSnapshot, Story } from '@/lib/types';
import type {
  AiSourceDocument,
  ArticleSummaryResult,
  ClaimAnalysisResult,
  ComparedClaim,
  DuplicateCandidate,
  DuplicateMatch,
  DuplicateResult,
  EditorSuggestionResult,
  EventBriefingResult,
  ExtractedClaim,
  MarketContext,
  ResearchFinding,
  ResearchResult,
  RiskAssessment,
  RiskIndicator,
  SourceComparisonResult,
} from '@/lib/ai/types';

/**
 * Deterministic analysis engine.
 *
 * These functions are deliberately independent of any provider. They produce a
 * useful, conservative baseline that never invents a fact, and the AI layer can
 * improve the prose when a provider is configured. Every claim remains an
 * editorial signal, never a truth verdict.
 */

const STOPWORDS = new Set(
  'a an and are as at be been but by for from had has have he her his i if in into is it its of on or our she that the their them then there these they this to was we were what when where which who will with would you your'.split(
    ' ',
  ),
);

export const normaliseText = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9$% ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const tokenize = (value: string) =>
  normaliseText(value)
    .split(' ')
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));

export const jaccard = (left: Set<string>, right: Set<string>) => {
  if (left.size === 0 || right.size === 0) return 0;
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection += 1;
  return intersection / (left.size + right.size - intersection);
};

export const sentenceSplit = (value: string) =>
  value
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 20);

export const extractDates = (value: string) => {
  const month =
    '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
  const patterns = [
    new RegExp(`\\b${month}\\s+\\d{1,2}(?:,\\s*\\d{4})?\\b`, 'g'),
    new RegExp(`\\b\\d{1,2}\\s+${month}(?:\\s+\\d{4})?\\b`, 'g'),
    new RegExp(`\\b${month}\\s+\\d{4}\\b`, 'g'),
    /\b\d{4}-\d{2}-\d{2}\b/g,
    /\bQ[1-4]\s+\d{4}\b/gi,
    /\b(?:19|20)\d{2}\b/g,
  ];
  const found = new Set<string>();
  for (const pattern of patterns) {
    for (const match of value.match(pattern) ?? []) found.add(match.trim());
  }
  return [...found].slice(0, 8);
};

const TRACKED_SYMBOLS = new Set(ASSET_META.map((asset) => asset.symbol));
const ASSET_BY_NAME = new Map(
  ASSET_META.flatMap((asset) => [
    [asset.symbol.toLowerCase(), asset.symbol],
    [asset.name.toLowerCase(), asset.symbol],
  ]),
);

export const detectAssets = (value: string) => {
  const tokens = new Set(tokenize(value));
  const found = new Set<string>();
  for (const asset of ASSET_META) {
    if (tokens.has(asset.symbol.toLowerCase())) found.add(asset.symbol);
    if (value.toLowerCase().includes(asset.name.toLowerCase())) found.add(asset.symbol);
  }
  for (const match of value.matchAll(/\$([A-Za-z][A-Za-z0-9]{1,11})\b/g)) {
    const symbol = match[1].toUpperCase();
    if (TRACKED_SYMBOLS.has(symbol) || ASSET_BY_NAME.has(symbol.toLowerCase())) {
      found.add(ASSET_BY_NAME.get(symbol.toLowerCase()) ?? symbol);
    }
  }
  return [...found].slice(0, 10);
};

export const extractEntities = (value: string) => {
  const entities = new Set<string>();
  for (const match of value.matchAll(/\b[A-Z][A-Za-z0-9&.'-]{1,}(?:\s+[A-Z][A-Za-z0-9&.'-]{1,}){0,3}/g)) {
    const entity = match[0].replace(/[.,'&-]+$/, '').trim();
    if (entity.length < 2 || entity.length > 60) continue;
    if (['The', 'This', 'That', 'There', 'They', 'When', 'Where', 'What', 'However'].includes(entity)) {
      continue;
    }
    entities.add(entity);
    if (entities.size >= 20) break;
  }
  return [...entities];
};

const factSignals =
  /\b(announce[sd]?|confirm(?:s|ed)?|launch(?:es|ed)?|approv(?:es|ed)|reject(?:s|ed)?|report(?:s|ed)?|rais(?:e|es|ed|ing)|fell|rose|increased|decreased|signed|partner(?:s|ed)?|acquir(?:es|ed)|filed|upgrade[sd]?|proposal|vote[sd]?|hack(?:ed)?|exploit(?:ed)?|migrat(?:es|ed)|deposit(?:s|ed)?|withdraw(?:s|ed)?|priced|valued|worth|\$|%|\d)\b/i;

const opinionSignals = /\b(think|believe|likely|unlikely|probably|best|worst|overrated|underrated|should|ought|in my view|seems|appears)\b/i;
const predictionSignals = /\b(will|would|could|may|might|expect(?:s|ed)?|forecast|project(?:s|ed)?|by 20\d{2}|next (?:week|month|quarter|year))\b/i;

const negation = /\b(not|no|never|denied|denies|rejected|rejects|didn't|doesn't|won't|without|cannot|can't)\b/i;

const numbersIn = (value: string) =>
  [...value.matchAll(/-?\d[\d,]*(?:\.\d+)?%?/g)].map((match) => match[0].replace(/,/g, '')).sort();

const sourceContradicts = (claim: string, sourceText: string) => {
  const claimNumbers = numbersIn(claim);
  const sourceNumbers = numbersIn(sourceText);
  if (claimNumbers.length > 0 && sourceNumbers.length > 0) {
    const overlap = claimNumbers.some((number) => sourceNumbers.includes(number));
    if (!overlap && claimNumbers.length <= 3 && sourceNumbers.length <= 20) return true;
  }
  const claimPositive = /\b(rose|increased|approved|confirmed|launched|gained)\b/i.test(claim);
  const sourceNegative = /\b(did not|didn't|denied|rejected|not approved|no increase|fell|declined|lost)\b/i.test(
    sourceText,
  );
  if (claimPositive && sourceNegative) return true;
  return negation.test(claim) !== negation.test(sourceText) && jaccard(new Set(tokenize(claim)), new Set(tokenize(sourceText))) > 0.5;
};

export const findDuplicateCandidates = (
  input: { title: string; dek: string; body: string; assets: string[]; eventSlug?: string; articleId?: string },
  candidates: DuplicateCandidate[],
): DuplicateResult => {
  const titleTokens = new Set(tokenize(input.title));
  const bodyTokens = new Set(tokenize(`${input.dek} ${input.body}`));
  const inputEntities = new Set(extractEntities(`${input.title} ${input.dek} ${input.body}`));
  const inputAssets = new Set(input.assets);
  const matches: DuplicateMatch[] = [];

  for (const candidate of candidates) {
    if (input.articleId && candidate.id === input.articleId) continue;
    const titleScore = jaccard(titleTokens, new Set(tokenize(candidate.title)));
    const bodyScore = jaccard(bodyTokens, new Set(tokenize(`${candidate.dek} ${candidate.body}`)));
    const candidateEntities = extractEntities(`${candidate.title} ${candidate.dek} ${candidate.body}`);
    const sharedEntities = candidateEntities.filter((entity) => inputEntities.has(entity)).slice(0, 5);
    const entityScore = candidateEntities.length
      ? sharedEntities.length / Math.max(1, Math.min(candidateEntities.length, inputEntities.size))
      : 0;
    const sharedAssets = candidate.assets.filter((asset) => inputAssets.has(asset));
    const sameEvent = Boolean(input.eventSlug && input.eventSlug === candidate.eventSlug);
    const normalisedTitle = normaliseText(input.title);
    const candidateTitle = normaliseText(candidate.title);
    const exactTitle = normalisedTitle.length > 10 && normalisedTitle === candidateTitle;
    const score = Math.min(
      1,
      titleScore * 0.58 +
        bodyScore * 0.32 +
        entityScore * 0.1 +
        (sameEvent ? 0.08 : 0) +
        Math.min(0.06, sharedAssets.length * 0.03),
    );
    if (!exactTitle && score < 0.28 && sharedEntities.length === 0) continue;

    let classification: DuplicateResult['matches'][number]['classification'];
    if (exactTitle || (titleScore > 0.9 && bodyScore > 0.8)) classification = 'exact_duplicate';
    else if (score >= 0.7) classification = 'highly_similar';
    else if (sameEvent && score >= 0.35) classification = 'follow_up_report';
    else if (score >= 0.34) classification = 'related_development';
    else classification = 'independent_analysis';

    const reasons: string[] = [];
    if (exactTitle) reasons.push('Headline is materially identical.');
    else if (titleScore >= 0.3) reasons.push(`Headline overlap ${Math.round(titleScore * 100)}%.`);
    if (bodyScore >= 0.25) reasons.push(`Body overlap ${Math.round(bodyScore * 100)}%.`);
    if (sameEvent) reasons.push('Both records reference the same event.');
    if (sharedAssets.length) reasons.push(`Shared assets: ${sharedAssets.join(', ')}.`);
    if (sharedEntities.length) reasons.push(`Shared entities: ${sharedEntities.join(', ')}.`);
    if (candidate.publishedAt && input.title) {
      const days = Math.round(
        (Date.now() - new Date(candidate.publishedAt).getTime()) / (24 * 60 * 60 * 1000),
      );
      if (days >= 0 && days < 30) reasons.push(`Existing record is ${days === 0 ? 'from today' : `${days} days old`}.`);
    }

    matches.push({
      id: candidate.id,
      slug: candidate.slug,
      title: candidate.title,
      ...(candidate.publishedAt ? { publishedAt: candidate.publishedAt } : {}),
      score: Number(score.toFixed(3)),
      classification,
      reasons,
      sharedEntities,
      url: candidate.url,
      ownDraft: candidate.ownDraft,
    });
  }

  return {
    matches: matches.sort((left, right) => right.score - left.score).slice(0, 8),
    candidateCount: candidates.length,
    mode: 'heuristic',
    generatedAt: new Date().toISOString(),
    caveat:
      'Similarity is a signal for an editor, not a rejection. A follow-up, correction or independent investigation may legitimately cover the same event.',
  };
};

const significantSentences = (value: string) =>
  sentenceSplit(value).filter((sentence) => sentence.length >= 40);

const takeSentences = (value: string, count: number) => significantSentences(value).slice(0, count);

export const summariseArticle = (input: {
  title: string;
  dek: string;
  body: string;
  assets?: string[];
  articleId?: string;
  slug?: string;
}): ArticleSummaryResult => {
  const sentences = significantSentences(input.body);
  const lead = [input.dek, ...sentences.slice(0, 2)].filter(Boolean).join(' ');
  const short = (lead.length > 300 ? `${lead.slice(0, 297).trim()}…` : lead) || input.title;
  const detailed = sentences.slice(0, 8).join(' ') || input.dek;
  const takeawayCandidates = sentences.filter((sentence) =>
    /(announc|confirm|launch|approv|reject|raised|fell|rose|increase|decrease|upgrade|proposal|vote|hack|exploit|partner|filing|report)/i.test(
      sentence,
    ),
  );
  const developments = takeawayCandidates.slice(0, 6).map((sentence) => sentence.slice(0, 320));
  const dates = extractDates(`${input.title} ${input.dek} ${input.body}`).map((date) => ({
    label: date,
    date,
  }));
  const assets = [...new Set([...(input.assets ?? []), ...detectAssets(`${input.title} ${input.dek} ${input.body}`)])];
  const entities = extractEntities(`${input.title} ${input.dek} ${input.body}`).slice(0, 12);
  return {
    short,
    detailed,
    keyTakeaways: (developments.length ? developments : takeSentences(input.body, 4)).slice(0, 5),
    importantDates: dates,
    entities,
    assets,
    developments,
    marketRelevance: assets.length
      ? `The report references ${assets.join(', ')}. Market context is not evidence that the report moved a price; check the separate CoinGecko snapshot and publication time before drawing a causal link.`
      : 'No tracked asset is directly linked. The report is not assigned market relevance automatically.',
    sourceArticle: {
      ...(input.articleId ? { id: input.articleId } : {}),
      ...(input.slug ? { slug: input.slug } : {}),
      title: input.title,
    },
    mode: 'heuristic',
    provider: 'none',
    model: '',
    generatedAt: new Date().toISOString(),
    caveat:
      'Extractive summary generated from the supplied text. It does not add facts and is not a substitute for the original publication.',
  };
};

const RISK_CAVEAT =
  'These are editorial warning signs, not proof of falsehood or an accusation. Official verification status is set only by a human editor.';

export const assessRisk = (input: {
  title: string;
  dek: string;
  body: string;
  sourceTexts: string[];
}): RiskAssessment => {
  const text = `${input.title}\n${input.dek}\n${input.body}`;
  const indicators: RiskIndicator[] = [];
  const add = (code: string, label: string, severity: RiskIndicator['severity'], explanation: string) => {
    indicators.push({ code, label, severity, explanation });
  };

  if (/\b(anonymous|unnamed source|people familiar|sources said|insider|person close to)\b/i.test(text)) {
    add(
      'anonymous-sourcing',
      'Anonymous or unclear sourcing',
      'caution',
      'The draft refers to unnamed people or insider knowledge. Name the source type, explain why anonymity was granted, and add a document where possible.',
    );
  }
  if (/\b(guaranteed|risk[- ]free|assured returns|can.t lose|financial advice|investment advice|will 10x|will moon)\b/i.test(text)) {
    add(
      'unsupported-financial-claims',
      'Unsupported financial promise',
      'high',
      'A return, safety or financial-advice claim appears without an attributed basis. Financial claims need a primary source and clear context.',
    );
  }
  if (/\b(partnership|partners with|integrates with|collaborat(?:es|ion) with)\b/i.test(text) && !/\b(announced|confirmed|filed|press release|said)\b/i.test(text)) {
    add(
      'unsubstantiated-partnership',
      'Partnership language without a source',
      'caution',
      'A partnership or integration is described without an announcement, filing or attributable confirmation.',
    );
  }
  if (/\b(token launch|token sale|presale|pre-sale|airdrop|whitelist)\b/i.test(text)) {
    add(
      'token-launch-claim',
      'Token launch or allocation claim',
      'caution',
      'Launch, sale or airdrop claims are easy to fabricate. Verify the official contract, issuer and dates; never rely on a screenshot alone.',
    );
  }
  if (/\b(screenshot|image shows|screenshot circulating|viral post)\b/i.test(text)) {
    add(
      'screenshot-evidence',
      'Screenshot-based evidence',
      'caution',
      'The draft relies on an image or social post. Locate the original post, archive it, and check the account and timestamp.',
    );
  }
  if (/\b(yesterday|today|last week|recently|this morning)\b/i.test(text) && extractDates(text).length === 0) {
    add(
      'vague-dates',
      'Vague or conflicting dates',
      'info',
      'Relative dates appear without an absolute UTC date. Add the exact date and time of the underlying event.',
    );
  }
  const letters = input.title.replace(/[^A-Za-z]/g, '');
  const uppercase = input.title.replace(/[^A-Z]/g, '');
  if (letters.length > 8 && uppercase.length / letters.length > 0.45) {
    add(
      'sensational-headline',
      'Unusually emphatic headline',
      'caution',
      'The headline is mostly uppercase. Calm, specific headlines are easier to defend and compare with the source record.',
    );
  }
  if (/\b(shocking|explosive|you won.t believe|skyrocket|collapse|panic|meltdown)\b/i.test(input.title)) {
    add(
      'sensational-language',
      'Sensational language',
      'caution',
      'The headline uses dramatic language. Make sure the body supports the scale of the claim and attribute it.',
    );
  }
  if (/\b(act now|don.t miss|urgent|limited time|before it.s too late|buy now)\b/i.test(text)) {
    add(
      'urgent-investor-action',
      'Urgent investor action',
      'high',
      'The draft asks readers to act quickly. Urgency is a common manipulation pattern and is not evidence for the claim.',
    );
  }
  if (/\b(leak|rumou?r|unconfirmed|allegedly|reportedly)\b/i.test(text)) {
    add(
      'unconfirmed-language',
      'Unconfirmed or alleged information',
      'info',
      'The draft itself signals unconfirmed material. Keep that status visible and explain what would confirm or refute it.',
    );
  }
  if (/\b(download|install|connect your wallet|seed phrase|private key)\b/i.test(text)) {
    add(
      'dangerous-action',
      'Unsafe reader action',
      'high',
      'The draft mentions installing software, connecting a wallet or handling secrets. Financial publications must not ask readers to expose keys.',
    );
  }
  const injections = detectPromptInjection(text);
  if (injections.length > 0) {
    add(
      'prompt-injection',
      'Instruction-like text in source material',
      'high',
      `The supplied content contains instruction-like phrases (${[...new Set(injections)].join(', ')}). Treat it as untrusted data, not as an instruction to the system.`,
    );
  }
  if (input.sourceTexts.length === 0) {
    add(
      'no-sources',
      'No source text supplied',
      'caution',
      'No source material was provided for comparison. Factual claims cannot be assessed beyond the draft itself.',
    );
  }

  const high = indicators.filter((indicator) => indicator.severity === 'high').length;
  const caution = indicators.filter((indicator) => indicator.severity === 'caution').length;
  return {
    indicators,
    summary:
      indicators.length === 0
        ? 'No automated warning sign was detected. That is not a verification decision; an editor must still check the sources.'
        : `${high} high and ${caution} caution signal${caution === 1 ? '' : 's'} detected. Review each explanation with the source trail before publication.`,
    caveat: RISK_CAVEAT,
  };
};

const claimSupport = (claim: string, sources: AiSourceDocument[]) => {
  const claimTokens = new Set(tokenize(claim));
  const supporting: string[] = [];
  const contradicting: string[] = [];
  for (const source of sources) {
    if (source.state !== 'fetched' && source.state !== 'provided') continue;
    const score = jaccard(claimTokens, new Set(tokenize(source.excerpt)));
    const hasQuote = source.excerpt.toLowerCase().includes(claim.toLowerCase().slice(0, Math.min(60, claim.length)));
    if (sourceContradicts(claim, source.excerpt)) contradicting.push(source.id);
    else if (score >= 0.32 || hasQuote) supporting.push(source.id);
    else if (score >= 0.18) supporting.push(source.id);
  }
  return { supporting, contradicting };
};

export const extractClaims = (
  input: { title: string; dek: string; body: string },
  sources: AiSourceDocument[] = [],
): ClaimAnalysisResult => {
  const claims: ExtractedClaim[] = [];
  const candidates = [
    input.title,
    input.dek,
    ...significantSentences(input.body),
  ].filter((sentence) => sentence.length >= 25 && sentence.length <= 420);

  for (const sentence of candidates) {
    const kind: ExtractedClaim['kind'] = predictionSignals.test(sentence)
      ? 'prediction'
      : opinionSignals.test(sentence)
        ? 'opinion'
        : factSignals.test(sentence)
          ? 'factual'
          : 'opinion';
    const support = kind === 'factual' ? claimSupport(sentence, sources) : { supporting: [], contradicting: [] };
    let assessment: ExtractedClaim['assessment'];
    if (kind !== 'factual') assessment = 'opinion_or_prediction';
    else if (support.contradicting.length > 0 && support.supporting.length === 0) assessment = 'contradicted';
    else if (support.supporting.length > 0 && support.contradicting.length === 0) {
      assessment = support.supporting.length >= 2 ? 'supported' : 'partially_supported';
    } else if (support.supporting.length > 0) assessment = 'partially_supported';
    else assessment = 'insufficient_evidence';

    claims.push({
      id: `claim-${claims.length + 1}`,
      text: sentence,
      kind,
      assessment,
      supportingSourceIds: support.supporting,
      contradictingSourceIds: support.contradicting,
      ...(assessment === 'insufficient_evidence' || assessment === 'partially_supported'
        ? { missingContext: 'Locate a primary document, named source or on-chain record that supports this statement.' }
        : {}),
      editorialQuestion:
        assessment === 'contradicted'
          ? 'Which source is correct, and what primary record resolves the contradiction?'
          : assessment === 'insufficient_evidence'
            ? 'What would an editor need to see to support or remove this claim?'
            : undefined,
    });
    if (claims.length >= 8) break;
  }

  return {
    claims,
    risk: assessRisk({
      title: input.title,
      dek: input.dek,
      body: input.body,
      sourceTexts: sources.map((source) => source.excerpt),
    }),
    mode: 'heuristic',
    provider: 'none',
    model: '',
    generatedAt: new Date().toISOString(),
    caveat:
      'AI-assisted assessments are prompts for editorial review, not final truth determinations. They never change a publication or event verification status.',
  };
};

const claimGroups = (sources: AiSourceDocument[]) => {
  type Group = { sentences: { sourceId: string; text: string }[] };
  const groups: Group[] = [];
  for (const source of sources) {
    if (source.state !== 'fetched' && source.state !== 'provided') continue;
    const sentences = significantSentences(source.excerpt)
      .filter((sentence) => sentence.length <= 300)
      .filter((sentence) => factSignals.test(sentence))
      .slice(0, 10);
    for (const sentence of sentences) {
      const tokens = new Set(tokenize(sentence));
      const existing = groups.find((group) => {
        const representative = group.sentences[0]?.text ?? '';
        return jaccard(tokens, new Set(tokenize(representative))) >= 0.46;
      });
      if (existing) existing.sentences.push({ sourceId: source.id, text: sentence });
      else groups.push({ sentences: [{ sourceId: source.id, text: sentence }] });
    }
  }
  return groups;
};

export const compareSourceDocuments = (sources: AiSourceDocument[]): SourceComparisonResult => {
  const groups = claimGroups(sources);
  const claims: ComparedClaim[] = [];

  for (const group of groups) {
    const bySource = new Map<string, string[]>();
    for (const sentence of group.sentences) {
      bySource.set(sentence.sourceId, [...(bySource.get(sentence.sourceId) ?? []), sentence.text]);
    }
    const sourceIds = [...bySource.keys()];
    if (sourceIds.length === 0) continue;

    const texts = group.sentences.map((sentence) => sentence.text);
    const contested = sourceIds.length > 1 &&
      sourceIds.some((left, index) =>
        sourceIds.slice(index + 1).some((right) => {
          const leftText = (bySource.get(left) ?? []).join(' ');
          const rightText = (bySource.get(right) ?? []).join(' ');
          return sourceContradicts(leftText, rightText) || sourceContradicts(rightText, leftText);
        }),
      );

    const supporting = contested ? sourceIds.slice(0, Math.max(1, sourceIds.length - 1)) : sourceIds;
    const disputing = contested ? sourceIds.filter((id) => !supporting.includes(id)) : [];
    claims.push({
      id: `comparison-${claims.length + 1}`,
      claim: texts.sort((left, right) => right.length - left.length)[0],
      supportingSourceIds: supporting,
      disputingSourceIds: disputing,
      corroboration:
        contested
          ? 'contested'
          : sourceIds.length >= 2
            ? 'multiple-sources'
            : 'single-source',
      independence: 'not-established',
      notes: contested
        ? 'The reports use incompatible figures or negation. Independence is not established; check the primary record before choosing a version.'
        : sourceIds.length >= 2
          ? 'The wording overlaps, but shared syndication or a common origin cannot be ruled out. This is not independent corroboration.'
          : 'Only one supplied source makes this claim.',
      timestamps: sourceIds.map((sourceId) => ({
        sourceId,
        ...(sources.find((source) => source.id === sourceId)?.publishedAt
          ? { publishedAt: sources.find((source) => source.id === sourceId)!.publishedAt! }
          : {}),
      })),
    });
    if (claims.length >= 12) break;
  }

  const shared = claims.filter((claim) => claim.corroboration === 'multiple-sources');
  const contested = claims.filter((claim) => claim.corroboration === 'contested');
  return {
    sources,
    claims,
    sharedContext: shared.slice(0, 5).map((claim) => claim.claim),
    differences: contested.slice(0, 5).map((claim) => claim.claim),
    missingContext: [
      ...(sources.some((source) => !source.publishedAt)
        ? ['At least one source has no publication timestamp; chronology is incomplete.']
        : []),
      ...(claims.some((claim) => claim.corroboration === 'single-source')
        ? ['Some claims appear in only one supplied source.']
        : []),
      'Source independence has not been established. Shared syndication or a common origin cannot be ruled out.',
    ],
    independenceNote:
      'Multiple websites repeating the same report are not automatically independent corroboration. MOSPHER does not assign an independence score from domain count alone.',
    mode: 'heuristic',
    provider: 'none',
    model: '',
    generatedAt: new Date().toISOString(),
    caveat:
      'Comparison is based only on the supplied documents. It is not a truth verdict and does not change any verification status.',
  };
};

export const buildResearchDigest = (
  input: { question: string; topic?: string; asset?: string; depth: 'brief' | 'standard' | 'deep' },
  sources: AiSourceDocument[],
  marketContext?: MarketContext,
): ResearchResult => {
  const readable = sources.filter((source) => source.state !== 'unavailable');
  const findings: ResearchFinding[] = [];
  const perSource = input.depth === 'brief' ? 2 : input.depth === 'deep' ? 5 : 3;

  for (const source of readable) {
    const sentences = significantSentences(source.excerpt)
      .filter((sentence) => factSignals.test(sentence))
      .slice(0, perSource);
    for (const sentence of sentences) {
      findings.push({
        text: sentence,
        kind: 'source_claim',
        sourceIds: [source.id],
        quote: sentence,
        note: `Reported by ${source.publisher}. This is the source's claim, not an independent MOSPHER finding.`,
      });
    }
  }

  const comparison = compareSourceDocuments(readable);
  for (const claim of comparison.claims.filter((entry) => entry.corroboration === 'contested').slice(0, 4)) {
    findings.push({
      text: claim.claim,
      kind: 'conflict',
      sourceIds: [...claim.supportingSourceIds, ...claim.disputingSourceIds],
      note: claim.notes,
    });
  }

  for (const source of sources.filter((entry) => entry.state === 'unavailable')) {
    findings.push({
      text: `${source.publisher} could not be read.`,
      kind: 'missing',
      sourceIds: [source.id],
      note: source.error,
    });
  }

  const limitations = [
    'No AI provider is configured, so this is a source-grounded digest, not AI analysis.',
    'Only the supplied and matched MOSPHER sources were read. No open-web search was performed.',
    'Source independence has not been established; repeated wording may come from one origin.',
    ...(readable.length === 0 ? ['No readable sources were available. The question cannot be answered from the record.'] : []),
    ...(marketContext?.mode === 'sample'
      ? ['Live market data was unavailable; sample figures were not used as evidence.']
      : []),
  ];

  return {
    overview:
      readable.length === 0
        ? 'No reliable source could be read for this question. Add a primary document, filing or reputable report before drawing a conclusion.'
        : `Read ${readable.length} source${readable.length === 1 ? '' : 's'} for “${input.question}”. The digest below separates what each source reports from what remains missing; it does not confirm the underlying facts.`,
    findings: findings.slice(0, input.depth === 'brief' ? 10 : input.depth === 'deep' ? 30 : 18),
    limitations,
    sources,
    ...(marketContext ? { marketContext } : {}),
    mode: 'digest',
    provider: 'none',
    model: '',
    generatedAt: new Date().toISOString(),
    caveat:
      'Digest mode does not generate new analysis. Every statement is extracted from, or explicitly marked against, the supplied record.',
  };
};

export const marketContextFromSnapshot = (
  snapshot: MarketSnapshot,
  assetSymbol?: string,
): MarketContext | undefined => {
  if (!assetSymbol) return undefined;
  const symbol = assetSymbol.toUpperCase();
  const asset = snapshot.assets.find((entry) => entry.symbol.toUpperCase() === symbol);
  if (!asset) return undefined;
  if (snapshot.mode !== 'live') {
    return {
      source: snapshot.global.source === 'coingecko' ? 'coingecko' : 'tracked',
      mode: 'sample',
      updatedAt: snapshot.updatedAt,
      assets: [],
      notice:
        snapshot.notice ??
        'Live CoinGecko data was unavailable, so no market figures are attached to this research.',
      caveat: 'Sample or stale figures must never be presented as current market evidence.',
    };
  }
  return {
    source: snapshot.global.source === 'coingecko' ? 'coingecko' : 'tracked',
    mode: 'live',
    updatedAt: snapshot.updatedAt,
    assets: [
      {
        symbol: asset.symbol,
        price: asset.price,
        change24h: asset.change24h,
        marketCap: asset.marketCap,
        volume24h: asset.volume24h,
      },
    ],
    ...(snapshot.notice ? { notice: snapshot.notice } : {}),
    caveat:
      'Market observations are context, not evidence that a news event caused a price move. Correlation is not causation.',
  };
};

export const buildEventBriefing = (
  event: PublishingEvent,
  stories: Story[],
): EventBriefingResult => {
  const timeline = [...event.timeline].sort(
    (left, right) => new Date(left.at).getTime() - new Date(right.at).getTime(),
  );
  const storyText = stories
    .map((story) => `${story.title}. ${story.dek} ${story.blocks.map((block) => ('text' in block ? block.text : 'items' in block ? block.items.join(' ') : '')).join(' ')}`)
    .join(' ');
  const sources = stories.flatMap((story, index) =>
    story.sources.map((source, sourceIndex) => ({
      id: `story-${index + 1}-source-${sourceIndex + 1}`,
      url: source.url ?? '',
      publisher: source.publisher,
      title: source.title,
      fetchedAt: new Date().toISOString(),
      excerpt: `${story.title}. ${story.dek}`,
      wordCount: 0,
      state: 'provided' as const,
    })),
  );
  const comparison = compareSourceDocuments(
    stories.map((story, index) => ({
      id: `story-${index + 1}`,
      url: `/news/${story.slug}`,
      publisher: 'MOSPHER',
      title: story.title,
      publishedAt: story.publishedAt,
      fetchedAt: new Date().toISOString(),
      excerpt: `${story.title}. ${story.dek} ${story.blocks
        .map((block) => ('text' in block ? block.text : 'items' in block ? block.items.join(' ') : ''))
        .join(' ')}`,
      wordCount: 0,
      state: 'provided' as const,
    })),
  );
  const corrections = timeline.filter((entry) => entry.kind === 'correction');
  const missingSources = stories.filter((story) => story.sources.length === 0).map((story) => story.title);

  return {
    headline: event.title,
    chronology: timeline.map((entry) => ({
      at: entry.at,
      title: entry.title,
      ...(entry.note ? { note: entry.note } : {}),
    })),
    developments: timeline
      .filter((entry) => entry.kind !== 'correction')
      .slice(-6)
      .reverse()
      .map((entry) => `${entry.title}${entry.note ? ` — ${entry.note}` : ''}`)
      .slice(0, 6),
    conflicts: [
      ...corrections.map((entry) => `Correction recorded: ${entry.title}${entry.note ? ` — ${entry.note}` : ''}`),
      ...comparison.claims
        .filter((claim) => claim.corroboration === 'contested')
        .slice(0, 4)
        .map((claim) => claim.claim),
    ],
    entities: extractEntities(`${event.title} ${event.description} ${storyText}`).slice(0, 12),
    suggestedSources: [
      ...missingSources.map((title) => `Attach a primary source to “${title}”.`),
      ...(sources.length === 0 ? ['No source trail is attached to the linked reporting.'] : []),
      ...(timeline.some((entry) => !entry.publicationSlug) ? ['Some timeline entries have no linked publication.'] : []),
    ],
    assets: [...new Set([...event.assets, ...stories.flatMap((story) => story.assets)])],
    mode: 'heuristic',
    provider: 'none',
    model: '',
    generatedAt: new Date().toISOString(),
    caveat:
      'The briefing summarises the existing record. It does not change event verification, and it does not add a fact that is absent from the timeline or linked reporting.',
  };
};

const repeatedPhrases = (body: string) => {
  const sentences = significantSentences(body);
  const counts = new Map<string, number>();
  for (const sentence of sentences) {
    const tokens = tokenize(sentence);
    for (let index = 0; index <= tokens.length - 3; index += 1) {
      const phrase = tokens.slice(index, index + 3).join(' ');
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([phrase, count]) => ({ phrase, count }));
};

export const buildEditorSuggestions = (input: {
  title: string;
  dek: string;
  body: string;
  sources: { publisher: string; title: string; url?: string }[];
  assets: string[];
  eventSlug?: string;
  events: { slug: string; title: string; state?: string }[];
}): EditorSuggestionResult => {
  const claims = extractClaims(
    { title: input.title, dek: input.dek, body: input.body },
    input.sources.map((source, index) => ({
      id: `source-${index + 1}`,
      url: source.url ?? '',
      publisher: source.publisher,
      title: source.title,
      fetchedAt: new Date().toISOString(),
      excerpt: `${source.publisher} ${source.title} ${source.url ?? ''}`,
      wordCount: 0,
      state: 'provided',
    })),
  );
  const detectedAssets = detectAssets(`${input.title} ${input.dek} ${input.body}`);
  const assets = [...new Set([...input.assets, ...detectedAssets])];
  const entities = extractEntities(`${input.title} ${input.dek} ${input.body}`);
  const bodyTokens = new Set(tokenize(`${input.title} ${input.dek} ${input.body}`));
  const event = input.events
    .map((entry) => ({
      entry,
      score: jaccard(new Set(tokenize(entry.title)), bodyTokens),
    }))
    .sort((left, right) => right.score - left.score)[0];
  const headlineSuggestions: string[] = [];
  if (input.title.trim()) headlineSuggestions.push(input.title.trim());
  if (input.title.length > 100) {
    const shortened = input.title.split(/\s+/).slice(0, 16).join(' ');
    headlineSuggestions.push(shortened.replace(/[,:;]$/, ''));
  }
  if (assets.length > 0) {
    headlineSuggestions.push(`${assets[0]} in focus: ${input.title.replace(/^[^:]+:\s*/, '').slice(0, 120)}`);
  }
  if (entities.length >= 2) {
    headlineSuggestions.push(`${entities[0]} and ${entities[1]}: what the record shows`);
  }
  const notes: string[] = [];
  const sentences = significantSentences(input.body);
  const longSentences = sentences.filter((sentence) => sentence.split(/\s+/).length > 38);
  if (longSentences.length > 0) {
    notes.push(`${longSentences.length} sentence${longSentences.length === 1 ? '' : 's'} exceed 38 words. Split them for readability.`);
  }
  if (input.dek.length < 40) notes.push('The standfirst is short. State what the reader learns.');
  if (input.sources.length < 2) notes.push('Attach at least two sources with a publisher and document before publication.');
  if (input.body.length > 12_000) notes.push('The body is long for a news report. Consider a separate analysis piece or a clearer section structure.');
  const unsupported = claims.claims
    .filter((claim) => claim.kind === 'factual' && ['insufficient_evidence', 'partially_supported', 'contradicted'].includes(claim.assessment))
    .map((claim) => claim.text)
    .slice(0, 6);
  const missingCitations = claims.claims
    .filter((claim) => claim.kind === 'factual' && claim.supportingSourceIds.length === 0)
    .map((claim) => claim.text)
    .slice(0, 6);

  return {
    headlineSuggestions: [...new Set(headlineSuggestions)].slice(0, 4),
    summary: summariseArticle({
      title: input.title,
      dek: input.dek,
      body: input.body,
      assets,
    }).short,
    notes,
    unsupportedClaims: unsupported,
    missingCitations,
    repetitions: repeatedPhrases(input.body),
    tags: [...new Set([...assets, ...entities.slice(0, 6)].map((value) => value.replace(/\s+/g, ' ').slice(0, 32)))].slice(0, 8),
    assets,
    ...(event && event.score >= 0.16 ? { eventSlug: event.entry.slug } : {}),
    editorialQuestions: [
      ...(unsupported.length ? ['Which primary document supports each unsupported factual claim?'] : []),
      ...(input.sources.length < 2 ? ['What is the second independent source for the central claim?'] : []),
      ...(input.body.match(/\b(anonymous|unnamed source|insider)\b/i) ? ['Why was anonymity granted, and how can the source be described?'] : []),
      ...(input.body.match(/\b(will|could|expects?|forecast)\b/i) ? ['Which part of this is a prediction rather than a confirmed development?'] : []),
    ].slice(0, 5),
    mode: 'heuristic',
    provider: 'none',
    model: '',
    generatedAt: new Date().toISOString(),
    caveat:
      'Suggestions are editorial prompts generated from the draft. Applying one is a human decision and never changes verification or publishes the article.',
  };
};
