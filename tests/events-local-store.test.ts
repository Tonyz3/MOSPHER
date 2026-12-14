import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PublishingError } from '@/lib/publishing/errors';
import {
  localAppendEventTimeline,
  localAttachEventToken,
  localCreateEvent,
  localDetachEventToken,
  localGetEvent,
  localGetEventBySlug,
  localListEvents,
  localListEventsForUser,
  localUpdateEvent,
} from '@/lib/events/local-store';
import type { EventInput } from '@/lib/events/types';
import type { ArticleToken } from '@/lib/publishing/types';

const creatorA = { id: 'user-a', displayName: 'Desk A', username: 'deska' };

const eventInput = (overrides: Partial<EventInput> = {}): EventInput => ({
  title: 'Validator economics after the network upgrade',
  description:
    'A dated record of how the latest network upgrade changes validator costs, rewards and operator behaviour.',
  category: 'Solana',
  state: 'ongoing',
  verification: 'under_review',
  openedAt: '2026-12-01T09:00:00.000Z',
  assets: ['SOL'],
  relatedSlugs: ['validator-economics-after-the-latest-network-upgrade'],
  timeline: [
    {
      at: '2026-12-01T09:00:00.000Z',
      kind: 'original',
      title: 'Event opened',
      note: 'Baseline established.',
    },
  ],
  ...overrides,
});

const token = (index: number): ArticleToken => ({
  mint: `mint-${index}`,
  symbol: `M${index}`,
  decimals: 6,
  program: 'spl-token',
  metadataSource: 'mint-only',
  cluster: 'devnet',
  verifiedAt: '2026-12-03T12:00:00.000Z',
});

test('local event store persists, enforces ownership and keeps the timeline append-only', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mospher-events-'));
  const previous = process.env.MOSPHER_DATA_DIR;
  process.env.MOSPHER_DATA_DIR = directory;

  try {
    const event = await localCreateEvent('user-a', creatorA, eventInput());
    assert.equal(event.slug, 'validator-economics-after-the-network-upgrade');
    assert.equal(event.timeline.length, 1);
    assert.equal(event.creator.id, 'user-a');

    const listed = await localListEvents();
    assert.equal(listed.length, 1);
    assert.equal((await localListEventsForUser('user-a')).length, 1);
    assert.equal((await localListEventsForUser('user-b')).length, 0);

    const bySlug = await localGetEventBySlug(event.slug);
    assert.equal(bySlug?.id, event.id);

    await assert.rejects(
      () => localGetEvent('user-b', event.id),
      (error: unknown) => error instanceof PublishingError && error.code === 'FORBIDDEN',
    );
    await assert.rejects(
      () => localUpdateEvent('user-b', event.id, eventInput()),
      (error: unknown) => error instanceof PublishingError && error.code === 'FORBIDDEN',
    );

    const updated = await localUpdateEvent('user-a', event.id, {
      ...eventInput(),
      title: 'Validator economics after the network upgrade, revised',
      state: 'completed',
      closedAt: '2026-12-03T09:00:00.000Z',
      verification: 'verified',
      timeline: [
        { at: '2026-12-02T09:00:00.000Z', kind: 'update', title: 'Ignored update' },
        { at: '2026-12-03T09:00:00.000Z', kind: 'follow_up', title: 'Ignored follow-up' },
      ],
    });
    assert.equal(updated.title, 'Validator economics after the network upgrade, revised');
    assert.equal(updated.state, 'completed');
    assert.equal(updated.closedAt, '2026-12-03T09:00:00.000Z');
    // Updates never replace history; only the timeline endpoint appends.
    assert.equal(updated.timeline.length, 1);

    const corrected = await localAppendEventTimeline('user-a', event.id, {
      at: '2026-12-03T12:00:00.000Z',
      kind: 'correction',
      title: 'Opening time corrected',
      note: 'The event opened at 10:00 UTC, not 09:00 UTC.',
    });
    assert.equal(corrected.verification, 'corrected');
    assert.equal(corrected.timeline.length, 2);
    assert.equal(corrected.timeline[0]?.kind, 'correction');

    // A payload-only correction cannot smuggle a state change past the
    // append-only rule. The stored timeline must already contain the entry.
    const second = await localCreateEvent(
      'user-a',
      creatorA,
      eventInput({ title: 'A second event with no correction yet' }),
    );
    await assert.rejects(
      () =>
        localUpdateEvent('user-a', second.id, {
          ...eventInput({ title: 'A second event with no correction yet' }),
          verification: 'corrected',
          timeline: [
            {
              at: '2026-12-03T12:00:00.000Z',
              kind: 'correction',
              title: 'Payload-only correction',
            },
          ],
        }),
      (error: unknown) =>
        error instanceof PublishingError &&
        error.code === 'VALIDATION' &&
        error.status === 422,
    );

    const afterAppend = await localAppendEventTimeline('user-a', second.id, {
      at: '2026-12-03T12:00:00.000Z',
      kind: 'correction',
      title: 'Stored correction',
    });
    assert.equal(afterAppend.verification, 'corrected');
    const afterUpdate = await localUpdateEvent('user-a', second.id, {
      ...eventInput({ title: 'A second event with no correction yet' }),
      verification: 'corrected',
    });
    assert.equal(afterUpdate.verification, 'corrected');

    // A corrected event can only be created with a correction entry.
    await assert.rejects(
      () =>
        localCreateEvent(
          'user-a',
          creatorA,
          eventInput({ title: 'A corrected event without evidence', verification: 'corrected' }),
        ),
      (error: unknown) => error instanceof PublishingError && error.status === 422,
    );
    const correctedAtCreation = await localCreateEvent(
      'user-a',
      creatorA,
      eventInput({
        title: 'A corrected event with evidence',
        verification: 'corrected',
        timeline: [
          {
            at: '2026-12-03T12:00:00.000Z',
            kind: 'correction',
            title: 'Correction logged at creation',
          },
        ],
      }),
    );
    assert.equal(correctedAtCreation.verification, 'corrected');

    // Token links are capped at eight and can be removed.
    for (let index = 1; index <= 8; index += 1) {
      await localAttachEventToken('user-a', event.id, token(index));
    }
    await assert.rejects(
      () => localAttachEventToken('user-a', event.id, token(9)),
      (error: unknown) => error instanceof PublishingError && error.status === 422,
    );
    const afterDetach = await localDetachEventToken('user-a', event.id, 'mint-1');
    assert.equal(afterDetach.tokens.length, 7);
    const afterReattach = await localAttachEventToken('user-a', event.id, token(9));
    assert.equal(afterReattach.tokens.length, 8);

    // The document is on disk and can be re-read after the process restarts.
    const raw = JSON.parse(await readFile(path.join(directory, 'events.json'), 'utf8')) as {
      events: { slug: string; tokens: ArticleToken[] }[];
    };
    assert.equal(raw.events.length, 3);
    assert.equal(
      raw.events.find((entry) => entry.slug === event.slug)?.tokens.length,
      8,
    );
  } finally {
    if (previous === undefined) delete process.env.MOSPHER_DATA_DIR;
    else process.env.MOSPHER_DATA_DIR = previous;
    await rm(directory, { recursive: true, force: true });
  }
});
