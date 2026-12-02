import { SiteFooter } from '@/components/site/site-footer';
import { SiteHeader } from '@/components/site/site-header';
import { getMarketSnapshot } from '@/lib/markets';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const snapshot = await getMarketSnapshot();

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader assets={snapshot.assets} mode={snapshot.mode} updatedAt={snapshot.updatedAt} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
