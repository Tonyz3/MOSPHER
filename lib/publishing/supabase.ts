import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { PublishingError } from '@/lib/publishing/errors';
import { readMinutes, slugify } from '@/lib/publishing/validation';
import type {
  Article,
  ArticleInput,
  ArticleSource,
  ArticleToken,
  AuthResult,
  PublishingProfile,
} from '@/lib/publishing/types';
import type { StoryCategory, Verification } from '@/lib/types';

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const anonKey = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

const PUBLICATION_SELECT = `
  id, creator_id, title, slug, dek, body, category, status, verification,
  published_at, created_at, updated_at, event_slug, developing, featured,
  sponsored, read_minutes, retracted_at, retraction_reason,
  author:profiles!publications_creator_id_fkey (
    id, username, display_name, bio, avatar_url, role, created_at,
    wallet_address, wallet_verified_at
  ),
  sources ( id, publisher, title, url, position ),
  publication_assets ( assets ( symbol ) ),
  publication_tokens (
    relationship,
    tokens ( mint_address, name, symbol, decimals, program, metadata_source, cluster, verified_at )
  ),
  corrections ( id, changed_at, summary, original_text, corrected_text )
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
  corrections ( id, changed_at, summary, original_text, corrected_text )
`;

const missingSchema = (error: { code?: string } | null) =>
  error?.code === '42703' || error?.code === '42P01';

const PROFILE_SELECT =
  'id, username, display_name, bio, avatar_url, role, created_at, wallet_address, wallet_verified_at';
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
  author: ProfileRow | null;
  sources: SourceRow[] | null;
  publication_assets: { assets: { symbol: string } | null }[] | null;
  publication_tokens: PublicationTokenRow[] | null;
  corrections: CorrectionRow[] | null;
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

const profileFromRow = (row: ProfileRow, email?: string): PublishingProfile => ({
  id: row.id,
  ...(email ? { email } : {}),
  username: row.username,
  displayName: row.display_name,
  bio: row.bio ?? '',
  ...(row.avatar_url ? { avatarUrl: row.avatar_url } : {}),
  ...(row.wallet_address ? { walletAddress: row.wallet_address } : {}),
  ...(row.wallet_verified_at ? { walletVerifiedAt: row.wallet_verified_at } : {}),
  role: row.role === 'editor' ? 'editor' : 'creator',
  createdAt: row.created_at,
});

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
        createdAt: row.created_at,
      };

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    dek: row.dek ?? '',
    body: row.body,
    category: row.category as StoryCategory,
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
    corrections,
    ...(row.retracted_at && row.retraction_reason
      ? { retraction: { date: row.retracted_at, reason: row.retraction_reason } }
      : {}),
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
  if (data) return profileFromRow(data, user.email);

  const metadata = user.user_metadata ?? {};
  const displayName =
    typeof metadata.display_name === 'string' && metadata.display_name.trim()
      ? metadata.display_name.trim()
      : (user.email?.split('@')[0] ?? 'Creator');
  const username =
    typeof metadata.username === 'string' && metadata.username.trim()
      ? slugify(String(metadata.username)).replace(/-/g, '')
      : metadataUsername(user.email ?? 'creator', user.id);

  const { data: created, error: insertError } = await client
    .from('profiles')
    .insert({
      id: user.id,
      username,
      display_name: displayName,
      bio: '',
      role: 'creator',
    })
    .select(PROFILE_SELECT)
    .single<ProfileRow>();

  if (insertError || !created) {
    console.error('Supabase profile insert failed', insertError?.message);
    throw new PublishingError(
      'CONFIGURATION',
      'Signed in, but no creator profile exists. Apply the publishing migration (including the auth trigger) in Supabase.',
    );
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
  return new PublishingError('UPSTREAM', message || 'Authentication failed.');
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
    throw new PublishingError('UPSTREAM', 'Supabase did not return a user.');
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
  input: { displayName: string; username: string; bio: string },
) => {
  const client = await supabaseServerClient();
  const { data, error } = await client
    .from('profiles')
    .update({
      display_name: input.displayName,
      username: input.username,
      bio: input.bio,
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
    console.error('Supabase profile update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not update the profile.');
  }
  return profileFromRow(data);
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
  return profileFromRow(data);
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
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url() || !serviceKey) {
    throw new PublishingError(
      'CONFIGURATION',
      'This server-side write requires SUPABASE_SERVICE_ROLE_KEY. Verified wallets, token metadata and payments are written with the service role so a browser session cannot forge them.',
    );
  }
  return createClient(url(), serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

export const supabaseAttachArticleToken = async (
  userId: string,
  articleId: string,
  token: ArticleToken,
) => {
  await supabaseGetArticle(userId, articleId);
  const service = serviceRoleClient();

  const { data: tokenRow, error: tokenError } = await service
    .from('tokens')
    .upsert(
      {
        chain: 'solana',
        mint_address: token.mint,
        name: token.name ?? null,
        symbol: token.symbol ?? null,
        source: 'mospher-verified',
        decimals: token.decimals,
        program: token.program,
        metadata_source: token.metadataSource,
        cluster: token.cluster,
        verified_at: token.verifiedAt,
      },
      { onConflict: 'mint_address' },
    )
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
        status: 'draft',
        verification: input.verification,
        event_slug: input.eventSlug ?? null,
        developing: input.developing,
        featured: input.featured,
        sponsored: input.sponsored,
        read_minutes: readMinutes(input.body),
      })
      .select('id')
      .single<{ id: string }>();

    if (!error && data) return data.id;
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

  const { error } = await client
    .from('publications')
    .update({
      title: input.title,
      dek: input.dek,
      body: input.body,
      category: input.category,
      verification: input.verification,
      event_slug: input.eventSlug ?? null,
      developing: input.developing,
      featured: input.featured,
      sponsored: input.sponsored,
      read_minutes: readMinutes(input.body),
      updated_at: new Date().toISOString(),
    })
    .eq('id', articleId)
    .eq('creator_id', userId);

  if (error) {
    console.error('Supabase publication update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not save the draft.');
  }
  await syncChildren(client, articleId, input);
  return supabaseGetArticle(userId, articleId);
};

export const supabasePublishArticle = async (userId: string, articleId: string) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetArticle(userId, articleId);
  if (current.sources.length < 2) {
    throw new PublishingError(
      'VALIDATION',
      'Attach at least two sources before publishing.',
      422,
      { sources: 'Two sources are required before publication.' },
    );
  }
  if (current.assets.length < 1) {
    throw new PublishingError('VALIDATION', 'Link at least one tracked asset before publishing.', 422, {
      assets: 'One linked asset is required before publication.',
    });
  }
  if (current.verification === 'corrected' && current.corrections.length === 0) {
    throw new PublishingError('VALIDATION', 'A corrected story needs a correction record.');
  }
  if (current.verification === 'retracted' && !current.retraction) {
    throw new PublishingError('VALIDATION', 'A retracted story needs a public reason.');
  }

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
