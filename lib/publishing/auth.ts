import { cookies } from 'next/headers';
import {
  LOCAL_SESSION_COOKIE,
  SESSION_DAYS,
  isSupabaseConfigured,
} from '@/lib/publishing/config';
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
    httpOnly: true,
    sameSite: 'lax',
    // The local store is a development fallback served over plain HTTP.
    // Supabase sessions are managed by Supabase Auth in production.
    secure: false,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
};

const clearLocalSessionCookie = async () => {
  const store = await cookies();
  store.set(LOCAL_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
    maxAge: 0,
  });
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

export const updateProfile = async (
  userId: string,
  input: { displayName: string; username: string; bio: string },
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
