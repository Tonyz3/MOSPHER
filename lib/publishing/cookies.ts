/**
 * Cookie attributes shared by the local session and the wallet challenge.
 *
 * Production is served over HTTPS, so the cookies are `Secure` there. The
 * local development store and the local end-to-end suite run on plain HTTP,
 * where a `Secure` cookie would never be sent; the flag is therefore tied to
 * the runtime rather than hard-coded off.
 */
export const isSecureRuntime = () => process.env.NODE_ENV === 'production';

export const sessionCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: isSecureRuntime(),
  path: '/',
});

export const clearedSessionCookieOptions = () => ({
  ...sessionCookieOptions(),
  maxAge: 0,
});
