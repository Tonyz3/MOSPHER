import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { PublishingError } from '@/lib/publishing/errors';
import { readMinutes, slugify } from '@/lib/publishing/validation';
import type {
  Article,
  ArticleInput,
  ArticleSource,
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
    id, username, display_name, bio, avatar_url, role, created_at
  ),
  sources ( id, publisher, title, url, position ),
  publication_assets ( assets ( symbol ) ),
  corrections ( id, changed_at, summary, original_text, corrected_text )
`;

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  role: string;
  created_at: string;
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
  const { data, error } = await client
    .from('profiles')
    .select('id, username, display_name, bio, avatar_url, role, created_at')
    .eq('id', user.id)
    .maybeSingle<ProfileRow>();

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
    .select('id, username, display_name, bio, avatar_url, role, created_at')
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
    .select('id, username, display_name, bio, avatar_url, role, created_at')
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
  const { data, error } = await client
    .from('publications')
    .select(PUBLICATION_SELECT)
    .eq(filter, value)
    .maybeSingle<PublicationRow>();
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
  const { data, error } = await client
    .from('publications')
    .select(PUBLICATION_SELECT)
    .eq('creator_id', userId)
    .order('updated_at', { ascending: false })
    .returns<PublicationRow[]>();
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
  const { data, error } = await client
    .from('publications')
    .select(PUBLICATION_SELECT)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .returns<PublicationRow[]>();
  if (error) {
    console.error('Supabase public publication list failed', error.message);
    return [];
  }
  return (data ?? []).map(rowToArticle);
};

export const supabaseGetPublishedBySlug = async (slug: string) => {
  const client = supabasePublicClient();
  const { data, error } = await client
    .from('publications')
    .select(PUBLICATION_SELECT)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle<PublicationRow>();
  if (error) {
    console.error('Supabase public publication read failed', error.message);
    return null;
  }
  return data ? rowToArticle(data) : null;
};
