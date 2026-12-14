import { ResearchLibrary } from '@/components/research/research-library';
import { listResearch } from '@/lib/ai/repository';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Research library',
  description: 'Private saved research for MOSPHER editors.',
  path: '/research/library',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function ResearchLibraryPage() {
  const sessions = await listResearch({ savedOnly: true });
  return (
    <ResearchLibrary
      sessions={sessions.map((session) => ({
        id: session.id,
        title: session.title,
        question: session.question,
        topic: session.topic,
        asset: session.asset,
        depth: session.depth,
        saved: session.saved,
        publicationId: session.publicationId,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        mode: session.result.mode,
        findings: session.result.findings.length,
        sources: session.result.sources.length,
      }))}
    />
  );
}
