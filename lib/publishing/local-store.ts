import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { PublishingError } from '@/lib/publishing/errors';
import { readMinutes, slugify } from '@/lib/publishing/validation';
import type {
  Article,
  ArticleInput,
  ArticleSource,
  ArticleToken,
  PublishingProfile,
} from '@/lib/publishing/types';

/**
 * Local development fallback.
 *
 * This is deliberately a single JSON document with a process-local write queue.
 * It exists so the complete publishing workflow can be exercised when Supabase
 * is not configured. It is not a production database and is labelled as such in
 * the studio. Supabase is used automatically as soon as its public env vars are
 * present.
 */

type LocalUser = PublishingProfile & { passwordSalt: string; passwordHash: string };

type LocalSession = {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
};

type LocalArticle = Omit<Article, 'author'> & { authorId: string };

type LocalDatabase = {
  version: 1;
  users: LocalUser[];
  sessions: LocalSession[];
  articles: LocalArticle[];
};

const emptyDatabase = (): LocalDatabase => ({
  version: 1,
  users: [],
  sessions: [],
  articles: [],
});

const scryptAsync = promisify(scrypt);
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

const dataDirectory = () =>
  process.env.MOSPHER_DATA_DIR
    ? path.resolve(process.env.MOSPHER_DATA_DIR)
    : path.join(process.cwd(), '.data');

const dataFile = () => path.join(dataDirectory(), 'publishing.json');

let queue: Promise<unknown> = Promise.resolve();

const normalise = (value: unknown): LocalDatabase => {
  if (!value || typeof value !== 'object') return emptyDatabase();
  const candidate = value as Partial<LocalDatabase>;
  return {
    version: 1,
    users: Array.isArray(candidate.users) ? candidate.users : [],
    sessions: Array.isArray(candidate.sessions) ? candidate.sessions : [],
    articles: Array.isArray(candidate.articles) ? candidate.articles : [],
  };
};

const readDatabase = async (): Promise<LocalDatabase> => {
  try {
    const raw = await readFile(dataFile(), 'utf8');
    return normalise(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyDatabase();
    if (error instanceof SyntaxError) {
      throw new PublishingError(
        'UPSTREAM',
        'The local publishing store is corrupt. Remove .data/publishing.json or repair it before continuing.',
      );
    }
    throw error;
  }
};

const writeDatabase = async (database: LocalDatabase) => {
  await mkdir(dataDirectory(), { recursive: true });
  const temporary = `${dataFile()}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(database, null, 2)}\n`, 'utf8');
  await rename(temporary, dataFile());
};

const transact = <T>(
  work: (database: LocalDatabase) => Promise<{ result: T; commit?: boolean }>,
): Promise<T> => {
  const run = async () => {
    const database = await readDatabase();
    const now = Date.now();
    database.sessions = database.sessions.filter(
      (session) => new Date(session.expiresAt).getTime() > now,
    );
    const { result, commit } = await work(database);
    if (commit) await writeDatabase(database);
    return result;
  };
  const next = queue.then(run, run);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const publicProfile = (user: LocalUser): PublishingProfile => ({
  id: user.id,
  email: user.email,
  username: user.username,
  displayName: user.displayName,
  bio: user.bio,
  ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
  ...(user.walletAddress ? { walletAddress: user.walletAddress } : {}),
  ...(user.walletVerifiedAt ? { walletVerifiedAt: user.walletVerifiedAt } : {}),
  role: user.role,
  createdAt: user.createdAt,
});

const authorFor = (database: LocalDatabase, userId: string): PublishingProfile => {
  const user = database.users.find((entry) => entry.id === userId);
  if (user) return publicProfile(user);
  return {
    id: userId,
    username: 'unknown',
    displayName: 'Unknown contributor',
    bio: '',
    role: 'creator',
    createdAt: new Date(0).toISOString(),
  };
};

const withAuthor = (database: LocalDatabase, article: LocalArticle): Article => {
  const { authorId, ...rest } = article;
  return { ...rest, tokens: article.tokens ?? [], author: authorFor(database, authorId) };
};

const uniqueSlug = (database: LocalDatabase, title: string, exceptId?: string) => {
  const base = slugify(title);
  let candidate = base;
  let suffix = 2;
  while (
    database.articles.some(
      (article) => article.slug === candidate && article.id !== exceptId,
    )
  ) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
};

const findOwned = (
  database: LocalDatabase,
  articleId: string,
  userId: string,
): LocalArticle => {
  const article = database.articles.find((entry) => entry.id === articleId);
  if (!article) throw new PublishingError('NOT_FOUND', 'That article no longer exists.');
  if (article.authorId !== userId) {
    throw new PublishingError('FORBIDDEN', 'You can only edit your own articles.');
  }
  return article;
};

const hashPassword = async (password: string, salt: string) =>
  (await scryptAsync(password, Buffer.from(salt, 'hex'), 64)) as Buffer;

const verifyPassword = async (password: string, user: LocalUser) => {
  const derived = await hashPassword(password, user.passwordSalt);
  const stored = Buffer.from(user.passwordHash, 'hex');
  return derived.length === stored.length && timingSafeEqual(derived, stored);
};

const normaliseEmail = (email: string) => email.trim().toLowerCase();

const issueSession = (database: LocalDatabase, userId: string) => {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  database.sessions.push({
    tokenHash: hashToken(token),
    userId,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_MS).toISOString(),
  });
  return token;
};

const normaliseSources = (sources: ArticleSource[]): ArticleSource[] =>
  sources.map((source) => ({
    publisher: source.publisher.trim(),
    title: source.title.trim(),
    ...(source.url ? { url: source.url.trim() } : {}),
  }));

export const localSignUp = async (name: string, email: string, password: string) => {
  const normalisedEmail = normaliseEmail(email);
  const passwordSalt = randomBytes(16).toString('hex');
  const passwordHash = (await hashPassword(password, passwordSalt)).toString('hex');

  return transact(async (database) => {
    if (database.users.some((user) => normaliseEmail(user.email ?? '') === normalisedEmail)) {
      throw new PublishingError('CONFLICT', 'An account already exists for that email.');
    }
    const now = new Date().toISOString();
    const baseUsername = slugify(normalisedEmail.split('@')[0] ?? 'creator').replace(/-/g, '');
    let username = baseUsername || 'creator';
    let suffix = 1;
    while (database.users.some((user) => user.username === username)) {
      suffix += 1;
      username = `${baseUsername}${suffix}`;
    }
    const user: LocalUser = {
      id: randomUUID(),
      email: normalisedEmail,
      username,
      displayName: name.trim(),
      bio: '',
      role: 'creator',
      createdAt: now,
      passwordSalt,
      passwordHash,
    };
    database.users.push(user);
    const token = issueSession(database, user.id);
    return { result: { profile: publicProfile(user), token }, commit: true };
  });
};

export const localSignIn = async (email: string, password: string) => {
  const normalisedEmail = normaliseEmail(email);
  const result = await transact(async (database) => {
    const user = database.users.find(
      (entry) => normaliseEmail(entry.email ?? '') === normalisedEmail,
    );
    if (!user || !(await verifyPassword(password, user))) {
      throw new PublishingError('UNAUTHENTICATED', 'Email or password is incorrect.');
    }
    const token = issueSession(database, user.id);
    return { result: { profile: publicProfile(user), token }, commit: true };
  });
  return result;
};

export const localSignOut = async (token: string) => {
  await transact(async (database) => {
    const before = database.sessions.length;
    database.sessions = database.sessions.filter(
      (session) => session.tokenHash !== hashToken(token),
    );
    return { result: undefined, commit: database.sessions.length !== before };
  });
};

export const localProfileByToken = async (token: string) => {
  const digest = hashToken(token);
  return transact(async (database) => {
    const session = database.sessions.find((entry) => entry.tokenHash === digest);
    if (!session) return { result: null };
    const user = database.users.find((entry) => entry.id === session.userId);
    return { result: user ? publicProfile(user) : null };
  });
};

export const localUpdateProfile = async (
  userId: string,
  input: { displayName: string; username: string; bio: string },
) => {
  return transact(async (database) => {
    const user = database.users.find((entry) => entry.id === userId);
    if (!user) throw new PublishingError('NOT_FOUND', 'Profile not found.');
    if (
      database.users.some(
        (entry) => entry.id !== userId && entry.username.toLowerCase() === input.username,
      )
    ) {
      throw new PublishingError('CONFLICT', 'That username is already taken.', 409, {
        username: 'That username is already taken.',
      });
    }
    user.displayName = input.displayName;
    user.username = input.username;
    user.bio = input.bio;
    return { result: publicProfile(user), commit: true };
  });
};

export const localUpdateWallet = async (
  userId: string,
  walletAddress: string,
  verifiedAt: string,
) =>
  transact(async (database) => {
    const user = database.users.find((entry) => entry.id === userId);
    if (!user) throw new PublishingError('NOT_FOUND', 'Profile not found.');
    if (
      database.users.some(
        (entry) => entry.id !== userId && entry.walletAddress === walletAddress,
      )
    ) {
      throw new PublishingError(
        'CONFLICT',
        'That wallet is already linked to another creator account.',
        409,
        { walletAddress: 'This wallet is linked to another account.' },
      );
    }
    user.walletAddress = walletAddress;
    user.walletVerifiedAt = verifiedAt;
    return { result: publicProfile(user), commit: true };
  });

export const localUnlinkWallet = async (userId: string) =>
  transact(async (database) => {
    const user = database.users.find((entry) => entry.id === userId);
    if (!user) throw new PublishingError('NOT_FOUND', 'Profile not found.');
    delete user.walletAddress;
    delete user.walletVerifiedAt;
    return { result: publicProfile(user), commit: true };
  });

export const localListArticles = async (userId: string) =>
  transact(async (database) => {
    const articles = database.articles
      .filter((article) => article.authorId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((article) => withAuthor(database, article));
    return { result: articles };
  });

export const localGetArticle = async (userId: string, articleId: string) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    return { result: withAuthor(database, article) };
  });

export const localCreateArticle = async (userId: string, input: ArticleInput) =>
  transact(async (database) => {
    const now = new Date().toISOString();
    const article: LocalArticle = {
      id: randomUUID(),
      slug: uniqueSlug(database, input.title),
      title: input.title,
      dek: input.dek,
      body: input.body,
      category: input.category,
      verification: input.verification,
      status: 'draft',
      authorId: userId,
      sources: normaliseSources(input.sources),
      assets: input.assets,
      tokens: [],
      ...(input.eventSlug ? { eventSlug: input.eventSlug } : {}),
      developing: input.developing,
      featured: input.featured,
      sponsored: input.sponsored,
      corrections: [],
      readMinutes: readMinutes(input.body),
      createdAt: now,
      updatedAt: now,
    };
    database.articles.push(article);
    return { result: withAuthor(database, article), commit: true };
  });

export const localUpdateArticle = async (
  userId: string,
  articleId: string,
  input: ArticleInput,
) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    if (input.verification === 'corrected' && article.corrections.length === 0) {
      throw new PublishingError(
        'VALIDATION',
        'Record a dated correction before marking a story corrected.',
        422,
        { verification: 'A correction record is required for the corrected state.' },
      );
    }
    if (input.verification === 'retracted' && !article.retraction) {
      throw new PublishingError(
        'VALIDATION',
        'Use the retraction action so the public reason is recorded.',
        422,
        { verification: 'A retraction reason is required for the retracted state.' },
      );
    }

    article.title = input.title;
    article.dek = input.dek;
    article.body = input.body;
    article.category = input.category;
    article.verification = input.verification;
    article.sources = normaliseSources(input.sources);
    article.assets = input.assets;
    article.eventSlug = input.eventSlug;
    article.developing = input.developing;
    article.featured = input.featured;
    article.sponsored = input.sponsored;
    article.readMinutes = readMinutes(input.body);
    article.updatedAt = new Date().toISOString();
    return { result: withAuthor(database, article), commit: true };
  });

export const localAttachArticleToken = async (
  userId: string,
  articleId: string,
  token: ArticleToken,
) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    article.tokens = article.tokens ?? [];
    if (article.tokens.length >= 8 && !article.tokens.some((entry) => entry.mint === token.mint)) {
      throw new PublishingError(
        'VALIDATION',
        'A story can carry at most eight SPL tokens.',
        422,
        { tokens: 'Remove a token before attaching another.' },
      );
    }
    if (!article.tokens.some((entry) => entry.mint === token.mint)) {
      article.tokens.push(token);
      article.updatedAt = new Date().toISOString();
    }
    return { result: withAuthor(database, article), commit: true };
  });

export const localDetachArticleToken = async (
  userId: string,
  articleId: string,
  mint: string,
) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    const before = article.tokens?.length ?? 0;
    article.tokens = (article.tokens ?? []).filter((entry) => entry.mint !== mint);
    if (article.tokens.length !== before) article.updatedAt = new Date().toISOString();
    return { result: withAuthor(database, article), commit: article.tokens.length !== before };
  });

export const localPublishArticle = async (userId: string, articleId: string) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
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
    const now = new Date().toISOString();
    article.status = 'published';
    article.publishedAt = article.publishedAt ?? now;
    article.updatedAt = now;
    return { result: withAuthor(database, article), commit: true };
  });

export const localAddCorrection = async (
  userId: string,
  articleId: string,
  input: { summary: string; originalText?: string; correctedText?: string },
) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    if (article.status !== 'published') {
      throw new PublishingError('VALIDATION', 'Corrections apply to published stories.');
    }
    const now = new Date().toISOString();
    article.corrections.push({
      id: randomUUID(),
      changedAt: now,
      summary: input.summary,
      ...(input.originalText ? { originalText: input.originalText } : {}),
      ...(input.correctedText ? { correctedText: input.correctedText } : {}),
    });
    article.verification = 'corrected';
    article.updatedAt = now;
    return { result: withAuthor(database, article), commit: true };
  });

export const localRetractArticle = async (
  userId: string,
  articleId: string,
  reason: string,
) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    if (article.status !== 'published') {
      throw new PublishingError('VALIDATION', 'Only published stories can be retracted.');
    }
    const now = new Date().toISOString();
    article.verification = 'retracted';
    article.retraction = { date: now, reason };
    article.updatedAt = now;
    return { result: withAuthor(database, article), commit: true };
  });

export const localListPublished = async () =>
  transact(async (database) => {
    const articles = database.articles
      .filter((article) => article.status === 'published')
      .sort((a, b) => {
        const left = new Date(a.publishedAt ?? a.createdAt).getTime();
        const right = new Date(b.publishedAt ?? b.createdAt).getTime();
        return right - left;
      })
      .map((article) => withAuthor(database, article));
    return { result: articles };
  });

export const localGetPublishedBySlug = async (slug: string) =>
  transact(async (database) => {
    const article = database.articles.find(
      (entry) => entry.slug === slug && entry.status === 'published',
    );
    return { result: article ? withAuthor(database, article) : null };
  });
