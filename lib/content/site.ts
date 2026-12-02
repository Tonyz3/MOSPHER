export const site = {
  name: 'MOSPHER',
  domain: 'mospher.news',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://mospher.news',
  tagline: 'Where news meets markets.',
  description:
    'MOSPHER is a Solana-native crypto publication and market-intelligence platform. Independent reporting, live market context and on-chain verification in one record.',
  email: 'desk@mospher.news',
  edition: 'Early build',
  nav: [
    { label: 'The Wire', href: '/news' },
    { label: 'Markets', href: '/markets' },
    { label: 'Events', href: '/events' },
    { label: 'Creators', href: '/creators' },
    { label: 'Pricing', href: '/pricing' },
  ],
  footer: {
    read: [
      { label: 'The Wire', href: '/news' },
      { label: 'Market snapshot', href: '/markets' },
      { label: 'Event tracker', href: '/events' },
      { label: 'Corrections log', href: '/standards#corrections' },
      { label: 'RSS feed', href: '/rss.xml' },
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
