/**
 * Security header policy, kept in a plain module so it can be unit-tested and
 * reused by the Next.js configuration.
 */

export type HeaderRule = { key: string; value: string };

const connectSources = [
  "'self'",
  'https://*.supabase.co',
  'wss://*.supabase.co',
  'https://api.coingecko.com',
  'https://pro-api.coingecko.com',
  'https://api.devnet.solana.com',
  'https://api.testnet.solana.com',
  'https://api.mainnet-beta.solana.com',
  'https://*.solana.com',
  'wss://*.solana.com',
  'https://*.helius-rpc.com',
  'wss://*.helius-rpc.com',
  'https://*.quiknode.pro',
  'wss://*.quiknode.pro',
];

/**
 * Next.js injects inline bootstrap scripts, so script-src needs
 * 'unsafe-inline'. That still blocks external script hosts and framing.
 * 'unsafe-eval' is only added for the development compiler.
 *
 * connect-src lists the hosts the browser talks to directly: Supabase Auth and
 * Realtime, CoinGecko, and the public Solana RPC endpoints. A custom
 * SOLANA_RPC_URL on another domain must be added here by the operator.
 */
export const securityHeaders = (isProduction: boolean): HeaderRule[] => {
  const contentSecurityPolicy = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connectSources.join(' ')}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
    ...(isProduction ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
    // HSTS is only meaningful over HTTPS and must never be cached by a local
    // HTTP development browser.
    ...(isProduction
      ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
      : []),
  ];
};
