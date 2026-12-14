import { SiteFooter } from '@/components/site/site-footer';
import { SiteHeader } from '@/components/site/site-header';
import { getMarketSnapshot } from '@/lib/markets';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const snapshot = await getMarketSnapshot();
  // Computed on the server so the masthead date cannot drift or mismatch on
  // hydration; the client receives it as a plain string prop.
  const editionDate = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        assets={snapshot.assets}
        mode={snapshot.mode}
        updatedAt={snapshot.updatedAt}
        editionDate={editionDate}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
