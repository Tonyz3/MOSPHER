import { redirect } from 'next/navigation';
import { StudioShell } from '@/components/studio/studio-shell';
import { StudioWalletBoundary } from '@/components/solana/studio-wallet-boundary';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { publishingBackend } from '@/lib/publishing/config';
import { solanaCluster } from '@/lib/solana/config';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Creator Studio',
  description: 'Draft, verify and publish with MOSPHER Creator Studio.',
  path: '/studio',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio');

  return (
    <StudioWalletBoundary cluster={solanaCluster()}>
      <StudioShell profile={profile} backend={publishingBackend()}>
        {children}
      </StudioShell>
    </StudioWalletBoundary>
  );
}
