import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/studio/profile-form';
import { WalletPanel } from '@/components/solana/wallet-panel';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { publishingBackend } from '@/lib/publishing/config';
import { solanaCluster } from '@/lib/solana/config';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Creator profile',
  path: '/studio/profile',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function StudioProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/profile');

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
        <Link href="/studio" className="hover:text-paper">
          Studio
        </Link>
        <span>/</span>
        <span className="text-signal">Profile</span>
      </div>
      <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
        Your byline.
      </h1>
      <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-muted">
        These details appear on every story you publish. A username change updates future bylines
        only; published records keep the name they carried at publication.
      </p>
      <ProfileForm profile={profile} backend={publishingBackend()} />
      <WalletPanel profile={profile} cluster={solanaCluster()} />
    </div>
  );
}
