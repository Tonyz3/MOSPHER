import { wrapUntrusted } from '@/lib/ai/safety';
import type {
  AiSourceDocument,
  MarketContext,
  ResearchDepth,
} from '@/lib/ai/types';

/**
 * Prompt construction.
 *
 * Prompts contain data, never credentials. Every external document is wrapped
 * as untrusted. The model is told to return a JSON object that the server
 * validates against the supplied source ids before anything reaches the editor.
 */

export const sourceBlock = (sources: AiSourceDocument[]) =>
  sources
    .map((source) =>
      [
        `<source_meta id="${source.id}" publisher="${source.publisher}" url="${source.url}"${
          source.publishedAt ? ` published_at="${source.publishedAt}"` : ''
        } state="${source.state}">`,
        wrapUntrusted(source.id, source.excerpt || source.title),
        '</source_meta>',
      ].join('\n'),
    )
    .join('\n\n');

export const marketBlock = (market?: MarketContext) => {
  if (!market) return 'No market context is attached to this request.';
  return [
    `Market source: ${market.source}; mode: ${market.mode}; updated: ${market.updatedAt ?? 'unknown'}.`,
    JSON.stringify(market.assets),
    'Market observations are context only. Never use price or volume as evidence for a news claim or as proof that an event caused a move.',
  ].join('\n');
};

export const researchPrompt = (input: {
  question: string;
  topic?: string;
  asset?: string;
  depth: ResearchDepth;
  sources: AiSourceDocument[];
  market?: MarketContext;
}) =>
  [
    `Research question: ${input.question}`,
    input.topic ? `Topic: ${input.topic}` : '',
    input.asset ? `Asset in focus: ${input.asset}` : '',
    `Requested depth: ${input.depth}.`,
    '',
    'Use only the supplied sources. Do not search the open web and do not add facts from memory.',
    'Return JSON with this exact shape:',
    '{"overview":"string","findings":[{"text":"string","kind":"confirmed|source_claim|conflict|unverified|missing|interpretation","sourceIds":["id"],"quote":"verbatim quote from the cited source","note":"string"}],"limitations":["string"]}',
    'Rules:',
    '- A confirmed finding must quote a sentence that appears verbatim in at least one supplied source and cite that source id.',
    '- A source_claim is something one source reports. It is not a MOSPHER finding.',
    '- A conflict is only for material differences you can point to in two supplied sources.',
    '- An interpretation is your own reading and must be labelled as such.',
    '- If the sources do not support the question, say so in overview and add a missing finding.',
    '- Never invent a source id. Never claim that repeated syndication is independent corroboration.',
    '',
    sourceBlock(input.sources),
    '',
    marketBlock(input.market),
  ]
    .filter(Boolean)
    .join('\n');

export const comparePrompt = (sources: AiSourceDocument[]) =>
  [
    'Compare the supplied sources about the same subject.',
    'Return JSON with this exact shape:',
    '{"claims":[{"claim":"string","supportingSourceIds":["id"],"disputingSourceIds":["id"],"notes":"string"}],"sharedContext":["string"],"differences":["string"],"missingContext":["string"]}',
    'Rules:',
    '- Every claim must be grounded in the supplied text.',
    '- Put a source id in supportingSourceIds only when that source states the claim.',
    '- Put a source id in disputingSourceIds only when the source explicitly contradicts it.',
    '- Do not assume that two websites are independent. Note possible syndication or common origin.',
    '- Do not decide truth. Do not assign a confidence score.',
    '',
    sourceBlock(sources),
  ].join('\n');

export const summaryPrompt = (input: { title: string; dek: string; body: string; assets: string[] }) =>
  [
    `Headline: ${input.title}`,
    `Standfirst: ${input.dek}`,
    `Known tracked assets: ${input.assets.join(', ') || 'none'}`,
    '',
    'Summarise the article below without adding outside facts. Preserve dates and entity names exactly.',
    'Return JSON with this exact shape:',
    '{"short":"string","detailed":"string","keyTakeaways":["string"],"importantDates":[{"label":"string","date":"string"}],"entities":["string"],"assets":["SYMBOL"],"developments":["string"],"marketRelevance":"string"}',
    'Rules:',
    '- Every date must appear in the article text.',
    '- Do not infer market causation from price movement.',
    '- marketRelevance describes relevance only, never evidence.',
    '',
    wrapUntrusted('article', input.body, 24_000),
  ].join('\n');

export const claimsPrompt = (input: {
  title: string;
  dek: string;
  body: string;
  sources: AiSourceDocument[];
}) =>
  [
    `Headline: ${input.title}`,
    `Standfirst: ${input.dek}`,
    '',
    'Extract the checkable claims from the draft and compare them with the supplied sources.',
    'Return JSON with this exact shape:',
    '{"claims":[{"text":"verbatim sentence from the draft","kind":"factual|opinion|prediction","assessment":"supported|partially_supported|contradicted|insufficient_evidence|opinion_or_prediction","supportingSourceIds":["id"],"contradictingSourceIds":["id"],"missingContext":"string","editorialQuestion":"string"}],"risk":{"indicators":[{"code":"string","label":"string","severity":"info|caution|high","explanation":"string"}],"summary":"string"}}',
    'Rules:',
    '- text must copy a sentence from the draft verbatim. Do not invent claims.',
    '- An assessment is advice for an editor, never a verification decision.',
    '- Use contradicted only when a supplied source explicitly conflicts.',
    '- Do not use price, volume or engagement as evidence of truth.',
    '',
    wrapUntrusted('draft', `${input.title}\n${input.dek}\n${input.body}`, 24_000),
    '',
    sourceBlock(input.sources),
  ].join('\n');

export const editorPrompt = (input: {
  title: string;
  dek: string;
  body: string;
  sources: AiSourceDocument[];
  assets: string[];
  events: { slug: string; title: string; state?: string }[];
}) =>
  [
    'Assist a human editor with the draft below. Never rewrite the saved article.',
    'Return JSON with this exact shape:',
    '{"headlineSuggestions":["string"],"summary":"string","notes":["string"],"unsupportedClaims":["verbatim draft sentence"],"missingCitations":["verbatim draft sentence"],"tags":["string"],"assets":["SYMBOL"],"eventSlug":"slug or empty","editorialQuestions":["string"]}',
    'Rules:',
    '- unsupportedClaims and missingCitations must copy a sentence from the draft verbatim.',
    '- Every asset must already appear in the draft or tracked asset list.',
    '- eventSlug must be one of the supplied event slugs or an empty string.',
    '- Keep any proposal as a proposal. Do not state that anything is verified.',
    '',
    `Tracked assets: ${input.assets.join(', ') || 'none'}`,
    `Existing events: ${input.events.map((event) => `${event.slug} (${event.title})`).join('; ') || 'none'}`,
    '',
    wrapUntrusted('draft', `${input.title}\n${input.dek}\n${input.body}`, 24_000),
    '',
    sourceBlock(input.sources),
  ].join('\n');

export const eventBriefingPrompt = (input: {
  eventTitle: string;
  description: string;
  timeline: { at: string; kind: string; title: string; note?: string }[];
  stories: { title: string; dek: string }[];
}) =>
  [
    `Event: ${input.eventTitle}`,
    `Description: ${input.description}`,
    '',
    'Produce a chronological editorial briefing from the record below. Do not add facts.',
    'Return JSON with this exact shape:',
    '{"headline":"string","developments":["string"],"conflicts":["string"],"entities":["string"],"suggestedSources":["string"]}',
    'Rules:',
    '- Each development must copy one timeline title verbatim, or one sentence from the linked reporting verbatim.',
    '- Do not change verification, dates or chronology. The application keeps the recorded timeline.',
    '- conflicts must point to a correction or an explicit contradiction in the record.',
    '',
    wrapUntrusted(
      'timeline',
      input.timeline
        .map((entry) => `${entry.at} [${entry.kind}] ${entry.title}${entry.note ? ` — ${entry.note}` : ''}`)
        .join('\n') || 'No timeline entries.',
      12_000,
    ),
    '',
    wrapUntrusted(
      'reporting',
      input.stories.map((story) => `${story.title}. ${story.dek}`).join('\n') || 'No linked reporting.',
      12_000,
    ),
  ].join('\n');
