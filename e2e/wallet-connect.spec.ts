import { ed25519 } from '@noble/curves/ed25519';
import { test, expect } from '@playwright/test';
import { encodeBase58 } from '../lib/solana/base58';
import { draftPayload, signUp, uniqueEmail } from './helpers';

/**
 * Wallet connection is exercised against a deliberately scripted provider.
 * No real wallet, key or funds are involved: the mock only returns public
 * addresses, an opaque signature and event callbacks.
 */

const ADDRESS_A = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const ADDRESS_B = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

type MockOptions = { reject?: boolean; emit?: boolean };

const installMockWallet = async (page: import('@playwright/test').Page, options: MockOptions = {}) => {
  await page.addInitScript(
    ({ addressA, addressB, reject }) => {
      const listeners = new Map<string, ((...args: unknown[]) => void)[]>();
      const emit = (event: string, ...args: unknown[]) => {
        for (const handler of listeners.get(event) ?? []) handler(...args);
      };
      const publicKey = (address: string) => ({ toBase58: () => address });
      const provider = {
        isPhantom: true,
        publicKey: null as null | { toBase58(): string },
        async connect() {
          if (reject) {
            const error = new Error('User rejected the request.');
            (error as Error & { code?: number }).code = 4001;
            throw error;
          }
          provider.publicKey = publicKey(addressA);
          emit('connect', provider.publicKey);
          return { publicKey: provider.publicKey };
        },
        async disconnect() {
          provider.publicKey = null;
          emit('disconnect');
        },
        async signMessage() {
          return { signature: new Uint8Array(64) };
        },
        async signAndSendTransaction() {
          return { signature: new Uint8Array(64) };
        },
        on(event: string, handler: (...args: unknown[]) => void) {
          listeners.set(event, [...(listeners.get(event) ?? []), handler]);
        },
        off(event: string, handler: (...args: unknown[]) => void) {
          listeners.set(
            event,
            (listeners.get(event) ?? []).filter((entry) => entry !== handler),
          );
        },
      };
      (window as unknown as { phantom: unknown }).phantom = { solana: provider };
      (window as unknown as { __mockWallet: unknown }).__mockWallet = {
        emit,
        addressB,
        publicKey,
      };
    },
    { addressA: ADDRESS_A, addressB: ADDRESS_B, reject: options.reject ?? false },
  );
};

/**
 * A mock provider that holds a real Ed25519 keypair. Signing happens in the
 * Playwright process through an exposed function, so the server verifies a real
 * ownership signature without any seed phrase or private key reaching the page.
 */
const installSigningWallet = async (page: import('@playwright/test').Page) => {
  const privateKey = ed25519.utils.randomPrivateKey();
  const address = encodeBase58(ed25519.getPublicKey(privateKey));

  await page.exposeFunction('__mospherSign', (bytes: number[]) =>
    encodeBase58(ed25519.sign(Uint8Array.from(bytes), privateKey)),
  );

  await page.addInitScript(
    ({ walletAddress }) => {
      const publicKey = { toBase58: () => walletAddress };
      const provider = {
        isPhantom: true,
        publicKey,
        async connect() {
          return { publicKey };
        },
        async disconnect() {},
        async signMessage(message: Uint8Array) {
          const signature = await (
            window as unknown as { __mospherSign(input: number[]): Promise<string> }
          ).__mospherSign(Array.from(message));
          return { signature };
        },
      };
      (window as unknown as { phantom: unknown }).phantom = { solana: provider };
    },
    { walletAddress: address },
  );

  return address;
};

const signUpAndOpenProfile = async (page: import('@playwright/test').Page, suffix: string) => {
  await signUp(page, { name: `Wallet ${suffix}`, email: uniqueEmail(`wallet-${suffix}`) });
  await page.goto('/studio/profile');
};

test('public pages expose a wallet entry but stay readable without one', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Connect wallet' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();

  await page.goto('/news/solanas-consumer-payments-stack-is-quietly-maturing');
  await expect(page.getByRole('button', { name: 'Connect wallet' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the header wallet menu connects, shows the short address and disconnects', async ({
  page,
}) => {
  await installMockWallet(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Connect wallet' }).first().click();
  await page.getByRole('button', { name: 'Connect Phantom' }).click();

  await expect(page.getByText('4zMM…ncDU').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Disconnect' })).toBeVisible();

  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByRole('button', { name: 'Connect wallet' }).first()).toBeVisible();
});

test('the payout page links a wallet and states that execution is unavailable', async ({ page }) => {
  await installMockWallet(page);
  await signUp(page, { name: 'Payout Creator', email: uniqueEmail('payout') });
  await page.goto('/studio/payouts');

  await expect(page.getByRole('heading', { name: 'The wallet you would be paid to.' })).toBeVisible();
  await expect(page.getByText('Payout execution is not enabled')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Payout wallet' })).toBeVisible();
  await expect(page.getByText('No earnings ledger')).toBeVisible();

  await page.getByRole('button', { name: 'Connect Phantom' }).click();
  await expect(page.getByText('4zMM…ncDU').first()).toBeVisible();
});

test('a real signature links the wallet and checkout shows a pending server intent', async ({
  page,
}) => {
  const address = await installSigningWallet(page);
  await signUp(page, { name: 'Signature Creator', email: uniqueEmail('signature') });
  await page.goto('/studio/profile');

  await page.getByRole('button', { name: 'Connect Phantom' }).click();
  await page.getByRole('button', { name: 'Sign to link this wallet' }).click();

  await expect(
    page.getByText('Wallet linked. The signature was verified on the server.'),
  ).toBeVisible();
  await expect(page.getByText('This wallet is linked')).toBeVisible();
  await expect(page.getByText(address).first()).toBeVisible();

  const created = await page.request.post('/api/studio/articles', {
    data: draftPayload('signature'),
  });
  expect(created.status()).toBe(201);
  const { article } = (await created.json()) as { article: { id: string } };

  const payment = await page.request.post('/api/solana/payments', {
    data: { articleId: article.id, asset: 'SOL' },
  });
  expect(payment.status()).toBe(201);
  const { intent } = (await payment.json()) as {
    intent: { id: string; amount: string; asset: string };
  };
  expect(intent.asset).toBe('SOL');

  await page.goto(`/checkout/${intent.id}`);
  await expect(page.getByRole('heading', { name: 'Payment request' })).toBeVisible();
  await expect(page.getByText('Pending', { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: new RegExp(`Build .* ${intent.asset} payment request`) }),
  ).toBeVisible();
  await expect(page.getByText(address).first()).toBeVisible();
  await expect(page.getByText('Confirmed on-chain by the server')).toHaveCount(0);
});

test('checkout requires an authenticated creator', async ({ page }) => {
  await page.goto('/checkout/00000000-0000-0000-0000-000000000000');
  await expect(page).toHaveURL(/\/login/);
});

test('opening a publication checkout requires a verified wallet, not a browser flag', async ({
  page,
}) => {
  await signUp(page, { name: 'Checkout Creator', email: uniqueEmail('checkout') });
  const created = await page.request.post('/api/studio/articles', {
    data: draftPayload('checkout'),
  });
  expect(created.status()).toBe(201);
  const { article } = (await created.json()) as { article: { id: string } };

  const payment = await page.request.post('/api/solana/payments', {
    data: { articleId: article.id, asset: 'SOL' },
  });
  expect(payment.status()).toBe(422);
  expect((await payment.json()).error).toMatch(/Link and verify a Solana wallet/i);
});

test('connect, show short address, copy, detect an account change and disconnect', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await installMockWallet(page);
  await signUpAndOpenProfile(page, 'connect');

  await expect(page.getByRole('button', { name: 'Connect Phantom' })).toBeVisible();
  await page.getByRole('button', { name: 'Connect Phantom' }).click();

  await expect(page.getByText('Connected · Phantom')).toBeVisible();
  await expect(page.getByText('4zMM…ncDU').first()).toBeVisible();

  await page.getByRole('button', { name: 'Copy address' }).first().click();
  await expect(page.getByRole('button', { name: 'Copied' }).first()).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(ADDRESS_A);

  await page.evaluate((address) => {
    const scope = window as unknown as {
      __mockWallet: { emit(event: string, ...args: unknown[]): void };
    };
    scope.__mockWallet.emit('accountChanged', { toBase58: () => address });
  }, ADDRESS_B);

  await expect(page.getByText(/changed account to/)).toBeVisible();
  await expect(page.getByText('EPjF…Dt1v', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByRole('button', { name: 'Connect Phantom' })).toBeVisible();
});

test('a rejected connection is reported without leaving a connected state', async ({ page }) => {
  await installMockWallet(page, { reject: true });
  await signUpAndOpenProfile(page, 'reject');

  await page.getByRole('button', { name: 'Connect Phantom' }).click();
  await expect(page.locator('p[role="alert"]')).toContainText('cancelled');
  await expect(page.getByRole('button', { name: 'Connect Phantom' })).toBeVisible();
  await expect(page.getByText('Connected · Phantom')).toHaveCount(0);
});

test('without a wallet the page explains the install path instead of pretending', async ({
  page,
}) => {
  await signUpAndOpenProfile(page, 'empty');

  await expect(page.getByText('No Solana wallet detected')).toBeVisible();
  await expect(page.getByRole('link', { name: /Get Phantom/ })).toBeVisible();
});
