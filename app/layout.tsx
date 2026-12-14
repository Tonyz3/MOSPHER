import type { Metadata, Viewport } from 'next';
import './globals.css';
import { WalletRoot } from '@/components/solana/wallet-root';
import { site } from '@/lib/content/site';
import { solanaCluster } from '@/lib/solana/config';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s — ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  generator: 'Next.js',
  keywords: [
    'crypto news',
    'Solana',
    'market intelligence',
    'on-chain data',
    'crypto publishing',
    'MOSPHER',
  ],
  authors: [{ name: 'MOSPHER Desk', url: site.url }],
  creator: 'MOSPHER',
  publisher: 'MOSPHER',
  alternates: {
    canonical: '/',
    types: { 'application/rss+xml': '/rss.xml' },
  },
  openGraph: {
    type: 'website',
    locale: 'en_GB',
    url: site.url,
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f7f4ed',
  colorScheme: 'light',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB">
      <body>
        <noscript>
          <style>{'.reveal{opacity:1;transform:none}'}</style>
        </noscript>
        <WalletRoot cluster={solanaCluster()}>{children}</WalletRoot>
      </body>
    </html>
  );
}
