import { cookies } from 'next/headers';
import {
  LOCAL_SESSION_COOKIE,
  SESSION_DAYS,
  isSupabaseConfigured,
} from '@/lib/publishing/config';
import { clearedSessionCookieOptions, sessionCookieOptions } from '@/lib/publishing/cookies';
import { PublishingError } from '@/lib/publishing/errors';
import {
  localProfileByToken,
  localSignIn,
  localSignOut,
  localSignUp,
  localUnlinkWallet,
  localUpdateProfile,
  localUpdateWallet,
} from '@/lib/publishing/local-store';
import {
  supabaseCurrentProfile,
  supabaseSignIn,
  supabaseSignOut,
  supabaseSignUp,
  supabaseUnlinkWallet,
  supabaseUpdateProfile,
  supabaseUpdateWallet,
} from '@/lib/publishing/supabase';
import type { AuthResult, PublishingProfile } from '@/lib/publishing/types';

const setLocalSessionCookie = async (token: string) => {
  const store = await cookies();
  store.set(LOCAL_SESSION_COOKIE, token, {
    ...sessionCookieOptions(),
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
};

const clearLocalSessionCookie = async () => {
  const store = await cookies();
  store.set(LOCAL_SESSION_COOKIE, '', clearedSessionCookieOptions());
};

const assertEmail = (email: string) => {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
    throw new PublishingError('VALIDATION', 'Enter a valid email address.', 422, {
      email: 'Enter a valid email address.',
    });
  }
};

const assertPassword = (password: string) => {
  if (password.length < 8) {
    throw new PublishingError('VALIDATION', 'Use at least 8 characters.', 422, {
      password: 'Use at least 8 characters.',
    });
  }
};

export const signUp = async (
  name: string,
  email: string,
  password: string,
): Promise<AuthResult> => {
  if (name.trim().length < 2) {
    throw new PublishingError('VALIDATION', 'Enter the name you publish under.', 422, {
      name: 'Enter the name you publish under.',
    });
  }
  assertEmail(email);
  assertPassword(password);

  if (isSupabaseConfigured()) {
    return supabaseSignUp(name, email, password);
  }

  const { profile, token } = await localSignUp(name, email, password);
  await setLocalSessionCookie(token);
  return { profile };
};

export const signIn = async (email: string, password: string): Promise<AuthResult> => {
  assertEmail(email);
  if (!password) {
    throw new PublishingError('VALIDATION', 'Enter your password.', 422, {
      password: 'Enter your password.',
    });
  }

  if (isSupabaseConfigured()) {
    return supabaseSignIn(email, password);
  }

  const { profile, token } = await localSignIn(email, password);
  await setLocalSessionCookie(token);
  return { profile };
};

export const signOut = async () => {
  if (isSupabaseConfigured()) {
    await supabaseSignOut();
    return;
  }
  const store = await cookies();
  const token = store.get(LOCAL_SESSION_COOKIE)?.value;
  if (token) await localSignOut(token);
  await clearLocalSessionCookie();
};

export const getCurrentProfile = async (): Promise<PublishingProfile | null> => {
  if (isSupabaseConfigured()) return supabaseCurrentProfile();
  const store = await cookies();
  const token = store.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;
  return localProfileByToken(token);
};

export const requireProfile = async (): Promise<PublishingProfile> => {
  const profile = await getCurrentProfile();
  if (!profile) {
    throw new PublishingError('UNAUTHENTICATED', 'Sign in to use the Creator Studio.');
  }
  return profile;
};

export const requireEditor = async (): Promise<PublishingProfile> => {
  const profile = await requireProfile();
  if (profile.role !== 'editor') {
    throw new PublishingError(
      'FORBIDDEN',
      'Only an editor can access the review queue or make editorial decisions.',
    );
  }
  return profile;
};

/**
 * Monetisation administration is a narrower privilege than editorial review.
 * When MOSPHER_ADMIN_EMAILS is set, only those editor accounts may configure
 * prices or decide campaign approvals. With it unset, editors administer the
 * catalogue (the local development default).
 */
export const requireAdministrator = async (
  purpose = 'monetisation',
): Promise<PublishingProfile> => {
  const profile = await requireEditor();
  const allowlist = (process.env.MOSPHER_ADMIN_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowlist.length === 0) return profile;
  if (!profile.email || !allowlist.includes(profile.email.toLowerCase())) {
    throw new PublishingError(
      'FORBIDDEN',
      `This account is not an authorised ${purpose} administrator.`,
    );
  }
  return profile;
};

export const canAdministerMonetisation = (profile: PublishingProfile) => {
  if (profile.role !== 'editor') return false;
  const allowlist = (process.env.MOSPHER_ADMIN_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowlist.length === 0) return true;
  return Boolean(profile.email && allowlist.includes(profile.email.toLowerCase()));
};

export const updateProfile = async (
  userId: string,
  input: {
    displayName: string;
    username: string;
    bio: string;
    expertise?: string;
    location?: string;
    websiteUrl?: string;
    twitterUrl?: string;
    telegramUrl?: string;
    otherUrl?: string;
    avatarUrl?: string;
  },
) => {
  if (isSupabaseConfigured()) return supabaseUpdateProfile(userId, input);
  return localUpdateProfile(userId, input);
};

/** Wallet fields are only written after a signed challenge has been verified. */
export const linkWallet = async (
  userId: string,
  walletAddress: string,
  verifiedAt: string,
) => {
  if (isSupabaseConfigured()) return supabaseUpdateWallet(userId, walletAddress, verifiedAt);
  return localUpdateWallet(userId, walletAddress, verifiedAt);
};

export const unlinkWallet = async (userId: string) => {
  if (isSupabaseConfigured()) return supabaseUnlinkWallet(userId);
  return localUnlinkWallet(userId);
};
