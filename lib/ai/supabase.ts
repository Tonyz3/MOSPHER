import { createClient } from '@supabase/supabase-js';
import { PublishingError } from '@/lib/publishing/errors';
import { supabaseServiceKey, supabaseUrl } from '@/lib/supabase/env';
import type {
  AiAnalysisRecord,
  AiSourceDocument,
  AiTask,
  AiUsageRecord,
  ResearchSession,
} from '@/lib/ai/types';

/**
 * Supabase adapter for AI research records.
 *
 * All access uses the service role on the server. The browser receives no
 * table policy for these records: ownership is enforced by filtering on the
 * authenticated profile id in every query, and no cross-user prompt or research
 * body can be read from the client.
 */

const url = () => supabaseUrl();
const serviceKey = () => supabaseServiceKey();

const client = () => {
  if (!url() || !serviceKey()) {
    throw new PublishingError(
      'CONFIGURATION',
      'Research storage is not available right now. Please try again later.',
    );
  }
  return createClient(url(), serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

type SessionRow = {
  id: string;
  owner_id: string;
  title: string;
  question: string;
  topic: string | null;
  asset: string | null;
  depth: string;
  status: string;
  result: ResearchSession['result'] | null;
  saved: boolean;
  publication_id: string | null;
  created_at: string;
  updated_at: string;
};

const rowToSession = (row: SessionRow): ResearchSession => ({
  id: row.id,
  ownerId: row.owner_id,
  title: row.title,
  question: row.question,
  ...(row.topic ? { topic: row.topic } : {}),
  ...(row.asset ? { asset: row.asset } : {}),
  depth: (row.depth as ResearchSession['depth']) ?? 'standard',
  status: row.status === 'failed' ? 'failed' : 'complete',
  result:
    row.result ??
    ({
      overview: '',
      findings: [],
      limitations: ['The stored result could not be read. Re-run the research.'],
      sources: [],
      mode: 'heuristic',
      provider: 'none',
      model: '',
      generatedAt: row.created_at,
      caveat: 'Stored record unavailable.',
    } as ResearchSession['result']),
  saved: row.saved,
  ...(row.publication_id ? { publicationId: row.publication_id } : {}),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const fail = (message: string, error: { message?: string } | null): never => {
  console.error('Supabase AI store error', message, error?.message);
  throw new PublishingError('UPSTREAM', `AI research storage failed: ${message}`);
};

const SESSION_SELECT =
  'id, owner_id, title, question, topic, asset, depth, status, result, saved, publication_id, created_at, updated_at';

export const supabaseCreateResearchSession = async (
  session: ResearchSession,
): Promise<ResearchSession> => {
  const db = client();
  const { data, error } = await db
    .from('ai_research_sessions')
    .insert({
      id: session.id,
      owner_id: session.ownerId,
      title: session.title,
      question: session.question,
      topic: session.topic ?? null,
      asset: session.asset ?? null,
      depth: session.depth,
      status: session.status,
      result: session.result,
      saved: session.saved,
      publication_id: session.publicationId ?? null,
      created_at: session.createdAt,
      updated_at: session.updatedAt,
    })
    .select(SESSION_SELECT)
    .single<SessionRow>();
  if (error || !data) fail('could not save the research session', error);

  if (session.result.sources.length > 0) {
    const { error: sourceError } = await db.from('ai_research_sources').insert(
      session.result.sources.map((source, position) => ({
        session_id: session.id,
        url: source.url,
        publisher: source.publisher,
        title: source.title,
        published_at: source.publishedAt ?? null,
        fetched_at: source.fetchedAt,
        excerpt: source.excerpt.slice(0, 12_000),
        word_count: source.wordCount,
        state: source.state,
        error: source.error ?? null,
        position,
      })),
    );
    if (sourceError) fail('could not save the research source trail', sourceError);
  }

  return rowToSession(data as SessionRow);
};

export const supabaseListResearchSessions = async (
  userId: string,
  options: { savedOnly?: boolean } = {},
): Promise<ResearchSession[]> => {
  const db = client();
  let query = db
    .from('ai_research_sessions')
    .select(SESSION_SELECT)
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false })
    .limit(200);
  if (options.savedOnly) query = query.eq('saved', true);
  const { data, error } = await query.returns<SessionRow[]>();
  if (error) fail('could not list research sessions', error);
  return (data ?? []).map(rowToSession);
};

export const supabaseGetResearchSession = async (
  userId: string,
  sessionId: string,
): Promise<ResearchSession> => {
  const db = client();
  const { data, error } = await db
    .from('ai_research_sessions')
    .select(SESSION_SELECT)
    .eq('id', sessionId)
    .eq('owner_id', userId)
    .maybeSingle<SessionRow>();
  if (error) fail('could not read the research session', error);
  if (!data) throw new PublishingError('NOT_FOUND', 'That research session was not found.');
  return rowToSession(data as SessionRow);
};

export const supabaseUpdateResearchSession = async (
  userId: string,
  sessionId: string,
  patch: Partial<Pick<ResearchSession, 'title' | 'saved' | 'publicationId'>>,
): Promise<ResearchSession> => {
  const db = client();
  const { data, error } = await db
    .from('ai_research_sessions')
    .update({
      ...(patch.title ? { title: patch.title } : {}),
      ...(patch.saved === undefined ? {} : { saved: patch.saved }),
      ...(patch.publicationId ? { publication_id: patch.publicationId } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .eq('owner_id', userId)
    .select(SESSION_SELECT)
    .maybeSingle<SessionRow>();
  if (error) fail('could not update the research session', error);
  if (!data) throw new PublishingError('NOT_FOUND', 'That research session was not found.');
  return rowToSession(data as SessionRow);
};

export const supabaseDeleteResearchSession = async (userId: string, sessionId: string) => {
  const db = client();
  const { data, error } = await db
    .from('ai_research_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('owner_id', userId)
    .select('id');
  if (error) fail('could not delete the research session', error);
  if (!data || data.length === 0) {
    throw new PublishingError('NOT_FOUND', 'That research session was not found.');
  }
  return { deleted: true };
};

export const supabaseCreateResearchPublicationLink = async (link: {
  researchSessionId: string;
  publicationId: string;
  createdBy: string;
  createdAt: string;
}) => {
  const db = client();
  const { error } = await db.from('ai_research_publications').upsert(
    {
      research_session_id: link.researchSessionId,
      publication_id: link.publicationId,
      created_by: link.createdBy,
      created_at: link.createdAt,
    },
    { onConflict: 'research_session_id,publication_id' },
  );
  if (error) fail('could not link the research session to the draft', error);
  await db
    .from('ai_research_sessions')
    .update({ publication_id: link.publicationId, updated_at: link.createdAt })
    .eq('id', link.researchSessionId)
    .eq('owner_id', link.createdBy);
  return link;
};

export const supabaseListResearchLinks = async (sessionId: string) => {
  const db = client();
  const { data, error } = await db
    .from('ai_research_publications')
    .select('research_session_id, publication_id, created_by, created_at')
    .eq('research_session_id', sessionId)
    .returns<
      {
        research_session_id: string;
        publication_id: string;
        created_by: string;
        created_at: string;
      }[]
    >();
  if (error) fail('could not read research links', error);
  return (data ?? []).map((row) => ({
    researchSessionId: row.research_session_id,
    publicationId: row.publication_id,
    createdBy: row.created_by,
    createdAt: row.created_at,
  }));
};

type AnalysisRow = {
  id: string;
  owner_id: string;
  kind: AiTask;
  publication_id: string | null;
  event_id: string | null;
  input_hash: string;
  result: unknown;
  mode: string;
  provider: string;
  model: string;
  created_at: string;
};

const rowToAnalysis = (row: AnalysisRow): AiAnalysisRecord => ({
  id: row.id,
  ownerId: row.owner_id,
  kind: row.kind,
  ...(row.publication_id ? { publicationId: row.publication_id } : {}),
  ...(row.event_id ? { eventId: row.event_id } : {}),
  inputHash: row.input_hash,
  result: row.result,
  mode: (row.mode as AiAnalysisRecord['mode']) ?? 'heuristic',
  provider: row.provider,
  model: row.model,
  createdAt: row.created_at,
});

export const supabaseSaveAnalysis = async (
  record: AiAnalysisRecord,
): Promise<AiAnalysisRecord> => {
  const db = client();
  const { data, error } = await db
    .from('ai_analyses')
    .insert({
      id: record.id,
      owner_id: record.ownerId,
      kind: record.kind,
      publication_id: record.publicationId ?? null,
      event_id: record.eventId ?? null,
      input_hash: record.inputHash,
      result: record.result,
      mode: record.mode,
      provider: record.provider,
      model: record.model,
      created_at: record.createdAt,
    })
    .select(
      'id, owner_id, kind, publication_id, event_id, input_hash, result, mode, provider, model, created_at',
    )
    .single<AnalysisRow>();
  if (error || !data) fail('could not save the analysis', error);
  return rowToAnalysis(data as AnalysisRow);
};

export const supabaseFindCachedAnalysis = async (
  userId: string,
  kind: AiTask,
  inputHash: string,
  since: string,
): Promise<AiAnalysisRecord | null> => {
  const db = client();
  const { data, error } = await db
    .from('ai_analyses')
    .select(
      'id, owner_id, kind, publication_id, event_id, input_hash, result, mode, provider, model, created_at',
    )
    .eq('owner_id', userId)
    .eq('kind', kind)
    .eq('input_hash', inputHash)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<AnalysisRow>();
  if (error) fail('could not read the analysis cache', error);
  return data ? rowToAnalysis(data) : null;
};

export const supabaseListAnalyses = async (
  userId: string,
  kind: AiTask,
  limit = 20,
): Promise<AiAnalysisRecord[]> => {
  const db = client();
  const { data, error } = await db
    .from('ai_analyses')
    .select(
      'id, owner_id, kind, publication_id, event_id, input_hash, result, mode, provider, model, created_at',
    )
    .eq('owner_id', userId)
    .eq('kind', kind)
    .order('created_at', { ascending: false })
    .limit(limit)
    .returns<AnalysisRow[]>();
  if (error) fail('could not list analyses', error);
  return (data ?? []).map(rowToAnalysis);
};

type UsageRow = {
  id: string;
  user_id: string;
  task: AiTask;
  provider: string;
  model: string;
  status: AiUsageRecord['status'];
  input_tokens: number | null;
  output_tokens: number | null;
  total_tokens: number | null;
  estimated_cost_usd: number | null;
  error_code: string | null;
  request_hash: string;
  created_at: string;
};

export const supabaseRecordUsage = async (record: AiUsageRecord): Promise<AiUsageRecord> => {
  const db = client();
  const { data, error } = await db
    .from('ai_usage')
    .insert({
      id: record.id,
      user_id: record.userId,
      task: record.task,
      provider: record.provider,
      model: record.model,
      status: record.status,
      input_tokens: record.inputTokens ?? null,
      output_tokens: record.outputTokens ?? null,
      total_tokens: record.totalTokens ?? null,
      estimated_cost_usd: record.estimatedCostUsd ?? null,
      error_code: record.errorCode ?? null,
      request_hash: record.requestHash,
      created_at: record.createdAt,
    })
    .select('id, user_id, task, provider, model, status, created_at')
    .single<UsageRow>();
  if (error || !data) fail('could not record AI usage', error);
  return record;
};

export const supabaseListUsage = async (userId?: string): Promise<AiUsageRecord[]> => {
  const db = client();
  let query = db
    .from('ai_usage')
    .select(
      'id, user_id, task, provider, model, status, input_tokens, output_tokens, total_tokens, estimated_cost_usd, error_code, request_hash, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(userId ? 1_000 : 5_000);
  if (userId) query = query.eq('user_id', userId);
  const { data, error } = await query.returns<UsageRow[]>();
  if (error) fail('could not read AI usage', error);
  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    task: row.task,
    provider: row.provider,
    model: row.model,
    status: row.status,
    ...(row.input_tokens === null ? {} : { inputTokens: row.input_tokens }),
    ...(row.output_tokens === null ? {} : { outputTokens: row.output_tokens }),
    ...(row.total_tokens === null ? {} : { totalTokens: row.total_tokens }),
    ...(row.estimated_cost_usd === null ? {} : { estimatedCostUsd: Number(row.estimated_cost_usd) }),
    ...(row.error_code ? { errorCode: row.error_code } : {}),
    requestHash: row.request_hash,
    createdAt: row.created_at,
  }));
};

export const supabaseSourcesForSession = async (
  sessionId: string,
): Promise<AiSourceDocument[]> => {
  const db = client();
  const { data, error } = await db
    .from('ai_research_sources')
    .select('id, url, publisher, title, published_at, fetched_at, excerpt, word_count, state, error')
    .eq('session_id', sessionId)
    .order('position', { ascending: true })
    .returns<
      {
        id: string;
        url: string;
        publisher: string;
        title: string;
        published_at: string | null;
        fetched_at: string;
        excerpt: string;
        word_count: number;
        state: string;
        error: string | null;
      }[]
    >();
  if (error) fail('could not read research sources', error);
  return (data ?? []).map((row) => ({
    id: row.id,
    url: row.url,
    publisher: row.publisher,
    title: row.title,
    ...(row.published_at ? { publishedAt: row.published_at } : {}),
    fetchedAt: row.fetched_at,
    excerpt: row.excerpt,
    wordCount: row.word_count,
    state: (row.state as AiSourceDocument['state']) ?? 'provided',
    ...(row.error ? { error: row.error } : {}),
  }));
};
