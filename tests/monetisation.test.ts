import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PublishingError } from '@/lib/publishing/errors';
import { expectedGenesisHash, solanaUsdcMint } from '@/lib/solana/config';
import { isSignatureString } from '@/lib/solana/base58';
import { MEMO_PROGRAM_ADDRESS, assertLandedPayment } from '@/lib/solana/verification';
import type { ParsedTransaction } from '@/lib/solana/rpc';
import type { PaymentIntent } from '@/lib/solana/types';
import {
  campaignIsActive,
  defaultServices,
  effectiveCampaignStatus,
  placementLabels,
  servicePriceFor,
} from '@/lib/monetisation/config';
import { applySponsorship, sponsoredFirst } from '@/lib/monetisation/public';
import { buildCampaignDecision } from '@/lib/monetisation/campaigns';
import {
  validateCampaignRequest,
  validateServiceInput,
} from '@/lib/monetisation/validation';
import {
  localCreateCampaign,
  localGetCampaignForCreator,
  localListCampaignsByCreator,
} from '@/lib/monetisation/local-store';
import { canAdministerMonetisation } from '@/lib/publishing/auth';
import { assertGenesisHash } from '@/lib/solana/config';
import { stories } from '@/lib/content/stories';
import type { PublishingProfile } from '@/lib/publishing/types';
import type { SponsorshipCampaign } from '@/lib/monetisation/types';

const createdAt = '2026-12-03T10:00:00.000Z';
const expiresAt = '2026-12-03T10:30:00.000Z';
const reference = 'campaignref123456';
const signature = 'campaignsignature123';
const blockTime = Math.floor(new Date('2026-12-03T10:05:00.000Z').getTime() / 1000);

const campaignIntent = (overrides: Partial<PaymentIntent> = {}): PaymentIntent => ({
  id: 'intent-campaign-1',
  articleId: 'article-1',
  creatorId: 'creator-1',
  purpose: 'featured_placement',
  campaignId: 'campaign-1',
  serviceKey: 'featured_homepage',
  asset: 'SOL',
  amount: '0.25',
  amountBaseUnits: '250000000',
  decimals: 9,
  cluster: 'devnet',
  reference,
  walletAddress: 'payer-wallet',
  treasuryAddress: 'treasury-wallet',
  memo: `mospher:featured_placement:intent-campaign-1:${reference}`,
  status: 'pending',
  createdAt,
  expiresAt,
  ...overrides,
});

const memoInstruction = {
  programId: MEMO_PROGRAM_ADDRESS,
  parsed: `mospher:featured_placement:intent-campaign-1:${reference}`,
};

const solTransaction = (overrides: Partial<ParsedTransaction> = {}): ParsedTransaction => ({
  blockTime,
  slot: 1,
  meta: {
    err: null,
    fee: 5000,
    preBalances: [1_000_000_000, 0],
    postBalances: [749_995_000, 250_000_000],
    preTokenBalances: [],
    postTokenBalances: [],
    logMessages: [],
  },
  transaction: {
    signatures: [signature],
    message: {
      accountKeys: [
        { pubkey: 'payer-wallet', signer: true, writable: true },
        { pubkey: 'treasury-wallet', signer: false, writable: true },
      ],
      instructions: [memoInstruction],
    },
  },
  ...overrides,
});

const usdcTransaction = (received: number, mint = solanaUsdcMint()): ParsedTransaction =>
  solTransaction({
    meta: {
      err: null,
      fee: 5000,
      preBalances: [1_000_000_000, 0, 0],
      postBalances: [999_995_000, 0, 0],
      preTokenBalances: [
        { accountIndex: 2, mint, owner: 'treasury-wallet', uiTokenAmount: { amount: '0', decimals: 6 } },
      ],
      postTokenBalances: [
        {
          accountIndex: 2,
          mint,
          owner: 'treasury-wallet',
          uiTokenAmount: { amount: String(received), decimals: 6 },
        },
      ],
      logMessages: [],
    },
  });

const rejectsPayment = (run: () => void) =>
  assert.throws(
    run,
    (error: unknown) => error instanceof PublishingError && error.code === 'VALIDATION',
  );

const withEnv = async (values: Record<string, string | undefined>, run: () => Promise<void> | void) => {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await run();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};

test('the service catalogue carries configurable SOL and USDC prices', () => {
  const services = defaultServices();
  const publication = services.find((service) => service.key === 'publication_fee');
  assert.ok(publication);
  assert.equal(publication.purpose, 'publication_fee');
  assert.ok(publication.prices.length >= 2);
  const sol = servicePriceFor(publication, 'SOL');
  const usdc = servicePriceFor(publication, 'USDC');
  assert.ok(sol && Number(sol.amount) > 0);
  assert.ok(usdc && Number(usdc.amount) > 0);

  const homepage = services.find((service) => service.key === 'featured_homepage');
  assert.ok(homepage);
  assert.equal(homepage.placement, 'homepage_featured');
  assert.equal(placementLabels.homepage_featured, 'Homepage featured');
});

test('service price validation rejects zero, negative and over-precise amounts', () => {
  const existing = defaultServices().find((service) => service.key === 'featured_newsroom')!;
  const base = {
    name: existing.name,
    description: existing.description,
    enabled: true,
    mandatory: false,
    publicationTypes: existing.publicationTypes,
  };

  assert.throws(
    () => validateServiceInput({ ...base, prices: [{ asset: 'SOL', amount: '0' }] }, existing),
    (error: unknown) => error instanceof PublishingError && error.code === 'VALIDATION',
  );
  assert.throws(
    () =>
      validateServiceInput(
        { ...base, prices: [{ asset: 'USDC', amount: '1.1234567' }] },
        existing,
      ),
    (error: unknown) => error instanceof PublishingError && error.code === 'VALIDATION',
  );
  assert.throws(
    () =>
      validateServiceInput(
        { ...base, prices: [{ asset: 'USDC', amount: '1.123456' }], durationDays: 0 },
        existing,
      ),
    (error: unknown) => error instanceof PublishingError && error.code === 'VALIDATION',
  );

  const valid = validateServiceInput(
    {
      ...base,
      prices: [
        { asset: 'SOL', amount: '0.2' },
        { asset: 'USDC', amount: '20.50' },
      ],
      durationDays: 14,
    },
    existing,
  );
  assert.equal(valid.prices.find((price) => price.asset === 'USDC')?.amount, '20.50');
  assert.equal(valid.durationDays, 14);
});

test('campaign requests reject unknown placements and assets', () => {
  assert.throws(
    () =>
      validateCampaignRequest({
        publicationId: 'publication-1',
        placement: 'somewhere_else',
        asset: 'SOL',
      }),
    (error: unknown) => error instanceof PublishingError && error.code === 'VALIDATION',
  );
  assert.throws(
    () =>
      validateCampaignRequest({
        publicationId: 'publication-1',
        placement: 'homepage_featured',
        asset: 'BONK',
      }),
    (error: unknown) => error instanceof PublishingError && error.code === 'VALIDATION',
  );
  const valid = validateCampaignRequest({
    publicationId: 'publication-1',
    placement: 'homepage_featured',
    asset: 'USDC',
  });
  assert.equal(valid.asset, 'USDC');
});

test('campaign approval and rejection are editorial decisions, not payment receipts', () => {
  const at = new Date('2026-12-04T09:00:00.000Z');
  const approved = buildCampaignDecision({ durationDays: 7 }, 'approved', '', 'editor-1', at);
  assert.equal(approved.status, 'active');
  assert.equal(approved.approvedBy, 'editor-1');
  assert.equal(
    new Date(approved.endAt!).getTime() - new Date(approved.startAt!).getTime(),
    7 * 24 * 60 * 60 * 1000,
  );

  assert.throws(
    () => buildCampaignDecision({ durationDays: 7 }, 'rejected', 'no', 'editor-1', at),
    (error: unknown) => error instanceof PublishingError && error.code === 'VALIDATION',
  );
  const rejected = buildCampaignDecision(
    { durationDays: 7 },
    'rejected',
    'The disclosure was insufficient.',
    'editor-1',
    at,
  );
  assert.equal(rejected.status, 'rejected');
  assert.match(rejected.rejectionReason ?? '', /disclosure/);
  assert.equal(rejected.startAt, undefined);
});

test('a campaign is visible only inside its paid window and expiry is automatic', () => {
  const campaign = {
    status: 'active' as const,
    startAt: '2026-12-04T00:00:00.000Z',
    endAt: '2026-12-11T00:00:00.000Z',
  };
  assert.equal(campaignIsActive(campaign, new Date('2026-12-05T00:00:00.000Z')), true);
  assert.equal(campaignIsActive(campaign, new Date('2026-12-03T23:59:59.000Z')), false);
  assert.equal(campaignIsActive(campaign, new Date('2026-12-11T00:00:00.000Z')), false);
  assert.equal(
    effectiveCampaignStatus(campaign, new Date('2026-12-12T00:00:00.000Z')),
    'completed',
  );

  const story = { ...stories[0], featured: false, sponsored: false };
  const active = applySponsorship(
    story,
    {
      id: 'campaign-1',
      placement: 'homepage_featured',
      status: 'active',
      startAt: '2020-01-01T00:00:00.000Z',
      endAt: '2099-01-01T00:00:00.000Z',
    } as SponsorshipCampaign,
  );
  assert.equal(active.sponsored, true);
  assert.equal(active.featured, true);
  assert.equal(active.sponsorshipPlacement, 'homepage_featured');

  const expired = applySponsorship(
    story,
    {
      id: 'campaign-1',
      placement: 'homepage_featured',
      status: 'active',
      startAt: '2026-11-01T00:00:00.000Z',
      endAt: '2026-11-08T00:00:00.000Z',
    } as SponsorshipCampaign,
  );
  assert.equal(expired.sponsored, false);
  assert.equal(expired.featured, false);
});

test('sponsored-first ordering keeps the paid label visible on newsroom lists', () => {
  const base = { ...stories[0], featured: false, sponsored: false };
  const promoted = applySponsorship(
    { ...base, slug: 'promoted-story', title: 'Promoted story' },
    {
      id: 'campaign-2',
      placement: 'newsroom_featured',
      status: 'active',
      startAt: '2020-01-01T00:00:00.000Z',
      endAt: '2099-01-01T00:00:00.000Z',
    } as SponsorshipCampaign,
  );
  const editorial = { ...base, slug: 'editorial-story', title: 'Editorial story' };
  const ordered = sponsoredFirst([editorial, promoted], 'newsroom_featured');
  assert.equal(ordered[0].slug, 'promoted-story');
  assert.equal(ordered[0].sponsored, true);
  assert.equal(ordered[1].slug, 'editorial-story');
});

test('creator campaign reads are scoped to the owner', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mospher-monetisation-'));
  const previous = {
    data: process.env.MOSPHER_DATA_DIR,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
  process.env.MOSPHER_DATA_DIR = directory;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const record = (id: string, creatorId: string): SponsorshipCampaign => ({
    id,
    publicationId: `publication-${creatorId}`,
    publicationSlug: `slug-${creatorId}`,
    publicationTitle: `Title ${creatorId}`,
    creatorId,
    placement: 'homepage_featured',
    serviceKey: 'featured_homepage',
    status: 'awaiting_payment',
    priceAmount: '0.25',
    priceAsset: 'SOL',
    priceBaseUnits: '250000000',
    durationDays: 7,
    createdAt,
    updatedAt: createdAt,
  });

  try {
    await localCreateCampaign(record('campaign-a', 'creator-a'));
    await localCreateCampaign(record('campaign-b', 'creator-b'));
    const mine = await localListCampaignsByCreator('creator-a');
    assert.equal(mine.length, 1);
    assert.equal(mine[0].id, 'campaign-a');
    assert.equal(await localGetCampaignForCreator('campaign-b', 'creator-a'), null);
    assert.equal((await localGetCampaignForCreator('campaign-a', 'creator-a'))?.id, 'campaign-a');
  } finally {
    for (const [key, value] of [
      ['MOSPHER_DATA_DIR', previous.data],
      ['NEXT_PUBLIC_SUPABASE_URL', previous.url],
      ['NEXT_PUBLIC_SUPABASE_ANON_KEY', previous.anon],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(directory, { recursive: true, force: true });
  }
});

test('monetisation administration is restricted to authorised editors', async () => {
  const profile = (role: 'creator' | 'editor', email: string): PublishingProfile =>
    ({
      id: `${role}-1`,
      email,
      username: role,
      displayName: role,
      role,
      bio: '',
      createdAt,
      updatedAt: createdAt,
    }) as PublishingProfile;

  await withEnv({ MOSPHER_ADMIN_EMAILS: undefined }, () => {
    assert.equal(canAdministerMonetisation(profile('creator', 'creator@example.com')), false);
    assert.equal(canAdministerMonetisation(profile('editor', 'editor@example.com')), true);
  });

  await withEnv({ MOSPHER_ADMIN_EMAILS: 'owner@example.com' }, () => {
    assert.equal(canAdministerMonetisation(profile('editor', 'editor@example.com')), false);
    assert.equal(canAdministerMonetisation(profile('editor', 'owner@example.com')), true);
    // Being allowlisted is never enough without the editor role, and a linked
    // wallet alone never grants administration either.
    assert.equal(canAdministerMonetisation(profile('creator', 'owner@example.com')), false);
    assert.equal(
      canAdministerMonetisation({
        ...profile('creator', 'owner@example.com'),
        walletAddress: 'Any4cS7sabQ7eHvi22pL4w2eT4Ps75mKLGyHNBG1AdbK',
      }),
      false,
    );
  });
});

test('mocked SOL and USDC campaign settlements verify only on exact facts', () => {
  assert.equal(isSignatureString('not-a-signature'), false);
  assert.doesNotThrow(() => assertLandedPayment(campaignIntent(), solTransaction(), signature));

  const usdcIntent = campaignIntent({
    asset: 'USDC',
    amount: '25',
    amountBaseUnits: '25000000',
    decimals: 6,
  });
  assert.doesNotThrow(() =>
    assertLandedPayment(usdcIntent, usdcTransaction(25_000_000), signature),
  );

  // Underpayment, wrong recipient, wrong asset/mint, wrong payer, expiry and a
  // failed transaction must all be rejected without writing a receipt.
  rejectsPayment(() =>
    assertLandedPayment(
      campaignIntent(),
      solTransaction({
        meta: {
          err: null,
          fee: 5000,
          preBalances: [1_000_000_000, 0],
          postBalances: [874_995_000, 125_000_000],
          preTokenBalances: [],
          postTokenBalances: [],
          logMessages: [],
        },
      }),
      signature,
    ),
  );
  rejectsPayment(() =>
    assertLandedPayment(
      campaignIntent(),
      solTransaction({
        transaction: {
          signatures: [signature],
          message: {
            accountKeys: [
              { pubkey: 'payer-wallet', signer: true, writable: true },
              { pubkey: 'another-wallet', signer: false, writable: true },
            ],
            instructions: [memoInstruction],
          },
        },
      }),
      signature,
    ),
  );
  rejectsPayment(() =>
    assertLandedPayment(campaignIntent(), usdcTransaction(25_000_000), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(usdcIntent, usdcTransaction(25_000_000, 'not-the-configured-mint'), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(campaignIntent(), solTransaction({ blockTime: blockTime + 7200 }), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(
      campaignIntent(),
      solTransaction({
        meta: {
          err: { InstructionError: [0, 'Custom'] },
          fee: 5000,
          preBalances: [1_000_000_000, 0],
          postBalances: [749_995_000, 250_000_000],
          preTokenBalances: [],
          postTokenBalances: [],
          logMessages: [],
        },
      }),
      signature,
    ),
  );
});

test('a campaign intent cannot be verified on the wrong cluster', () => {
  assert.doesNotThrow(() => assertGenesisHash(expectedGenesisHash('devnet'), 'devnet'));
  assert.throws(
    () => assertGenesisHash(expectedGenesisHash('mainnet-beta'), 'devnet'),
    (error: unknown) => error instanceof PublishingError && error.code === 'CONFIGURATION',
  );
});
