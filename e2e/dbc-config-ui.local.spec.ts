import { ed25519 } from '@noble/curves/ed25519';
import { expect, test, type Page } from '@playwright/test';
import { encodeBase58 } from '../lib/solana/base58';
import { E2E_PASSWORD, signIn, signUp, uniqueEmail } from './helpers';

/**
 * Creator Studio PoolConfig UI against the labelled local backend.
 *
 * The wallets here are scripted: they return public addresses, an opaque
 * signature and event callbacks, and deliberately refuse to send. These tests
 * prove the browser state machine and the authorisation boundary. They do NOT
 * prove that a real wallet extension approves a real transaction.
 */

test.skip(
  Boolean(process.env.E2E_BASE_URL),
  'Local DBC configuration UX checks only run when Playwright owns the server.',
);

test.describe.configure({ mode: 'serial' });

const DBC_ADMIN_EMAIL = 'e2e-dbc-admin@mospher.test';
const KNOWN_ADDRESS = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
/** A canonical 64-byte base58 signature that is not expected to exist on-chain. */
const UNKNOWN_SIGNATURE =
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

const randomAddress = () => encodeBase58(ed25519.getPublicKey(ed25519.utils.randomPrivateKey()));

type MockOptions = {
  reject?: boolean;
  chain?: string;
  preConnected?: boolean;
};

const installMockWallet = async (
  page: Page,
  address: string,
  options: MockOptions = {},
) => {
  await page.addInitScript(
    ({ address, chain, reject, preConnected }) => {
      const scope = window as unknown as {
        phantom: unknown;
        __walletSendCalls: string[];
      };
      scope.__walletSendCalls = [];
      const publicKey = { toBase58: () => address };
      const provider = {
        isPhantom: true,
        publicKey: preConnected ? publicKey : null,
        ...(chain ? { chain } : {}),
        async connect() {
          if (reject) {
            const error = new Error('User rejected the request.');
            (error as Error & { code?: number }).code = 4001;
            throw error;
          }
          provider.publicKey = publicKey;
          return { publicKey };
        },
        async disconnect() {
          provider.publicKey = null;
        },
        async signMessage() {
          return { signature: new Uint8Array(64) };
        },
        async signAndSendTransaction() {
          scope.__walletSendCalls.push('unexpected-send');
          throw new Error('This test wallet must never send a transaction.');
        },
        on() {},
        off() {},
      };
      scope.phantom = { solana: provider };
    },
    {
      address,
      chain: options.chain ?? null,
      reject: options.reject ?? false,
      preConnected: options.preConnected ?? false,
    },
  );
};

/**
 * A mock provider holding a real Ed25519 keypair. Signing happens in the
 * Playwright process, so the server verifies a real ownership signature without
 * any private key reaching the page. It also refuses to send transactions.
 */
const installSigningWallet = async (page: Page): Promise<string> => {
  const privateKey = ed25519.utils.randomPrivateKey();
  const address = encodeBase58(ed25519.getPublicKey(privateKey));

  await page.exposeFunction('__mospherSign', (bytes: number[]) =>
    encodeBase58(ed25519.sign(Uint8Array.from(bytes), privateKey)),
  );

  await page.addInitScript(
    ({ walletAddress }) => {
      const scope = window as unknown as {
        phantom: unknown;
        __walletSendCalls: string[];
        __mospherSign(input: number[]): Promise<string>;
      };
      scope.__walletSendCalls = [];
      const publicKey = { toBase58: () => walletAddress };
      const provider = {
        isPhantom: true,
        publicKey,
        async connect() {
          return { publicKey };
        },
        async disconnect() {},
        async signMessage(message: Uint8Array) {
          const signature = await scope.__mospherSign(Array.from(message));
          return { signature };
        },
        async signAndSendTransaction() {
          scope.__walletSendCalls.push('unexpected-send');
          throw new Error('This test wallet must never send a transaction.');
        },
        on() {},
        off() {},
      };
      scope.phantom = { solana: provider };
    },
    { walletAddress: address },
  );

  return address;
};

const connectHeaderWallet = async (page: Page) => {
  const connect = page.getByRole('button', { name: 'Connect wallet' }).first();
  if (await connect.isVisible().catch(() => false)) {
    await connect.click();
    const dialog = page.getByRole('dialog', { name: 'Wallet' });
    const inDialog = dialog.getByRole('button', { name: 'Connect Phantom' });
    const target = (await inDialog.count()) > 0 ? inDialog.first() : page
      .locator('#main')
      .getByRole('button', { name: 'Connect Phantom' });
    await target.click();
  }
};

test('an anonymous visitor cannot open the workspace or call the configuration API', async ({
  page,
  request,
}) => {
  await page.goto('/studio/tokens');
  await expect(page).toHaveURL(/\/login/);

  expect(
    (await request.post('/api/solana/dbc/config/prepare', { data: {} })).status(),
  ).toBe(401);
  expect(
    (await request.post('/api/solana/dbc/config/confirm', { data: {} })).status(),
  ).toBe(401);
});

test('an ordinary creator gets a disabled Prepare control that explains the administrator requirement', async ({
  page,
}) => {
  await signUp(page, { name: 'DBC Ordinary Creator', email: uniqueEmail('dbc-creator') });

  const denied = await page.request.post('/api/solana/dbc/config/prepare', {
    data: { payer: randomAddress(), config: randomAddress() },
  });
  expect(denied.status()).toBe(403);
  expect((await denied.json()).error).toMatch(/editor|administrator/i);

  await page.goto('/studio/tokens');
  const setup = page.locator('section', { hasText: 'Meteora PoolConfig setup' });
  await expect(setup).toBeVisible();

  const prepare = page.getByRole('button', { name: /Prepare config transaction/i });
  await expect(prepare).toBeDisabled();
  await expect(page.locator('#config-prepare-reason')).toContainText(/administrator/i);

  const launch = page.getByRole('button', { name: /launch locked/i });
  await expect(launch).toBeDisabled();
  await expect(page.getByText('Creator fee terms')).toBeVisible();

  // Partner fees remain unreadable and are clearly labelled as such.
  const partner = page.locator('section', { hasText: 'MOSPHER partner fees' });
  await expect(partner.getByText('Fee-claimer wallet only')).toBeVisible();
  await expect(
    partner.getByText(/Partner fees become readable once the MOSPHER PoolConfig exists/i),
  ).toBeVisible();
});

test('a connected wallet does not grant a non-administrator the Prepare action', async ({
  page,
}) => {
  await signUp(page, { name: 'DBC Connected Creator', email: uniqueEmail('dbc-connected') });
  await installMockWallet(page, KNOWN_ADDRESS);
  await page.goto('/studio/tokens');

  await connectHeaderWallet(page);
  await expect(page.getByText('4zMM…ncDU').first()).toBeVisible();

  const prepare = page.getByRole('button', { name: /Prepare config transaction/i });
  await expect(prepare).toBeDisabled();
  await expect(page.locator('#config-prepare-reason')).toContainText(/administrator/i);
});

test('an authorised editor with a mainnet wallet sees a network-specific disabled reason', async ({
  page,
}) => {
  await signUp(page, { name: 'DBC Admin', email: DBC_ADMIN_EMAIL });
  await installMockWallet(page, KNOWN_ADDRESS, { chain: 'solana:mainnet' });
  await page.goto('/studio/tokens');

  await connectHeaderWallet(page);

  const prepare = page.getByRole('button', { name: /Prepare config transaction/i });
  await expect(prepare).toBeDisabled();
  await expect(page.locator('#config-prepare-reason')).toContainText(/Devnet/i);
});

test('a linked administrator wallet enables Prepare, enforces the profile match and never auto-sends', async ({
  page,
}) => {
  await signIn(page, DBC_ADMIN_EMAIL, E2E_PASSWORD);
  const walletAddress = await installSigningWallet(page);

  await page.goto('/studio/profile');
  await connectHeaderWallet(page);
  await page.getByRole('button', { name: 'Sign to link this wallet' }).click();
  await expect(page.getByText('This wallet is linked')).toBeVisible();

  await page.goto('/studio/tokens');
  await connectHeaderWallet(page);
  await expect(page.getByText('Connected wallet', { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText('Linked payout wallet').locator('xpath=..')).toContainText(
    walletAddress.slice(0, 4),
  );

  const prepare = page.getByRole('button', { name: /Prepare config transaction/i });
  await expect(prepare).toBeEnabled({ timeout: 30_000 });
  await expect(page.locator('#config-prepare-reason')).toHaveCount(0);
  await expect(page.getByText('Linked payout wallet')).toBeVisible();

  // A different payer is refused before any transaction is built.
  const mismatch = await page.request.post('/api/solana/dbc/config/prepare', {
    data: { payer: randomAddress(), config: randomAddress() },
  });
  expect(mismatch.status()).toBe(403);
  expect((await mismatch.json()).error).toMatch(/does not match the payout wallet/i);

  // The linked wallet is authorised. It is unfunded, so preparation either
  // builds an unsigned transaction, reports the exact lamport shortfall, or
  // fails upstream if the public Devnet RPC is unreachable. None of those is an
  // authorisation failure, and none may ever auto-send.
  const ownConfig = randomAddress();
  const own = await page.request.post('/api/solana/dbc/config/prepare', {
    data: { payer: walletAddress, config: ownConfig },
  });
  const ownStatus = own.status();
  const ownBody = (await own.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    transaction?: string;
    config?: string;
    requiredSigners?: string[];
  };
  expect(ownStatus, `prepare returned ${ownStatus}: ${JSON.stringify(ownBody)}`).not.toBe(403);
  if (ownStatus === 200) {
    expect(ownBody.transaction).toBeTruthy();
    expect(ownBody.config).toBe(ownConfig);
    expect(ownBody.requiredSigners?.join(' ')).toMatch(/payer/);
    expect(ownBody.requiredSigners?.join(' ')).toMatch(/config keypair/);
  } else if (ownStatus === 422) {
    expect(ownBody.error).toMatch(/lamports|SOL/i);
  } else {
    // Rate limiting or a transient public-RPC outage: no transaction was built.
    expect([429, 500, 503]).toContain(ownStatus);
    if (ownStatus !== 429) expect(ownBody.code).toBe('UPSTREAM');
  }

  // Confirmation requires a well-formed signature; a bad one never verifies.
  const badSignature = await page.request.post('/api/solana/dbc/config/confirm', {
    data: { signature: 'not-a-signature', config: ownConfig, payer: walletAddress },
  });
  expect(badSignature.status()).toBe(422);

  // Clicking Prepare only asks the server for data. No wallet send may occur.
  await prepare.click();
  await expect(
    page.getByText(/Reviewed transaction|lamports|Could not prepare/i).first(),
  ).toBeVisible({ timeout: 45_000 });
  expect(await page.evaluate(() => (window as unknown as { __walletSendCalls: string[] }).__walletSendCalls)).toEqual([]);

  // Confirmation is independent of the signature: an unknown one can never be
  // reported as verified, even when the RPC cannot be reached at all.
  const unknown = await page.request.post('/api/solana/dbc/config/confirm', {
    data: { signature: UNKNOWN_SIGNATURE, config: ownConfig, payer: walletAddress },
  });
  const unknownBody = (await unknown.json().catch(() => ({}))) as {
    state?: string;
    code?: string;
  };
  if (unknown.status() === 200) {
    expect(['pending', 'failed']).toContain(unknownBody.state);
    expect(unknownBody.state).not.toBe('verified');
  } else {
    expect([429, 500, 503]).toContain(unknown.status());
    if (unknown.status() !== 429) expect(unknownBody.code).toBe('UPSTREAM');
  }
});

test('the workspace remains usable on a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page, { name: 'DBC Mobile Creator', email: uniqueEmail('dbc-mobile') });
  await page.goto('/studio/tokens');

  await expect(
    page.getByRole('heading', { name: 'Creator tokens and on-chain fees.' }),
  ).toBeVisible();
  await expect(page.locator('section', { hasText: 'Meteora PoolConfig setup' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Prepare config transaction/i })).toBeDisabled();
});
