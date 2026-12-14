import { notFound, redirect } from 'next/navigation';
import { ResearchWorkspace } from '@/components/research/research-workspace';
import {
  aiOverviewStatus,
  currentAiUsage,
  getResearch,
} from '@/lib/ai/repository';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Research',
  description: 'Source-grounded AI research for MOSPHER editors.',
  path: '/research',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function ResearchPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/research');
  const { session: sessionId } = await searchParams;

  let session = null;
  if (sessionId) {
    try {
      session = await getResearch(sessionId);
    } catch {
      notFound();
    }
  }

  const [usage] = await Promise.all([currentAiUsage()]);

  return (
    <ResearchWorkspace
      initialSession={session}
      status={aiOverviewStatus()}
      usage={usage}
    />
  );
}
