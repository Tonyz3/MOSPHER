import { detectAssets } from '@/lib/ai/analysis';
import type { ResearchSession } from '@/lib/ai/types';
import { PublishingError } from '@/lib/publishing/errors';
import type { ArticleInput, ArticleSource } from '@/lib/publishing/types';

/**
 * Build a private, unverified draft from saved research.
 *
 * This is a pure function so the research-to-publication contract can be
 * tested without authentication or storage. The draft always starts
 * unverified, carries its source links, and records the AI provenance in
 * author notes. It never publishes anything.
 */
export const buildResearchDraft = (
  session: ResearchSession,
  options: { findingIndexes?: number[]; title?: string; now?: string } = {},
): ArticleInput => {
  const findings = session.result.findings;
  const selected =
    options.findingIndexes && options.findingIndexes.length
      ? options.findingIndexes
          .filter((index) => Number.isInteger(index) && index >= 0 && index < findings.length)
          .slice(0, 12)
          .map((index) => findings[index])
      : findings.slice(0, 8);
  if (selected.length === 0) {
    throw new PublishingError(
      'VALIDATION',
      'Select at least one finding before creating a draft.',
    );
  }

  const body = [
    `AI-assisted research draft. Source-grounded findings from "${session.title}". Verify every statement before publication.`,
    ...selected.map((finding) => {
      const cited = session.result.sources
        .filter((source) => finding.sourceIds.includes(source.id))
        .map((source) => `${source.publisher}${source.url ? ` - ${source.url}` : ''}`)
        .join('; ');
      return `${finding.text}${cited ? `\nSource: ${cited}` : ''}${
        finding.note ? `\nNote: ${finding.note}` : ''
      }`;
    }),
  ].join('\n\n');

  const sources: ArticleSource[] = session.result.sources
    .filter((source) => source.state !== 'unavailable')
    .slice(0, 8)
    .map((source) => ({
      publisher: source.publisher,
      title: source.title,
      ...(source.url ? { url: source.url } : {}),
    }));
  const assets = [
    ...new Set([
      ...detectAssets(selected.map((finding) => finding.text).join(' ')),
      ...(session.result.marketContext?.assets.map((asset) => asset.symbol) ?? []),
    ]),
  ];
  const now = options.now ?? new Date().toISOString();

  return {
    title: (options.title ?? session.title).slice(0, 160),
    dek: session.question.slice(0, 240),
    body,
    category: assets.length ? 'Markets' : 'Analysis',
    publicationType: 'research',
    verification: 'unverified',
    sources,
    assets,
    developing: false,
    featured: false,
    sponsored: false,
    authorNotes: `AI-assisted research draft created from research session ${session.id} on ${now}. Mode: ${session.result.mode}; provider: ${session.result.provider || 'none'}; model: ${session.result.model || 'none'}. Check each cited source, verify the claims and use the normal submission workflow. Nothing was published automatically.`,
  };
};
