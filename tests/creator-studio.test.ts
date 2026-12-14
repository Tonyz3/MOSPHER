import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PublishingError } from '@/lib/publishing/errors';
import { recordPublicationView } from '@/lib/publishing/analytics';
import {
  localArchiveArticle,
  localCreateArticle,
  localDeleteArticle,
  localGetCreatorByUsername,
  localListArticles,
  localListCreators,
  localListPendingReview,
  localReviewArticle,
  localSignUp,
  localSubmitArticle,
  localUpdateArticle,
  localUpdateProfile,
} from '@/lib/publishing/local-store';
import { getCreatorDirectory } from '@/lib/publishing/creators';
import { validateArticleInput, validateProfileInput } from '@/lib/publishing/validation';
import type { ArticleInput } from '@/lib/publishing/types';

const articlePayload = (overrides: Record<string, unknown> = {}) => ({
  title: 'Validator economics after the network upgrade',
  dek: 'A measured look at how the latest upgrade changes validator costs, rewards and operator behaviour across the network.',
  body: 'Validators are the backbone of the network. '.repeat(12),
  category: 'Solana',
  verification: 'verified',
  publicationType: 'analysis',
  tags: ['validators', 'Validators', ' economics ', '#solana'],
  sources: [
    { publisher: 'Network Foundation', title: 'Upgrade specification', url: 'https://example.org/spec' },
    { publisher: 'Validator Collective', title: 'Operator survey', url: 'https://example.org/survey' },
  ],
  assets: ['SOL'],
  featuredImageUrl: 'https://example.org/cover.png',
  seoTitle: 'Validator economics, measured',
  seoDescription: 'A measured look at validator costs and rewards after the upgrade.',
  authorNotes: 'Internal note: confirm the operator survey sample size before publishing.',
  ...overrides,
});

const articleInput = (overrides: Record<string, unknown> = {}): ArticleInput =>
  validateArticleInput(articlePayload(overrides));

const profilePayload = (overrides: Record<string, unknown> = {}) => ({
  displayName: 'Ada Ledger',
  username: 'adal',
  bio: 'Independent reporter covering Solana infrastructure and payments.',
  expertise: 'Solana · payments · policy',
  location: 'Lagos',
  websiteUrl: 'https://ada.example',
  twitterUrl: 'https://x.com/ada',
  telegramUrl: 'https://t.me/ada',
  otherUrl: 'https://ada.example/feed',
  avatarUrl: 'https://ada.example/avatar.png',
  ...overrides,
});

const expectPublishingError = (code: string) => (error: unknown) =>
  error instanceof PublishingError && error.code === code;

test('profile validation sanitises handles and rejects unsafe URLs', () => {
  const profile = validateProfileInput(profilePayload({ username: '  Ada_Ledger  ' }));
  assert.equal(profile.username, 'ada_ledger');
  assert.equal(profile.expertise, 'Solana · payments · policy');
  assert.equal(profile.websiteUrl, 'https://ada.example/');

  assert.throws(
    () => validateProfileInput(profilePayload({ username: 'a' })),
    (error: unknown) =>
      error instanceof PublishingError &&
      error.status === 422 &&
      Boolean(error.fields?.username),
  );

  assert.throws(
    () => validateProfileInput(profilePayload({ websiteUrl: 'javascript:alert(1)' })),
    (error: unknown) =>
      error instanceof PublishingError && Boolean(error.fields?.websiteUrl),
  );

  assert.throws(
    () => validateProfileInput(profilePayload({ avatarUrl: 'data:image/png;base64,AAAA' })),
    (error: unknown) =>
      error instanceof PublishingError && Boolean(error.fields?.avatarUrl),
  );
});

test('publication validation keeps metadata bounded and normalises tags', () => {
  const input = articleInput();
  assert.equal(input.publicationType, 'analysis');
  assert.deepEqual(input.tags, ['validators', 'economics', 'solana']);
  assert.equal(input.featuredImageUrl, 'https://example.org/cover.png');
  assert.equal(input.sources.length, 2);

  assert.throws(
    () => validateArticleInput(articlePayload({ publicationType: 'manifesto' })),
    (error: unknown) =>
      error instanceof PublishingError && Boolean(error.fields?.publicationType),
  );

  assert.throws(
    () => validateArticleInput(articlePayload({ seoTitle: 'x'.repeat(71) })),
    (error: unknown) =>
      error instanceof PublishingError && Boolean(error.fields?.seoTitle),
  );
});

test('studio workflow enforces ownership, review and revision history', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mospher-studio-'));
  const previousData = process.env.MOSPHER_DATA_DIR;
  const previousEditors = process.env.MOSPHER_EDITOR_EMAILS;
  const previousSalt = process.env.MOSPHER_VIEW_SALT;
  process.env.MOSPHER_DATA_DIR = directory;
  process.env.MOSPHER_EDITOR_EMAILS = 'editor@example.com';
  process.env.MOSPHER_VIEW_SALT = 'test-view-salt';

  try {
    const creatorA = await localSignUp('Ada Ledger', 'ada@example.com', 'correct horse battery');
    const creatorB = await localSignUp('Bo Byline', 'bo@example.com', 'correct horse battery');
    const editor = await localSignUp('Ed Editor', 'editor@example.com', 'correct horse battery');

    const updatedProfile = await localUpdateProfile(
      creatorA.profile.id,
      validateProfileInput(profilePayload({ username: 'ada_ledger' })),
    );
    assert.equal(updatedProfile.expertise, 'Solana · payments · policy');
    assert.equal(updatedProfile.websiteUrl, 'https://ada.example/');

    await assert.rejects(
      () =>
        localUpdateProfile(
          creatorB.profile.id,
          validateProfileInput(profilePayload({ username: 'ada_ledger' })),
        ),
      expectPublishingError('CONFLICT'),
    );

    const byUsername = await localGetCreatorByUsername('ada_ledger');
    assert.equal(byUsername?.displayName, 'Ada Ledger');
    assert.equal(byUsername?.email, undefined);
    assert.equal(byUsername?.walletAddress, undefined);
    assert.equal(creatorA.profile.email, 'ada@example.com');
    const creators = await localListCreators();
    const ada = creators.find((entry) => entry.id === creatorA.profile.id);
    assert.equal(ada?.displayName, 'Ada Ledger');
    assert.equal(ada?.email, undefined, 'public directory must not expose email');
    assert.equal(ada?.walletAddress, undefined, 'public directory must not expose wallet');

    const draft = await localCreateArticle(creatorA.profile.id, articleInput());
    assert.equal(draft.status, 'draft');
    assert.equal(draft.author.id, creatorA.profile.id);
    assert.equal(draft.tags.length, 3);

    await assert.rejects(
      () => localUpdateArticle(creatorB.profile.id, draft.id, articleInput({ title: 'A stolen story title that should never save' })),
      expectPublishingError('FORBIDDEN'),
    );

    await assert.rejects(
      () => localReviewArticle(editor.profile.id, draft.id, 'approved', 'Looks good.'),
      expectPublishingError('VALIDATION'),
    );

    const submitted = await localSubmitArticle(creatorA.profile.id, draft.id);
    assert.equal(submitted.status, 'pending_review');
    assert.ok(submitted.submittedAt);

    const queue = await localListPendingReview(editor.profile.id);
    assert.equal(queue.length, 1);
    await assert.rejects(
      () => localListPendingReview(creatorA.profile.id),
      expectPublishingError('FORBIDDEN'),
    );

    const approved = await localReviewArticle(
      editor.profile.id,
      draft.id,
      'approved',
      'Sources check out.',
    );
    assert.equal(approved.status, 'published');
    assert.equal(approved.reviews.length, 1);
    assert.equal(approved.reviews[0]?.decision, 'approved');
    assert.ok(approved.revisions.length >= 1);

    // Editing a published publication preserves the prior snapshot.
    const revisionsBefore = approved.revisions.length;
    const edited = await localUpdateArticle(
      creatorA.profile.id,
      draft.id,
      articleInput({ body: `${articlePayload().body} A later, dated clarification.` }),
    );
    assert.equal(edited.status, 'published');
    assert.equal(edited.revisions.length, revisionsBefore + 1);
    assert.equal(edited.revisions[edited.revisions.length - 1]?.status, 'published');

    await assert.rejects(
      () => localDeleteArticle(creatorA.profile.id, draft.id),
      expectPublishingError('VALIDATION'),
    );

    const directoryEntries = await getCreatorDirectory();
    const persisted = directoryEntries.find((entry) => entry.username === 'ada_ledger');
    assert.ok(persisted);
    assert.equal(persisted?.publishedCount, 1);
    assert.equal(persisted?.expertise, 'Solana · payments · policy');
    // The public creator projection never carries the account email.
    assert.equal('email' in (persisted ?? {}), false);
    // Fixture creators are clearly labelled and never verified by default.
    const fixture = directoryEntries.find((entry) => entry.source === 'fixture');
    assert.ok(fixture);
    assert.equal(fixture?.verification, 'unverified');

    // A separate draft can be deleted without touching the published record.
    const throwaway = await localCreateArticle(
      creatorA.profile.id,
      articleInput({ title: 'A separate draft that will be discarded' }),
    );
    await localDeleteArticle(creatorA.profile.id, throwaway.id);
    const remaining = await localListArticles(creatorA.profile.id);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0]?.id, draft.id);

    const archived = await localArchiveArticle(creatorA.profile.id, draft.id);
    assert.equal(archived.status, 'archived');

    // View tracking: one counted read, a duplicate, and an ignored bot.
    const request = (userAgent: string, ip: string) =>
      new Request('https://mospher.example/api/publications/slug/view', {
        method: 'POST',
        headers: { 'user-agent': userAgent, 'x-forwarded-for': ip },
      });
    const first = await recordPublicationView(
      { id: draft.id, slug: draft.slug },
      request('Mozilla/5.0 (Macintosh) AppleWebKit/537.36', '203.0.113.9'),
    );
    assert.deepEqual(first, { counted: true, reason: 'recorded' });
    const duplicate = await recordPublicationView(
      { id: draft.id, slug: draft.slug },
      request('Mozilla/5.0 (Macintosh) AppleWebKit/537.36', '203.0.113.9'),
    );
    assert.deepEqual(duplicate, { counted: false, reason: 'duplicate' });
    const bot = await recordPublicationView(
      { id: draft.id, slug: draft.slug },
      request('Googlebot/2.1', '203.0.113.10'),
    );
    assert.deepEqual(bot, { counted: false, reason: 'automated' });

    const views = JSON.parse(await readFile(path.join(directory, 'views.json'), 'utf8')) as {
      views: { publicationId: string; visitorHash: string }[];
    };
    assert.equal(views.views.length, 1);
    assert.equal(views.views[0]?.publicationId, draft.id);
    assert.equal(views.views[0]?.visitorHash.length, 64);

    // Self-review is rejected even for an editor who authored the piece.
    const own = await localCreateArticle(editor.profile.id, articleInput({ title: 'An editor writes a story too' }));
    await localSubmitArticle(editor.profile.id, own.id);
    await assert.rejects(
      () => localReviewArticle(editor.profile.id, own.id, 'approved', 'Approving my own work.'),
      expectPublishingError('FORBIDDEN'),
    );
  } finally {
    if (previousData === undefined) delete process.env.MOSPHER_DATA_DIR;
    else process.env.MOSPHER_DATA_DIR = previousData;
    if (previousEditors === undefined) delete process.env.MOSPHER_EDITOR_EMAILS;
    else process.env.MOSPHER_EDITOR_EMAILS = previousEditors;
    if (previousSalt === undefined) delete process.env.MOSPHER_VIEW_SALT;
    else process.env.MOSPHER_VIEW_SALT = previousSalt;
    await rm(directory, { recursive: true, force: true });
  }
});
