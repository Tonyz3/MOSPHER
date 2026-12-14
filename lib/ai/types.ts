/** Shared types for the MOSPHER AI research and editorial system. */

export type AiTask =
  | 'research'
  | 'compare'
  | 'summarise'
  | 'claims'
  | 'risk'
  | 'duplicates'
  | 'editor'
  | 'event_briefing';

export type AiMode = 'ai' | 'heuristic' | 'digest';

export type ResearchDepth = 'brief' | 'standard' | 'deep';

export const researchDepths: ResearchDepth[] = ['brief', 'standard', 'deep'];

export type ResearchFindingKind =
  | 'confirmed'
  | 'source_claim'
  | 'conflict'
  | 'unverified'
  | 'missing'
  | 'interpretation';

export type SourceState = 'fetched' | 'provided' | 'unavailable';

/** A source document the research engine is allowed to cite. */
export interface AiSourceDocument {
  id: string;
  url: string;
  publisher: string;
  title: string;
  publishedAt?: string;
  fetchedAt: string;
  excerpt: string;
  wordCount: number;
  state: SourceState;
  error?: string;
}

export interface ResearchFinding {
  text: string;
  kind: ResearchFindingKind;
  sourceIds: string[];
  quote?: string;
  note?: string;
}

export interface MarketContextAsset {
  symbol: string;
  price: number;
  change24h: number;
  marketCap?: number;
  volume24h?: number;
}

export interface MarketContext {
  source: 'coingecko' | 'tracked';
  mode: 'live' | 'sample';
  updatedAt?: string;
  assets: MarketContextAsset[];
  notice?: string;
  caveat: string;
}

export interface ResearchResult {
  overview: string;
  findings: ResearchFinding[];
  limitations: string[];
  sources: AiSourceDocument[];
  marketContext?: MarketContext;
  mode: AiMode;
  provider: string;
  model: string;
  generatedAt: string;
  caveat: string;
}

export interface ResearchSession {
  id: string;
  ownerId: string;
  title: string;
  question: string;
  topic?: string;
  asset?: string;
  depth: ResearchDepth;
  status: 'complete' | 'failed';
  result: ResearchResult;
  saved: boolean;
  publicationId?: string;
  createdAt: string;
  updatedAt: string;
}

export type Corroboration =
  | 'single-source'
  | 'multiple-sources'
  | 'contested'
  | 'independent-not-established';

export interface ComparedClaim {
  id: string;
  claim: string;
  supportingSourceIds: string[];
  disputingSourceIds: string[];
  corroboration: Corroboration;
  independence: 'not-established';
  notes?: string;
  timestamps: { sourceId: string; publishedAt?: string }[];
}

export interface SourceComparisonResult {
  sources: AiSourceDocument[];
  claims: ComparedClaim[];
  sharedContext: string[];
  differences: string[];
  missingContext: string[];
  independenceNote: string;
  mode: AiMode;
  provider: string;
  model: string;
  generatedAt: string;
  caveat: string;
}

export type DuplicateClassification =
  | 'exact_duplicate'
  | 'highly_similar'
  | 'related_development'
  | 'follow_up_report'
  | 'independent_analysis';

export interface DuplicateCandidate {
  id: string;
  slug: string;
  title: string;
  dek: string;
  body: string;
  publishedAt?: string;
  updatedAt?: string;
  eventSlug?: string;
  assets: string[];
  url: string;
  ownDraft: boolean;
}

export interface DuplicateMatch {
  id: string;
  slug: string;
  title: string;
  publishedAt?: string;
  score: number;
  classification: DuplicateClassification;
  reasons: string[];
  sharedEntities: string[];
  url: string;
  ownDraft: boolean;
}

export interface DuplicateResult {
  matches: DuplicateMatch[];
  candidateCount: number;
  mode: AiMode;
  generatedAt: string;
  caveat: string;
}

export interface ArticleSummaryResult {
  short: string;
  detailed: string;
  keyTakeaways: string[];
  importantDates: { label: string; date: string }[];
  entities: string[];
  assets: string[];
  developments: string[];
  marketRelevance: string;
  sourceArticle: { id?: string; slug?: string; title: string };
  mode: AiMode;
  provider: string;
  model: string;
  generatedAt: string;
  caveat: string;
}

export type ClaimKind = 'factual' | 'opinion' | 'prediction';

export type ClaimAssessment =
  | 'supported'
  | 'partially_supported'
  | 'contradicted'
  | 'insufficient_evidence'
  | 'opinion_or_prediction';

export interface ExtractedClaim {
  id: string;
  text: string;
  kind: ClaimKind;
  assessment: ClaimAssessment;
  supportingSourceIds: string[];
  contradictingSourceIds: string[];
  missingContext?: string;
  editorialQuestion?: string;
}

export type RiskSeverity = 'info' | 'caution' | 'high';

export interface RiskIndicator {
  code: string;
  label: string;
  severity: RiskSeverity;
  explanation: string;
}

export interface RiskAssessment {
  indicators: RiskIndicator[];
  summary: string;
  caveat: string;
}

export interface ClaimAnalysisResult {
  claims: ExtractedClaim[];
  risk: RiskAssessment;
  mode: AiMode;
  provider: string;
  model: string;
  generatedAt: string;
  caveat: string;
}

export interface EditorSuggestionResult {
  headlineSuggestions: string[];
  summary?: string;
  notes: string[];
  unsupportedClaims: string[];
  missingCitations: string[];
  repetitions: { phrase: string; count: number }[];
  tags: string[];
  assets: string[];
  eventSlug?: string;
  editorialQuestions: string[];
  mode: AiMode;
  provider: string;
  model: string;
  generatedAt: string;
  caveat: string;
}

export interface EventBriefingResult {
  headline: string;
  chronology: { at: string; title: string; note?: string }[];
  developments: string[];
  conflicts: string[];
  entities: string[];
  suggestedSources: string[];
  assets: string[];
  mode: AiMode;
  provider: string;
  model: string;
  generatedAt: string;
  caveat: string;
}

export type AiUsageStatus = 'success' | 'error' | 'unavailable' | 'rate_limited' | 'cached';

export interface AiTokenUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
}

export interface AiUsageRecord {
  id: string;
  userId: string;
  task: AiTask;
  provider: string;
  model: string;
  status: AiUsageStatus;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
  errorCode?: string;
  requestHash: string;
  createdAt: string;
}

export interface AiUsageCounts {
  lastDay: number;
  lastHour: number;
}

export interface AiUsageSummary {
  totalRequests: number;
  successRequests: number;
  errors: number;
  unavailable: number;
  totalTokens: number;
  estimatedCostUsd: number | null;
  byTask: { task: AiTask; count: number }[];
  byUser: { userId: string; count: number }[];
  recent: AiUsageRecord[];
}

export interface AiAnalysisRecord {
  id: string;
  ownerId: string;
  kind: AiTask;
  publicationId?: string;
  eventId?: string;
  inputHash: string;
  result: unknown;
  mode: AiMode;
  provider: string;
  model: string;
  createdAt: string;
}

export interface ResearchPublicationLink {
  researchSessionId: string;
  publicationId: string;
  createdBy: string;
  createdAt: string;
}

export interface AiRuntimeConfig {
  provider: 'openai' | 'anthropic' | 'none';
  model: string;
  baseUrl: string;
  configured: boolean;
  timeoutMs: number;
  maxOutputTokens: number;
  dailyRequests: number;
  hourlyRequests: number;
  cacheTtlMinutes: number;
  maxResearchSources: number;
  inputPricePerMillion?: number;
  outputPricePerMillion?: number;
}
