import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { PublishingError } from '@/lib/publishing/errors';
import {
  hasSupabaseServiceRole,
  supabaseAnonKey,
  supabaseServiceKey,
  supabaseUrl,
} from '@/lib/supabase/env';
import { readMinutes, slugify } from '@/lib/publishing/validation';
import { tokenUpsertPayload } from '@/lib/publishing/token-payload';
import type {
  Article,
  ArticleInput,
  ArticleSource,
  ArticleToken,
  AuthResult,
  PublishingProfile,
} from '@/lib/publishing/types';
import type { StoryCategory, Verification } from '@/lib/types';

const url = () => supabaseUrl();
const anonKey = () => supabaseAnonKey();

const PUBLICATION_SELECT = `
  id, creator_id, title, slug, dek, body, category, status, verification,
  publication_type, tags, seo_title, seo_description, author_notes,
  featured_image_url, published_at, created_at, updated_at, event_slug,
  developing, featured, sponsored, read_minutes, retracted_at,
  retraction_reason, submitted_at, reviewed_at, reviewed_by, review_note,
  author:profiles!publications_creator_id_fkey (
    id, username, display_name, bio, avatar_url, role, created_at,
    expertise, location, website_url, twitter_url, telegram_url, other_url,
    verification, verified_at, featured
  ),
  sources ( id, publisher, title, url, position ),
  publication_assets ( assets ( symbol ) ),
  publication_tokens (
    relationship,
    tokens ( mint_address, name, symbol, coingecko_id, decimals, program, metadata_source, cluster, verified_at )
  ),
  corrections ( id, changed_at, summary, original_text, corrected_text ),
  publication_revisions ( id, created_at, created_by, note, title, dek, body, status, verification ),
  publication_reviews ( id, created_at, reviewer_id, decision, note )
`;

const PUBLICATION_SELECT_LEGACY = `
  id, creator_id, title, slug, dek, body, category, status, verification,
  published_at, created_at, updated_at, event_slug, developing, featured,
  sponsored, read_minutes, retracted_at, retraction_reason,
  author:profiles!publications_creator_id_fkey (
    id, username, display_name, bio, avatar_url, role, created_at
  ),
  sources ( id, publisher, title, url, position ),
  publication_assets ( assets ( symbol ) ),
  publication_tokens (
    relationship,
    tokens ( mint_address, name, symbol, decimals, program, metadata_source, cluster, verified_at )
  ),
  corrections ( id, changed_at, summary, original_text, corrected_text )
`;

const missingSchema = (error: { code?: string } | null) =>
  error?.code === '42703' || error?.code === '42P01' || error?.code === 'PGRST200';

const assertReadyToPublish = (article: Article) => {
  if (article.sources.length < 2) {
    throw new PublishingError(
      'VALIDATION',
      'Attach at least two sources before publishing.',
      422,
      { sources: 'Two sources are required before publication.' },
    );
  }
  if (article.assets.length < 1) {
    throw new PublishingError('VALIDATION', 'Link at least one tracked asset before publishing.', 422, {
      assets: 'One linked asset is required before publication.',
    });
  }
  if (article.verification === 'corrected' && article.corrections.length === 0) {
    throw new PublishingError('VALIDATION', 'A corrected story needs a correction record.');
  }
  if (article.verification === 'retracted' && !article.retraction) {
    throw new PublishingError('VALIDATION', 'A retracted story needs a public reason.');
  }
};

const PROFILE_SELECT =
  'id, username, display_name, bio, avatar_url, role, created_at, expertise, location, website_url, twitter_url, telegram_url, other_url, verification, verified_at, featured, updated_at';
const PROFILE_SELECT_LEGACY =
  'id, username, display_name, bio, avatar_url, role, created_at';

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  role: string;
  created_at: string;
  wallet_address?: string | null;
  wallet_verified_at?: string | null;
  expertise?: string | null;
  location?: string | null;
  website_url?: string | null;
  twitter_url?: string | null;
  telegram_url?: string | null;
  other_url?: string | null;
  verification?: string | null;
  verified_at?: string | null;
  featured?: boolean | null;
  updated_at?: string | null;
};

type SourceRow = {
  id: string;
  publisher: string;
  title: string;
  url: string | null;
  position: number;
};

type CorrectionRow = {
  id: string;
  changed_at: string;
  summary: string;
  original_text: string | null;
  corrected_text: string | null;
};

type TokenRow = {
  mint_address: string;
  name: string | null;
  symbol: string | null;
  coingecko_id?: string | null;
  decimals: number | null;
  program: string | null;
  metadata_source: string | null;
  cluster: string | null;
  verified_at: string | null;
};

type PublicationTokenRow = {
  relationship: string | null;
  tokens: TokenRow | null;
};

type RevisionRow = {
  id: string;
  created_at: string;
  created_by: string | null;
  note: string | null;
  title: string;
  dek: string | null;
  body: string;
  status: Article['status'];
  verification: Verification;
};

type ReviewRow = {
  id: string;
  created_at: string;
  reviewer_id: string | null;
  decision: string;
  note: string | null;
};

type PublicationRow = {
  id: string;
  creator_id: string;
  title: string;
  slug: string;
  dek: string | null;
  body: string;
  category: string;
  status: Article['status'];
  verification: Verification;
  publication_type?: string | null;
  tags?: string[] | null;
  seo_title?: string | null;
  seo_description?: string | null;
  author_notes?: string | null;
  featured_image_url?: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  event_slug: string | null;
  developing: boolean;
  featured: boolean;
  sponsored: boolean;
  read_minutes: number;
  retracted_at: string | null;
  retraction_reason: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  review_note?: string | null;
  author: ProfileRow | null;
  sources: SourceRow[] | null;
  publication_assets: { assets: { symbol: string } | null }[] | null;
  publication_tokens: PublicationTokenRow[] | null;
  corrections: CorrectionRow[] | null;
  publication_revisions?: RevisionRow[] | null;
  publication_reviews?: ReviewRow[] | null;
};

/** Anon client for public reads. RLS restricts it to published rows. */
export const supabasePublicClient = () =>
  createClient(url(), anonKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

/** Request-scoped client that carries the creator's auth cookies. */
export const supabaseServerClient = async () => {
  const cookieStore = await cookies();
  return createServerClient(url(), anonKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot always set cookies; the middleware refreshes them.
        }
      },
    },
  });
};

const profileFromRow = (row: ProfileRow, email?: string): PublishingProfile => ({  id: row.id,
  ...(email ? { email } : {}),
  username: row.username,
  displayName: row.display_name,
  bio: row.bio ?? '',
  ...(row.avatar_url ? { avatarUrl: row.avatar_url } : {}),
  ...(row.expertise ? { expertise: row.expertise } : {}),
  ...(row.location ? { location: row.location } : {}),
  ...(row.website_url ? { websiteUrl: row.website_url } : {}),
  ...(row.twitter_url ? { twitterUrl: row.twitter_url } : {}),
  ...(row.telegram_url ? { telegramUrl: row.telegram_url } : {}),
  ...(row.other_url ? { otherUrl: row.other_url } : {}),
  ...(row.wallet_address ? { walletAddress: row.wallet_address } : {}),
  ...(row.wallet_verified_at ? { walletVerifiedAt: row.wallet_verified_at } : {}),
  role: row.role === 'editor' ? 'editor' : 'creator',
  verification: row.verification === 'verified' ? 'verified' : 'unverified',
  ...(row.verified_at ? { verifiedAt: row.verified_at } : {}),
  featured: Boolean(row.featured),
  createdAt: row.created_at,
  ...(row.updated_at ? { updatedAt: row.updated_at } : {}),
});

/**
 * `wallet_address` is deliberately not selectable by browser roles. The owner
 * still needs it in the studio, so it is read through a security-definer RPC
 * that filters on `auth.uid()`. A missing function (before the privacy
 * migration is applied) simply leaves the wallet unset instead of failing the
 * whole profile read.
 */
const withOwnWallet = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  profile: PublishingProfile,
): Promise<PublishingProfile> => {
  const { data, error } = await client.rpc('own_wallet');
  if (error || !data) return profile;
  const row = (Array.isArray(data) ? data[0] : data) as
    | { wallet_address?: string | null; wallet_verified_at?: string | null }
    | null
    | undefined;
  if (!row?.wallet_address) return profile;
  return {
    ...profile,
    walletAddress: row.wallet_address,
    ...(row.wallet_verified_at ? { walletVerifiedAt: row.wallet_verified_at } : {}),
  };
};

const rowToArticle = (row: PublicationRow): Article => {
  const sources: ArticleSource[] = [...(row.sources ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((source) => ({
      publisher: source.publisher,
      title: source.title,
      ...(source.url ? { url: source.url } : {}),
    }));

  const assets = (row.publication_assets ?? [])
    .map((entry) => entry.assets?.symbol)
    .filter((symbol): symbol is string => Boolean(symbol));

  const tokens: ArticleToken[] = (row.publication_tokens ?? [])
    .map((entry) => entry.tokens)
    .filter((token): token is TokenRow => Boolean(token?.mint_address))
    .map((token) => ({
      mint: token.mint_address,
      ...(token.symbol ? { symbol: token.symbol } : {}),
      ...(token.name ? { name: token.name } : {}),
      ...(token.coingecko_id ? { coingeckoId: token.coingecko_id } : {}),
      decimals: token.decimals ?? 0,
      program: token.program === 'token-2022' ? 'token-2022' : 'spl-token',
      metadataSource: token.metadata_source === 'metaplex' ? 'metaplex' : 'mint-only',
      cluster:
        token.cluster === 'mainnet-beta'
          ? 'mainnet-beta'
          : token.cluster === 'testnet'
            ? 'testnet'
            : 'devnet',
      verifiedAt: token.verified_at ?? row.created_at,
    }));

  const corrections = [...(row.corrections ?? [])]
    .sort((a, b) => new Date(a.changed_at).getTime() - new Date(b.changed_at).getTime())
    .map((correction) => ({
      id: correction.id,
      changedAt: correction.changed_at,
      summary: correction.summary,
      ...(correction.original_text ? { originalText: correction.original_text } : {}),
      ...(correction.corrected_text ? { correctedText: correction.corrected_text } : {}),
    }));

  const author: PublishingProfile = row.author
    ? profileFromRow(row.author)
    : {
        id: row.creator_id,
        username: 'unknown',
        displayName: 'Unknown contributor',
        bio: '',
        role: 'creator',
        verification: 'unverified',
        featured: false,
        createdAt: row.created_at,
      };

  const revisions = [...(row.publication_revisions ?? [])]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((revision) => ({
      id: revision.id,
      createdAt: revision.created_at,
      createdBy: revision.created_by ?? row.creator_id,
      ...(revision.note ? { note: revision.note } : {}),
      title: revision.title,
      dek: revision.dek ?? '',
      body: revision.body,
      status: revision.status,
      verification: revision.verification,
    }));

  const reviews = [...(row.publication_reviews ?? [])]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((review) => ({
      id: review.id,
      publicationId: row.id,
      reviewerId: review.reviewer_id ?? 'unknown',
      decision:
        review.decision === 'approved'
          ? ('approved' as const)
          : review.decision === 'rejected'
            ? ('rejected' as const)
            : ('changes_requested' as const),
      note: review.note ?? '',
      createdAt: review.created_at,
    }));

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    dek: row.dek ?? '',
    body: row.body,
    category: row.category as StoryCategory,
    publicationType:
      row.publication_type === 'breaking_news' ||
      row.publication_type === 'analysis' ||
      row.publication_type === 'opinion' ||
      row.publication_type === 'research' ||
      row.publication_type === 'historical_report'
        ? row.publication_type
        : 'news_report',
    tags: row.tags ?? [],
    verification: row.verification,
    status: row.status,
    author,
    sources,
    assets,
    tokens,
    ...(row.event_slug ? { eventSlug: row.event_slug } : {}),
    developing: row.developing,
    featured: row.featured,
    sponsored: row.sponsored,
    ...(row.featured_image_url ? { featuredImageUrl: row.featured_image_url } : {}),
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {}),
    ...(row.author_notes ? { authorNotes: row.author_notes } : {}),
    corrections,
    revisions,
    reviews,
    ...(row.retracted_at && row.retraction_reason
      ? { retraction: { date: row.retracted_at, reason: row.retraction_reason } }
      : {}),
    ...(row.review_note ? { reviewNote: row.review_note } : {}),
    ...(row.reviewed_at ? { reviewedAt: row.reviewed_at } : {}),
    ...(row.reviewed_by ? { reviewedBy: row.reviewed_by } : {}),
    ...(row.submitted_at ? { submittedAt: row.submitted_at } : {}),
    readMinutes: row.read_minutes,
    ...(row.published_at ? { publishedAt: row.published_at } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const randomSuffix = () => Math.random().toString(36).slice(2, 7);

const metadataUsername = (email: string, id: string) =>
  `${slugify(email.split('@')[0] ?? 'creator').replace(/-/g, '') || 'creator'}${id.slice(0, 4)}`;

const profileForUser = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> },
): Promise<PublishingProfile> => {
  const readProfile = async () => {
    const result = await client
      .from('profiles')
      .select(PROFILE_SELECT)
      .eq('id', user.id)
      .maybeSingle<ProfileRow>();
    if (result.error?.code === '42703') {
      // The Solana migration has not been applied yet. Keep the studio usable
      // and simply omit wallet fields rather than failing every profile read.
      return client
        .from('profiles')
        .select(PROFILE_SELECT_LEGACY)
        .eq('id', user.id)
        .maybeSingle<ProfileRow>();
    }
    return result;
  };

  const { data, error } = await readProfile();

  if (error) {
    console.error('Supabase profile read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the creator profile.');
  }
  if (data) return withOwnWallet(client, profileFromRow(data, user.email));

  const metadata = user.user_metadata ?? {};
  const displayName =
    typeof metadata.display_name === 'string' && metadata.display_name.trim()
      ? metadata.display_name.trim()
      : (user.email?.split('@')[0] ?? 'Creator');
  const username =
    typeof metadata.username === 'string' && metadata.username.trim()
      ? slugify(String(metadata.username)).replace(/-/g, '')
      : metadataUsername(user.email ?? 'creator', user.id);

  const { error: insertError } = await client
    .from('profiles')
    .insert({
      id: user.id,
      username,
      display_name: displayName,
      bio: '',
    });

  if (insertError) {
    console.error('Supabase profile insert failed', insertError.message);
    throw new PublishingError(
      'CONFIGURATION',
      'You are signed in, but your creator profile could not be created. Please try again or contact support.',
    );
  }
  const { data: created, error: readError } = await readProfile();
  if (readError || !created) {
    console.error('Supabase profile re-read failed', readError?.message);
    throw new PublishingError('UPSTREAM', 'Could not read the new creator profile.');
  }
  return profileFromRow(created, user.email);
};

const authError = (message: string, code?: string) => {
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return new PublishingError('UNAUTHENTICATED', 'Email or password is incorrect.');
  }
  if (code === 'user_already_exists' || /already registered/i.test(message)) {
    return new PublishingError('CONFLICT', 'An account already exists for that email.');
  }
  if (/email not confirmed/i.test(message)) {
    return new PublishingError('UNAUTHENTICATED', 'Confirm your email address, then sign in.');
  }
  if (/rate limit|too many/i.test(message)) {
    return new PublishingError(
      'RATE_LIMITED',
      'Too many attempts. Wait a moment and try again.',
    );
  }
  console.error('Authentication provider error', code ?? 'unknown', message);
  return new PublishingError(
    'UPSTREAM',
    'We could not complete that request. Please try again.',
  );
};

export const supabaseSignUp = async (
  name: string,
  email: string,
  password: string,
): Promise<AuthResult> => {
  const client = await supabaseServerClient();
  const cleanEmail = email.trim().toLowerCase();
  const username = slugify(cleanEmail.split('@')[0] ?? 'creator').replace(/-/g, '');
  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        display_name: name.trim(),
        username: `${username || 'creator'}${randomSuffix()}`,
        role: 'creator',
      },
    },
  });

  if (error) throw authError(error.message, error.code);
  if (!data.user) {
    throw new PublishingError('UPSTREAM', 'Your account could not be created. Please try again.');
  }
  if (!data.session) {
    return { profile: null, requiresConfirmation: true };
  }

  const profile = await profileForUser(client, data.user);
  return { profile };
};

export const supabaseSignIn = async (email: string, password: string): Promise<AuthResult> => {
  const client = await supabaseServerClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw authError(error.message, error.code);
  if (!data.user) throw new PublishingError('UNAUTHENTICATED', 'Email or password is incorrect.');
  const profile = await profileForUser(client, data.user);
  return { profile };
};

export const supabaseSignOut = async () => {
  const client = await supabaseServerClient();
  await client.auth.signOut();
};

export const supabaseCurrentProfile = async (): Promise<PublishingProfile | null> => {
  const client = await supabaseServerClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return profileForUser(client, data.user);
};

export const supabaseUpdateProfile = async (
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
  const client = await supabaseServerClient();
  const { data, error } = await client
    .from('profiles')
    .update({
      display_name: input.displayName,
      username: input.username,
      bio: input.bio,
      expertise: input.expertise ?? null,
      location: input.location ?? null,
      website_url: input.websiteUrl ?? null,
      twitter_url: input.twitterUrl ?? null,
      telegram_url: input.telegramUrl ?? null,
      other_url: input.otherUrl ?? null,
      avatar_url: input.avatarUrl ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select(PROFILE_SELECT)
    .single<ProfileRow>();

  if (error) {
    if (error.code === '23505') {
      throw new PublishingError('CONFLICT', 'That username is already taken.', 409, {
        username: 'That username is already taken.',
      });
    }
    if (missingSchema(error)) {
      throw new PublishingError(
        'CONFIGURATION',
        'These profile fields are not available right now. Please try again later.',
      );
    }
    console.error('Supabase profile update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not update the profile.');
  }
  return withOwnWallet(client, profileFromRow(data));
};

export const supabaseUpdateWallet = async (
  userId: string,
  walletAddress: string,
  verifiedAt: string,
) => {
  // The signature was verified by the route before this call. Writing with the
  // service role prevents a browser session from setting wallet fields directly.
  const client = serviceRoleClient();
  const { data, error } = await client
    .from('profiles')
    .update({
      wallet_address: walletAddress,
      wallet_verified_at: verifiedAt,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select(PROFILE_SELECT)
    .single<ProfileRow>();
  if (error) {
    if (error.code === '23505') {
      throw new PublishingError(
        'CONFLICT',
        'That wallet is already linked to another creator account.',
        409,
        { walletAddress: 'This wallet is linked to another account.' },
      );
    }
    console.error('Supabase wallet update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not link the wallet.');
  }
  return {
    ...profileFromRow(data),
    walletAddress,
    walletVerifiedAt: verifiedAt,
  };
};

export const supabaseUnlinkWallet = async (userId: string) => {
  const client = serviceRoleClient();
  const { data, error } = await client
    .from('profiles')
    .update({ wallet_address: null, wallet_verified_at: null })
    .eq('id', userId)
    .select(PROFILE_SELECT)
    .single<ProfileRow>();
  if (error) {
    console.error('Supabase wallet unlink failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not unlink the wallet.');
  }
  return profileFromRow(data);
};

const serviceRoleClient = () => {
  const serviceKey = supabaseServiceKey();
  if (!url() || !serviceKey) {
    throw new PublishingError(
      'CONFIGURATION',
      'This action could not be completed securely. Please try again later.',
    );
  }
  return createClient(url(), serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

/** Server-only service client for owner-filtered discovery reads/writes. */
export const supabaseServiceClient = () => serviceRoleClient();

export const supabaseAttachArticleToken = async (
  userId: string,
  articleId: string,
  token: ArticleToken,
) => {
  await supabaseGetArticle(userId, articleId);
  const service = serviceRoleClient();

  const { data: tokenRow, error: tokenError } = await service
    .from('tokens')
    .upsert(tokenUpsertPayload(token), { onConflict: 'mint_address' })
    .select('id')
    .single<{ id: string }>();
  if (tokenError || !tokenRow) {
    console.error('Supabase token upsert failed', tokenError?.message);
    throw new PublishingError('UPSTREAM', 'Could not store the verified token metadata.');
  }

  const { error: linkError } = await service.from('publication_tokens').upsert(
    {
      publication_id: articleId,
      token_id: tokenRow.id,
      relationship: 'community-associated',
    },
    { onConflict: 'publication_id,token_id' },
  );
  if (linkError) {
    console.error('Supabase publication token link failed', linkError.message);
    throw new PublishingError('UPSTREAM', 'Could not link the token to the story.');
  }
  return supabaseGetArticle(userId, articleId);
};

export const supabaseDetachArticleToken = async (
  userId: string,
  articleId: string,
  mint: string,
) => {
  await supabaseGetArticle(userId, articleId);
  const service = serviceRoleClient();
  const { data: tokenRow } = await service
    .from('tokens')
    .select('id')
    .eq('mint_address', mint)
    .maybeSingle<{ id: string }>();
  if (tokenRow) {
    const { error } = await service
      .from('publication_tokens')
      .delete()
      .eq('publication_id', articleId)
      .eq('token_id', tokenRow.id);
    if (error) {
      console.error('Supabase publication token delete failed', error.message);
      throw new PublishingError('UPSTREAM', 'Could not remove the token link.');
    }
  }
  return supabaseGetArticle(userId, articleId);
};

const assetIds = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  symbols: string[],
) => {
  if (symbols.length === 0) return [];
  const { data, error } = await client
    .from('assets')
    .select('id, symbol')
    .in('symbol', symbols);
  if (error) throw new PublishingError('UPSTREAM', 'Could not resolve linked assets.');
  return (data ?? []) as { id: string; symbol: string }[];
};

const syncChildren = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  publicationId: string,
  input: ArticleInput,
) => {
  const { error: sourceDeleteError } = await client
    .from('sources')
    .delete()
    .eq('publication_id', publicationId);
  if (sourceDeleteError) {
    throw new PublishingError('UPSTREAM', 'Could not replace the source list.');
  }

  if (input.sources.length > 0) {
    const { error: sourceError } = await client.from('sources').insert(
      input.sources.map((source, index) => ({
        publication_id: publicationId,
        publisher: source.publisher,
        title: source.title,
        url: source.url ?? null,
        position: index,
      })),
    );
    if (sourceError) throw new PublishingError('UPSTREAM', 'Could not save the source list.');
  }

  const { error: assetDeleteError } = await client
    .from('publication_assets')
    .delete()
    .eq('publication_id', publicationId);
  if (assetDeleteError) {
    throw new PublishingError('UPSTREAM', 'Could not replace the linked assets.');
  }

  const assets = await assetIds(client, input.assets);
  if (assets.length > 0) {
    const { error: assetError } = await client.from('publication_assets').insert(
      assets.map((asset) => ({ publication_id: publicationId, asset_id: asset.id })),
    );
    if (assetError) throw new PublishingError('UPSTREAM', 'Could not link the assets.');
  }
};

const selectArticle = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  filter: 'id' | 'slug',
  value: string,
) => {
  const run = (select: string) =>
    client
      .from('publications')
      .select(select)
      .eq(filter, value)
      .maybeSingle<PublicationRow>();

  let { data, error } = await run(PUBLICATION_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PUBLICATION_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase publication read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the article.');
  }
  return data ? rowToArticle(data) : null;
};

export const supabaseGetArticle = async (userId: string, articleId: string) => {
  const client = await supabaseServerClient();
  const article = await selectArticle(client, 'id', articleId);
  if (!article) throw new PublishingError('NOT_FOUND', 'That article no longer exists.');
  if (article.author.id !== userId) {
    throw new PublishingError('FORBIDDEN', 'You can only edit your own articles.');
  }
  return article;
};

export const supabaseListArticles = async (userId: string) => {
  const client = await supabaseServerClient();
  const run = (select: string) =>
    client
      .from('publications')
      .select(select)
      .eq('creator_id', userId)
      .order('updated_at', { ascending: false })
      .returns<PublicationRow[]>();

  let { data, error } = await run(PUBLICATION_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PUBLICATION_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase publication list failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not list your articles.');
  }
  return (data ?? []).map(rowToArticle);
};

const insertPublication = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  userId: string,
  input: ArticleInput,
) => {
  const base = slugify(input.title);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const { data, error } = await client
      .from('publications')
      .insert({
        creator_id: userId,
        slug,
        title: input.title,
        dek: input.dek,
        body: input.body,
        category: input.category,
        publication_type: input.publicationType ?? 'news_report',
        tags: input.tags ?? [],
        status: 'draft',
        verification: input.verification,
        event_slug: input.eventSlug ?? null,
        developing: input.developing,
        featured: input.featured,
        sponsored: input.sponsored,
        featured_image_url: input.featuredImageUrl ?? null,
        seo_title: input.seoTitle ?? null,
        seo_description: input.seoDescription ?? null,
        author_notes: input.authorNotes ?? null,
        read_minutes: readMinutes(input.body),
      })
      .select('id')
      .single<{ id: string }>();

    if (!error && data) return data.id;
    if (error?.code === '42703') {
      throw new PublishingError(
        'CONFIGURATION',
        'Saving publications is not available right now. Please try again later.',
      );
    }
    if (error?.code !== '23505') {
      console.error('Supabase publication insert failed', error?.message);
      throw new PublishingError('UPSTREAM', 'Could not create the draft.');
    }
  }
  throw new PublishingError('CONFLICT', 'Could not allocate a unique slug for that headline.');
};

export const supabaseCreateArticle = async (userId: string, input: ArticleInput) => {
  const client = await supabaseServerClient();
  const id = await insertPublication(client, userId, input);
  try {
    await syncChildren(client, id, input);
  } catch (error) {
    await client.from('publications').delete().eq('id', id);
    throw error;
  }
  return supabaseGetArticle(userId, id);
};

const insertRevision = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  article: Article,
  userId: string,
  note?: string,
) => {
  const { error } = await client.from('publication_revisions').insert({
    publication_id: article.id,
    created_by: userId,
    note: note ?? null,
    title: article.title,
    dek: article.dek,
    body: article.body,
    status: article.status,
    verification: article.verification,
  });
  if (error) {
    if (missingSchema(error)) {
      throw new PublishingError(
        'CONFIGURATION',
        'Editing a published story is not available right now. Please try again later.',
      );
    }
    console.error('Supabase publication revision insert failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not preserve the publication revision.');
  }
};

export const supabaseUpdateArticle = async (
  userId: string,
  articleId: string,
  input: ArticleInput,
) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticle(userId, articleId);
  if (input.verification === 'corrected' && current.corrections.length === 0) {
    throw new PublishingError(
      'VALIDATION',
      'Record a dated correction before marking a story corrected.',
      422,
      { verification: 'A correction record is required for the corrected state.' },
    );
  }
  if (input.verification === 'retracted' && !current.retraction) {
    throw new PublishingError(
      'VALIDATION',
      'Use the retraction action so the public reason is recorded.',
      422,
      { verification: 'A retraction reason is required for the retracted state.' },
    );
  }

  if (current.status !== 'draft') {
    await insertRevision(client, current, userId, 'Publication updated');
  }

  const { error } = await client
    .from('publications')
    .update({
      title: input.title,
      dek: input.dek,
      body: input.body,
      category: input.category,
      publication_type: input.publicationType ?? 'news_report',
      tags: input.tags ?? [],
      verification: input.verification,
      event_slug: input.eventSlug ?? null,
      developing: input.developing,
      featured: input.featured,
      sponsored: input.sponsored,
      featured_image_url: input.featuredImageUrl ?? null,
      seo_title: input.seoTitle ?? null,
      seo_description: input.seoDescription ?? null,
      author_notes: input.authorNotes ?? null,
      read_minutes: readMinutes(input.body),
      updated_at: new Date().toISOString(),
    })
    .eq('id', articleId)
    .eq('creator_id', userId);

  if (error) {
    if (missingSchema(error)) {
      throw new PublishingError(
        'CONFIGURATION',
        'Saving publications is not available right now. Please try again later.',
      );
    }
    console.error('Supabase publication update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not save the draft.');
  }
  await syncChildren(client, articleId, input);
  return supabaseGetArticle(userId, articleId);
};

export const supabasePublishArticle = async (userId: string, articleId: string) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticle(userId, articleId);
  assertReadyToPublish(current);

  await insertRevision(client, current, userId, 'Published');

  const { error } = await client
    .from('publications')
    .update({
      status: 'published',
      published_at: current.publishedAt ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', articleId)
    .eq('creator_id', userId);

  if (error) {
    console.error('Supabase publication publish failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not publish the story.');
  }
  return supabaseGetArticle(userId, articleId);
};

export const supabaseAddCorrection = async (
  userId: string,
  articleId: string,
  input: { summary: string; originalText?: string; correctedText?: string },
) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticle(userId, articleId);
  if (current.status !== 'published') {
    throw new PublishingError('VALIDATION', 'Corrections apply to published stories.');
  }
  const now = new Date().toISOString();
  const { error: correctionError } = await client.from('corrections').insert({
    publication_id: articleId,
    summary: input.summary,
    original_text: input.originalText ?? null,
    corrected_text: input.correctedText ?? null,
    created_by: userId,
    changed_at: now,
  });
  if (correctionError) {
    console.error('Supabase correction insert failed', correctionError.message);
    throw new PublishingError('UPSTREAM', 'Could not record the correction.');
  }
  await insertRevision(client, current, userId, 'Correction recorded');
  const { error } = await client
    .from('publications')
    .update({ verification: 'corrected', updated_at: now })
    .eq('id', articleId)
    .eq('creator_id', userId);
  if (error) {
    console.error('Supabase correction state update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Recorded the correction but could not update the state.');
  }
  return supabaseGetArticle(userId, articleId);
};

export const supabaseRetractArticle = async (
  userId: string,
  articleId: string,
  reason: string,
) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticle(userId, articleId);
  if (current.status !== 'published') {
    throw new PublishingError('VALIDATION', 'Only published stories can be retracted.');
  }
  const now = new Date().toISOString();
  const { error } = await client
    .from('publications')
    .update({
      verification: 'retracted',
      retracted_at: now,
      retraction_reason: reason,
      updated_at: now,
    })
    .eq('id', articleId)
    .eq('creator_id', userId);
  if (error) {
    console.error('Supabase retraction update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not retract the story.');
  }
  return supabaseGetArticle(userId, articleId);
};

export const supabaseListPublished = async () => {
  const client = supabasePublicClient();
  const run = (select: string) =>
    client
      .from('publications')
      .select(select)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .returns<PublicationRow[]>();

  let { data, error } = await run(PUBLICATION_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PUBLICATION_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase public publication list failed', error.message);
    return [];
  }
  return (data ?? []).map(rowToArticle);
};

export const supabaseSubmitArticle = async (userId: string, articleId: string) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticle(userId, articleId);
  if (current.status === 'published') {
    throw new PublishingError('VALIDATION', 'This publication is already live.');
  }
  if (current.status === 'pending_review') {
    throw new PublishingError('VALIDATION', 'This publication is already in the review queue.');
  }
  if (current.status === 'archived') {
    throw new PublishingError('VALIDATION', 'Restore the publication before submitting it.');
  }
  assertReadyToPublish(current);

  const now = new Date().toISOString();
  const { error } = await client
    .from('publications')
    .update({ status: 'pending_review', submitted_at: now, updated_at: now })
    .eq('id', articleId)
    .eq('creator_id', userId);
  if (error) {
    console.error('Supabase publication submit failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not submit the publication for review.');
  }
  return supabaseGetArticle(userId, articleId);
};

export const supabaseGetArticleForReview = async (_reviewerId: string, articleId: string) => {
  const client = await supabaseServerClient();
  const article = await selectArticle(client, 'id', articleId);
  if (!article) throw new PublishingError('NOT_FOUND', 'That publication no longer exists.');
  return article;
};

export const supabaseListPendingReview = async (_reviewerId: string) => {
  const client = await supabaseServerClient();
  const run = (select: string) =>
    client
      .from('publications')
      .select(select)
      .eq('status', 'pending_review')
      .order('submitted_at', { ascending: true })
      .returns<PublicationRow[]>();

  let { data, error } = await run(PUBLICATION_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PUBLICATION_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase review queue read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the review queue.');
  }
  return (data ?? []).map(rowToArticle);
};

export const supabaseReviewArticle = async (
  reviewerId: string,
  articleId: string,
  decision: 'approved' | 'rejected' | 'changes_requested',
  note: string,
) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticleForReview(reviewerId, articleId);
  if (current.author.id === reviewerId) {
    throw new PublishingError('FORBIDDEN', 'Editors cannot review their own publication.');
  }
  if (current.status !== 'pending_review') {
    throw new PublishingError(
      'VALIDATION',
      'Only publications in the review queue can receive a decision.',
    );
  }
  if (decision === 'approved') assertReadyToPublish(current);

  const now = new Date().toISOString();
  const { error: reviewError } = await client.from('publication_reviews').insert({
    publication_id: articleId,
    reviewer_id: reviewerId,
    decision,
    note,
  });
  if (reviewError) {
    console.error('Supabase review insert failed', reviewError.message);
    throw new PublishingError('UPSTREAM', 'Could not record the editorial decision.');
  }

  await insertRevision(client, current, reviewerId, `Review: ${decision}`);

  const nextStatus = decision === 'approved' ? 'published' : decision === 'rejected' ? 'rejected' : 'draft';
  const { error } = await client
    .from('publications')
    .update({
      status: nextStatus,
      review_note: note,
      reviewed_at: now,
      reviewed_by: reviewerId,
      ...(decision === 'approved'
        ? { published_at: current.publishedAt ?? now }
        : {}),
      updated_at: now,
    })
    .eq('id', articleId);
  if (error) {
    console.error('Supabase review state update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not apply the editorial decision.');
  }
  return supabaseGetArticleForReview(reviewerId, articleId);
};

export const supabaseArchiveArticle = async (userId: string, articleId: string) => {
  const client = await supabaseServerClient();
  const profile = await supabaseCurrentProfile();
  const isEditor = profile?.role === 'editor';
  const current = isEditor
    ? await supabaseGetArticleForReview(userId, articleId)
    : await supabaseGetArticle(userId, articleId);
  if (!isEditor && current.author.id !== userId) {
    throw new PublishingError('FORBIDDEN', 'You can only archive your own publications.');
  }
  if (current.status !== 'published' && current.status !== 'pending_review') {
    throw new PublishingError(
      'VALIDATION',
      'Only published or in-review publications can be archived.',
    );
  }
  const now = new Date().toISOString();
  const { error } = await client
    .from('publications')
    .update({ status: 'archived', updated_at: now })
    .eq('id', articleId);
  if (error) {
    console.error('Supabase archive failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not archive the publication.');
  }
  return supabaseGetArticleForReview(userId, articleId);
};

export const supabaseDeleteArticle = async (userId: string, articleId: string) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticle(userId, articleId);
  if (current.status !== 'draft' && current.status !== 'rejected') {
    throw new PublishingError(
      'VALIDATION',
      'Only drafts and rejected submissions can be deleted. Archive a published record instead.',
    );
  }
  const { error } = await client
    .from('publications')
    .delete()
    .eq('id', articleId)
    .eq('creator_id', userId);
  if (error) {
    console.error('Supabase publication delete failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not delete the draft.');
  }
  return { id: articleId };
};

export const supabaseListCreators = async (): Promise<PublishingProfile[]> => {
  const client = supabasePublicClient();
  const run = (select: string) =>
    client
      .from('profiles')
      .select(select)
      .order('created_at', { ascending: true })
      .returns<ProfileRow[]>();

  let { data, error } = await run(PROFILE_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PROFILE_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase creator directory read failed', error.message);
    return [];
  }
  return (data ?? []).map((row) => profileFromRow(row));
};

export const supabaseGetCreatorByUsername = async (username: string) => {
  const client = supabasePublicClient();
  const run = (select: string) =>
    client
      .from('profiles')
      .select(select)
      .ilike('username', username)
      .maybeSingle<ProfileRow>();

  let { data, error } = await run(PROFILE_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PROFILE_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase creator profile read failed', error.message);
    return null;
  }
  return data ? profileFromRow(data) : null;
};

export const supabaseListPublishedByCreatorId = async (creatorId: string) => {
  const client = supabasePublicClient();
  const run = (select: string) =>
    client
      .from('publications')
      .select(select)
      .eq('creator_id', creatorId)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .returns<PublicationRow[]>();

  let { data, error } = await run(PUBLICATION_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PUBLICATION_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase creator publication read failed', error.message);
    return [];
  }
  return (data ?? []).map(rowToArticle);
};

export const supabaseGetPublishedBySlug = async (slug: string) => {
  const client = supabasePublicClient();
  const run = (select: string) =>
    client
      .from('publications')
      .select(select)
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle<PublicationRow>();

  let { data, error } = await run(PUBLICATION_SELECT);
  if (error && missingSchema(error)) {
    ({ data, error } = await run(PUBLICATION_SELECT_LEGACY));
  }
  if (error) {
    console.error('Supabase public publication read failed', error.message);
    return null;
  }
  return data ? rowToArticle(data) : null;
};

export type PublicationViewRow = {
  publication_id: string;
  visitor_hash: string;
  viewed_at: string;
};

export const supabaseServiceRoleAvailable = () => hasSupabaseServiceRole();

/**
 * Writes are deliberately server-only. The visitor hash is computed before it
 * reaches this layer; no IP address or raw user agent is stored.
 */
export const supabaseRecordPublicationView = async (input: {
  publicationId: string;
  slug: string;
  visitorHash: string;
  viewedAt: string;
  viewDate: string;
}) => {
  if (!supabaseServiceRoleAvailable()) return false;
  const client = serviceRoleClient();
  const { error } = await client.from('publication_views').upsert(
    {
      publication_id: input.publicationId,
      slug: input.slug,
      visitor_hash: input.visitorHash,
      viewed_at: input.viewedAt,
      view_date: input.viewDate,
    },
    { onConflict: 'publication_id,visitor_hash,view_date', ignoreDuplicates: true },
  );
  if (error) {
    if (!missingSchema(error)) {
      console.error('Supabase view insert failed', error.message);
    }
    return false;
  }
  return true;
};

export const supabaseListPublicationViews = async (articleIds: string[]) => {
  if (articleIds.length === 0) return [];
  const client = await supabaseServerClient();
  const { data, error } = await client
    .from('publication_views')
    .select('publication_id, visitor_hash, viewed_at')
    .in('publication_id', articleIds)
    .returns<PublicationViewRow[]>();
  if (error) {
    if (!missingSchema(error)) {
      console.error('Supabase view read failed', error.message);
    }
    return null;
  }
  return data ?? [];
};

/**
 * Discovery reads aggregate views across publications the reader does not own.
 * That requires the service role because the RLS policy is owner-only.
 */
export const supabaseDiscoveryViewTotals = async (publicationIds: string[]) => {
  if (!supabaseServiceRoleAvailable() || publicationIds.length === 0) return null;
  const client = serviceRoleClient();
  const { data, error } = await client
    .from('publication_views')
    .select('publication_id, visitor_hash, viewed_at')
    .in('publication_id', publicationIds)
    .returns<PublicationViewRow[]>();
  if (error) {
    if (!missingSchema(error)) {
      console.error('Supabase discovery view read failed', error.message);
    }
    return null;
  }
  return data ?? [];
};
