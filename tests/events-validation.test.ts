import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PublishingError } from '@/lib/publishing/errors';
import { validateEventInput, validateTimelineInput } from '@/lib/events/validation';

const baseEvent = {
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
};

const expectValidation = (payload: unknown) => {
  assert.throws(
    () => validateEventInput(payload),
    (error: unknown) =>
      error instanceof PublishingError && error.code === 'VALIDATION' && error.status === 422,
  );
};

test('event input is normalised and completed events keep a closing date', () => {
  const input = validateEventInput({
    ...baseEvent,
    title: '  Validator economics after the network upgrade  ',
    state: 'completed',
    closedAt: '2026-12-03T09:00:00.000Z',
    assets: ['sol', 'SOL', 'BTC'],
    relatedSlugs: ['Validator Economics After The Latest Network Upgrade'],
  });

  assert.equal(input.title, 'Validator economics after the network upgrade');
  assert.equal(input.state, 'completed');
  assert.equal(input.closedAt, '2026-12-03T09:00:00.000Z');
  assert.deepEqual(input.assets, ['SOL', 'BTC']);
  assert.deepEqual(input.relatedSlugs, ['validator-economics-after-the-latest-network-upgrade']);
  assert.equal(input.timeline.length, 1);
});

test('event input rejects invalid lifecycle, verification and desk values', () => {
  expectValidation({ ...baseEvent, state: 'paused' });
  expectValidation({ ...baseEvent, verification: 'confirmed' });
  expectValidation({ ...baseEvent, category: 'All' });
});

test('completed events require a closing date that follows the opening date', () => {
  expectValidation({ ...baseEvent, state: 'completed' });
  expectValidation({
    ...baseEvent,
    state: 'completed',
    closedAt: '2026-11-30T09:00:00.000Z',
  });
});

test('event input rejects unsupported assets and overlong timelines', () => {
  expectValidation({ ...baseEvent, assets: ['SOL', 'NOTREAL'] });
  expectValidation({
    ...baseEvent,
    assets: ['SOL', 'BTC', 'ETH', 'DOGE', 'BNB', 'JUP', 'PYTH', 'RAY', 'JTO'],
  });
  expectValidation({
    ...baseEvent,
    timeline: Array.from({ length: 41 }, (_, index) => ({
      at: `2026-12-01T09:${String(index % 60).padStart(2, '0')}:00.000Z`,
      kind: 'update',
      title: `Update ${index}`,
    })),
  });
});

test('event input rejects malformed timeline entries', () => {
  expectValidation({
    ...baseEvent,
    timeline: [{ at: 'not-a-date', kind: 'invented', title: 'x' }],
  });
});

test('timeline validation accepts a correction and rejects an invalid kind', () => {
  const entry = validateTimelineInput({
    at: '2026-12-03T12:00:00.000Z',
    kind: 'correction',
    title: 'Opening time corrected',
    note: 'The record opened one hour later than first stated.',
    publicationSlug: 'validator-economics-after-the-latest-network-upgrade',
  });
  assert.equal(entry.kind, 'correction');
  assert.equal(entry.publicationSlug, 'validator-economics-after-the-latest-network-upgrade');

  assert.throws(
    () =>
      validateTimelineInput({
        at: '2026-12-03T12:00:00.000Z',
        kind: 'rumour',
        title: 'Not a valid kind',
      }),
    (error: unknown) => error instanceof PublishingError && error.status === 422,
  );
});
