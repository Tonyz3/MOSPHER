export const site = {
  name: 'MOSPHER',
  domain: 'mospher.news',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://mospher.news',
  tagline: 'Intelligence moves markets.',
  description:
    'MOSPHER is an independent crypto news and market-intelligence platform. Reporting, live market context, event records and on-chain discovery in one publication.',
  email: 'desk@mospher.news',
  edition: 'Global edition',
  nav: [
    { label: 'Discover', href: '/discover' },
    { label: 'Latest', href: '/news' },
    { label: 'Markets', href: '/markets' },
    { label: 'Bitcoin', href: '/topic/bitcoin' },
    { label: 'Ethereum', href: '/topic/ethereum' },
    { label: 'Solana', href: '/topic/solana' },
    { label: 'DeFi', href: '/topic/defi' },
    { label: 'Technology', href: '/topic/technology' },
    { label: 'Regulation', href: '/topic/regulation' },
    { label: 'Analysis', href: '/topic/analysis' },
    { label: 'Events', href: '/events' },
  ],
  footer: {
    read: [
      { label: 'Discover', href: '/discover' },
      { label: 'Latest', href: '/news' },
      { label: 'Search the record', href: '/search' },
      { label: 'Market snapshot', href: '/markets' },
      { label: 'Event tracker', href: '/events' },
      { label: 'Token discovery', href: '/markets#tokens' },
      { label: 'Corrections log', href: '/standards#corrections' },
      { label: 'RSS feed', href: '/rss.xml' },
    ],
    desks: [
      { label: 'Bitcoin', href: '/topic/bitcoin' },
      { label: 'Ethereum', href: '/topic/ethereum' },
      { label: 'Solana', href: '/topic/solana' },
      { label: 'DeFi', href: '/topic/defi' },
      { label: 'Technology', href: '/topic/technology' },
      { label: 'Regulation', href: '/topic/regulation' },
      { label: 'Analysis', href: '/topic/analysis' },
    ],
    company: [
      { label: 'About MOSPHER', href: '/about' },
      { label: 'Editorial standards', href: '/standards' },
      { label: 'Creator programme', href: '/creators' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Contact the desk', href: '/contact' },
    ],
    account: [
      { label: 'Sign in', href: '/login' },
      { label: 'Create an account', href: '/signup' },
      { label: 'Creator Studio', href: '/studio' },
      { label: 'Newsroom plan', href: '/pricing#newsroom' },
    ],
    legal: [
      { label: 'Terms of use', href: '/legal/terms' },
      { label: 'Privacy notice', href: '/legal/privacy' },
    ],
  },
} as const;

export type NavItem = (typeof site.nav)[number];
