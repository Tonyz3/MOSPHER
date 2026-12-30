import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import {
  CreatorTokenStudio,
  type AssociatedToken,
} from '@/components/solana/creator-token-studio';
import { Button } from '@/components/ui/button';
import { canAdministerMonetisation, getCurrentProfile } from '@/lib/publishing/auth';
import { listMyArticles } from '@/lib/publishing/articles';
import { publicSolanaConfig } from '@/lib/solana/config';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Creator tokens and launches',
  path: '/studio/tokens',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

/**
 * Creator token surface.
 *
 * Every figure on this page is read from the DBC program or from the creator's
 * own publication records. There is no MOSPHER earnings ledger behind it and no
 * invented balance. Token creation and fee claims are optional and always
 * signed by the creator's own wallet.
 */
export default async function StudioTokensPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/tokens');

  const articles = await listMyArticles();
  const associations: AssociatedToken[] = articles.flatMap((article) =>
    article.tokens.map((token) => ({
      ...token,
      articleTitle: article.title,
      articleSlug: article.slug,
    })),
  );
  const publications = articles.map((article) => ({
    id: article.id,
    title: article.title,
    description: article.dek,
    slug: article.slug,
    coverImageUrl: article.featuredImageUrl ?? null,
  }));
  const config = publicSolanaConfig();

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
          <Link href="/studio" className="hover:text-paper">
            Studio
          </Link>
          <span>/</span>
          <span className="text-signal">Tokens &amp; launches</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button href="/studio/payouts" variant="outline">
            Payout wallet
          </Button>
          <Button href="/studio/publications" variant="ghost">
            Publications <ArrowUpRight size={11} />
          </Button>
        </div>
      </div>

      <CreatorTokenStudio
        cluster={config.cluster}
        associations={associations}
        publications={publications}
        isAdministrator={canAdministerMonetisation(profile)}
        profileWallet={profile.walletAddress ?? null}
      />
    </div>
  );
}
