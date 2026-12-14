import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { writeLocalJson } from '@/lib/local-store-write';
import { PublishingError } from '@/lib/publishing/errors';
import { readMinutes, slugify } from '@/lib/publishing/validation';
import type {
  Article,
  ArticleInput,
  ArticleRevision,
  ArticleSource,
  ArticleToken,
  PublicationReview,
  PublishingProfile,
  ReviewDecision,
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
    users: Array.isArray(candidate.users)
      ? candidate.users.map((user) => ({
          ...user,
          verification: user.verification === 'verified' ? 'verified' : 'unverified',
          featured: Boolean(user.featured),
        }))
      : [],
    sessions: Array.isArray(candidate.sessions) ? candidate.sessions : [],
    articles: Array.isArray(candidate.articles)
      ? candidate.articles.map((article) => ({
          ...article,
          publicationType: article.publicationType ?? 'news_report',
          tags: article.tags ?? [],
          revisions: article.revisions ?? [],
          reviews: article.reviews ?? [],
          tokens: article.tokens ?? [],
          corrections: article.corrections ?? [],
          sources: article.sources ?? [],
          assets: article.assets ?? [],
        }))
      : [],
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
        'The preview publishing data could not be read. Reset the preview data or contact support.',
      );
    }
    throw error;
  }
};

const writeDatabase = async (database: LocalDatabase) => {
  await writeLocalJson(dataDirectory(), dataFile(), database);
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

const selfProfile = (user: LocalUser): PublishingProfile => ({
  id: user.id,
  email: user.email,
  username: user.username,
  displayName: user.displayName,
  bio: user.bio,
  ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
  ...(user.expertise ? { expertise: user.expertise } : {}),
  ...(user.location ? { location: user.location } : {}),
  ...(user.websiteUrl ? { websiteUrl: user.websiteUrl } : {}),
  ...(user.twitterUrl ? { twitterUrl: user.twitterUrl } : {}),
  ...(user.telegramUrl ? { telegramUrl: user.telegramUrl } : {}),
  ...(user.otherUrl ? { otherUrl: user.otherUrl } : {}),
  ...(user.walletAddress ? { walletAddress: user.walletAddress } : {}),
  ...(user.walletVerifiedAt ? { walletVerifiedAt: user.walletVerifiedAt } : {}),
  role: user.role,
  verification: user.verification,
  ...(user.verifiedAt ? { verifiedAt: user.verifiedAt } : {}),
  featured: user.featured,
  createdAt: user.createdAt,
  ...(user.updatedAt ? { updatedAt: user.updatedAt } : {}),
});

/**
 * Public directory and byline shape. The caller's own email and linked wallet
 * are account data, not public profile data, so they are never included here.
 * Authenticated self-reads use `selfProfile`.
 */
const publicProfile = (user: LocalUser): PublishingProfile => {
  const profile = selfProfile(user);
  delete profile.email;
  delete profile.walletAddress;
  delete profile.walletVerifiedAt;
  return profile;
};

const authorFor = (database: LocalDatabase, userId: string): PublishingProfile => {
  const user = database.users.find((entry) => entry.id === userId);
  if (user) return publicProfile(user);
  return {
    id: userId,
    username: 'unknown',
    displayName: 'Unknown contributor',
    bio: '',
    role: 'creator',
    verification: 'unverified',
    featured: false,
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

/**
 * Local development has no admin console. Editor access is opt-in through an
 * environment list so the review workflow can be exercised without inventing a
 * role in the browser. Supabase roles are stored in `profiles.role`.
 */
const roleForEmail = (email: string): 'creator' | 'editor' => {
  const editors = (process.env.MOSPHER_EDITOR_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return editors.includes(normaliseEmail(email)) ? 'editor' : 'creator';
};

const findArticle = (database: LocalDatabase, articleId: string): LocalArticle => {
  const article = database.articles.find((entry) => entry.id === articleId);
  if (!article) throw new PublishingError('NOT_FOUND', 'That article no longer exists.');
  return article;
};

const requireEditorUser = (database: LocalDatabase, userId: string): LocalUser => {
  const user = database.users.find((entry) => entry.id === userId);
  if (!user) throw new PublishingError('UNAUTHENTICATED', 'Sign in to review publications.');
  if (user.role !== 'editor') {
    throw new PublishingError(
      'FORBIDDEN',
      'Only an editor can approve, reject or request changes to a publication.',
    );
  }
  return user;
};

const pushRevision = (
  article: LocalArticle,
  userId: string,
  note?: string,
): ArticleRevision => {
  const revision: ArticleRevision = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    createdBy: userId,
    ...(note ? { note } : {}),
    title: article.title,
    dek: article.dek,
    body: article.body,
    status: article.status,
    verification: article.verification,
  };
  article.revisions.push(revision);
  return revision;
};

const assertReadyForReview = (article: LocalArticle, stage: 'review' | 'publish' = 'review') => {
  const action = stage === 'publish' ? 'publishing' : 'submitting for review';
  if (article.sources.length < 2) {
    throw new PublishingError(
      'VALIDATION',
      `Attach at least two sources before ${action}.`,
      422,
      { sources: 'Two sources are required before editorial review.' },
    );
  }
  if (article.assets.length < 1) {
    throw new PublishingError(
      'VALIDATION',
      `Link at least one tracked asset before ${action}.`,
      422,
      { assets: 'One linked asset is required before editorial review.' },
    );
  }
  if (article.verification === 'corrected' && article.corrections.length === 0) {
    throw new PublishingError('VALIDATION', 'A corrected story needs a correction record.');
  }
  if (article.verification === 'retracted' && !article.retraction) {
    throw new PublishingError('VALIDATION', 'A retracted story needs a public reason.');
  }
};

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
      role: roleForEmail(normalisedEmail),
      verification: 'unverified',
      featured: false,
      createdAt: now,
      passwordSalt,
      passwordHash,
    };
    database.users.push(user);
    const token = issueSession(database, user.id);
    return { result: { profile: selfProfile(user), token }, commit: true };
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
    return { result: { profile: selfProfile(user), token }, commit: true };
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
    return { result: user ? selfProfile(user) : null };
  });
};

export const localUpdateProfile = async (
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
  return transact(async (database) => {
    const user = database.users.find((entry) => entry.id === userId);
    if (!user) throw new PublishingError('NOT_FOUND', 'Profile not found.');
    if (
      database.users.some(
        (entry) =>
          entry.id !== userId &&
          entry.username.toLowerCase() === input.username.toLowerCase(),
      )
    ) {
      throw new PublishingError('CONFLICT', 'That username is already taken.', 409, {
        username: 'That username is already taken.',
      });
    }
    user.displayName = input.displayName;
    user.username = input.username;
    user.bio = input.bio;
    user.expertise = input.expertise;
    user.location = input.location;
    user.websiteUrl = input.websiteUrl;
    user.twitterUrl = input.twitterUrl;
    user.telegramUrl = input.telegramUrl;
    user.otherUrl = input.otherUrl;
    user.avatarUrl = input.avatarUrl;
    user.updatedAt = new Date().toISOString();
    return { result: selfProfile(user), commit: true };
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
    return { result: selfProfile(user), commit: true };
  });

export const localUnlinkWallet = async (userId: string) =>
  transact(async (database) => {
    const user = database.users.find((entry) => entry.id === userId);
    if (!user) throw new PublishingError('NOT_FOUND', 'Profile not found.');
    delete user.walletAddress;
    delete user.walletVerifiedAt;
    return { result: selfProfile(user), commit: true };
  });

export const localListCreators = async () =>
  transact(async (database) => ({
    result: database.users
      .map((user) => publicProfile(user))
      .sort((left, right) => left.displayName.localeCompare(right.displayName)),
  }));

export const localGetCreatorByUsername = async (username: string) =>
  transact(async (database) => {
    const user = database.users.find(
      (entry) => entry.username.toLowerCase() === username.toLowerCase(),
    );
    if (!user) return { result: null };
    return { result: publicProfile(user) };
  });

export const localListPublishedByCreatorId = async (creatorId: string) =>
  transact(async (database) => ({
    result: database.articles
      .filter((article) => article.authorId === creatorId && article.status === 'published')
      .sort((left, right) => {
        const leftDate = new Date(left.publishedAt ?? left.createdAt).getTime();
        const rightDate = new Date(right.publishedAt ?? right.createdAt).getTime();
        return rightDate - leftDate;
      })
      .map((article) => withAuthor(database, article)),
  }));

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
      publicationType: input.publicationType ?? 'news_report',
      tags: input.tags ?? [],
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
      ...(input.featuredImageUrl ? { featuredImageUrl: input.featuredImageUrl } : {}),
      ...(input.seoTitle ? { seoTitle: input.seoTitle } : {}),
      ...(input.seoDescription ? { seoDescription: input.seoDescription } : {}),
      ...(input.authorNotes ? { authorNotes: input.authorNotes } : {}),
      corrections: [],
      revisions: [],
      reviews: [],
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

    if (article.status !== 'draft') {
      pushRevision(article, userId, 'Publication updated');
    }

    article.title = input.title;
    article.dek = input.dek;
    article.body = input.body;
    article.category = input.category;
    article.publicationType = input.publicationType ?? 'news_report';
    article.tags = input.tags ?? [];
    article.verification = input.verification;
    article.sources = normaliseSources(input.sources);
    article.assets = input.assets;
    if (input.eventSlug) article.eventSlug = input.eventSlug;
    else delete article.eventSlug;
    article.developing = input.developing;
    article.featured = input.featured;
    article.sponsored = input.sponsored;
    if (input.featuredImageUrl) article.featuredImageUrl = input.featuredImageUrl;
    else delete article.featuredImageUrl;
    if (input.seoTitle) article.seoTitle = input.seoTitle;
    else delete article.seoTitle;
    if (input.seoDescription) article.seoDescription = input.seoDescription;
    else delete article.seoDescription;
    if (input.authorNotes) article.authorNotes = input.authorNotes;
    else delete article.authorNotes;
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
    assertReadyForReview(article, 'publish');
    const now = new Date().toISOString();
    article.status = 'published';
    article.publishedAt = article.publishedAt ?? now;
    article.updatedAt = now;
    pushRevision(article, userId, 'Published');
    return { result: withAuthor(database, article), commit: true };
  });

export const localSubmitArticle = async (userId: string, articleId: string) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    if (article.status === 'published') {
      throw new PublishingError('VALIDATION', 'This publication is already live.');
    }
    if (article.status === 'pending_review') {
      throw new PublishingError('VALIDATION', 'This publication is already in the review queue.');
    }
    if (article.status === 'archived') {
      throw new PublishingError('VALIDATION', 'Restore the publication before submitting it.');
    }
    assertReadyForReview(article, 'review');
    const now = new Date().toISOString();
    article.status = 'pending_review';
    article.submittedAt = now;
    article.updatedAt = now;
    return { result: withAuthor(database, article), commit: true };
  });

export const localGetArticleForReview = async (articleId: string) =>
  transact(async (database) => {
    const article = findArticle(database, articleId);
    return { result: withAuthor(database, article) };
  });

export const localListPendingReview = async (reviewerId: string) =>
  transact(async (database) => {
    requireEditorUser(database, reviewerId);
    const articles = database.articles
      .filter((article) => article.status === 'pending_review')
      .sort(
        (left, right) =>
          new Date(left.submittedAt ?? left.updatedAt).getTime() -
          new Date(right.submittedAt ?? right.updatedAt).getTime(),
      )
      .map((article) => withAuthor(database, article));
    return { result: articles };
  });

export const localReviewArticle = async (
  reviewerId: string,
  articleId: string,
  decision: ReviewDecision,
  note: string,
) =>
  transact(async (database) => {
    const reviewer = requireEditorUser(database, reviewerId);
    const article = findArticle(database, articleId);
    if (article.authorId === reviewerId) {
      throw new PublishingError(
        'FORBIDDEN',
        'Editors cannot review their own publication.',
      );
    }
    if (article.status !== 'pending_review') {
      throw new PublishingError(
        'VALIDATION',
        'Only publications in the review queue can receive a decision.',
      );
    }

    const now = new Date().toISOString();
    const review: PublicationReview = {
      id: randomUUID(),
      publicationId: article.id,
      reviewerId,
      reviewerName: reviewer.displayName,
      decision,
      note,
      createdAt: now,
    };
    article.reviews.push(review);
    article.reviewNote = note;
    article.reviewedAt = now;
    article.reviewedBy = reviewerId;

    if (decision === 'approved') {
      assertReadyForReview(article, 'publish');
      article.status = 'published';
      article.publishedAt = article.publishedAt ?? now;
      pushRevision(article, reviewerId, 'Approved and published');
    } else if (decision === 'rejected') {
      article.status = 'rejected';
      pushRevision(article, reviewerId, 'Rejected by editorial review');
    } else {
      article.status = 'draft';
      pushRevision(article, reviewerId, 'Changes requested by editorial review');
    }
    article.updatedAt = now;
    return { result: withAuthor(database, article), commit: true };
  });

export const localArchiveArticle = async (userId: string, articleId: string) =>
  transact(async (database) => {
    const article = findArticle(database, articleId);
    const user = database.users.find((entry) => entry.id === userId);
    const isEditor = user?.role === 'editor';
    if (article.authorId !== userId && !isEditor) {
      throw new PublishingError('FORBIDDEN', 'You can only archive your own publications.');
    }
    if (article.status !== 'published' && article.status !== 'pending_review') {
      throw new PublishingError(
        'VALIDATION',
        'Only published or in-review publications can be archived.',
      );
    }
    const now = new Date().toISOString();
    article.status = 'archived';
    article.updatedAt = now;
    pushRevision(article, userId, 'Archived');
    return { result: withAuthor(database, article), commit: true };
  });

export const localDeleteArticle = async (userId: string, articleId: string) =>
  transact(async (database) => {
    const article = findOwned(database, articleId, userId);
    if (article.status !== 'draft' && article.status !== 'rejected') {
      throw new PublishingError(
        'VALIDATION',
        'Only drafts and rejected submissions can be deleted. Archive a published record instead.',
      );
    }
    database.articles = database.articles.filter((entry) => entry.id !== articleId);
    return { result: { id: articleId }, commit: true };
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
    pushRevision(article, userId, 'Correction recorded');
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
    pushRevision(article, userId, 'Retracted');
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
