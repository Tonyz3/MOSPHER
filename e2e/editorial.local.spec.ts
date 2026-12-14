import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  E2E_EDITOR_EMAIL,
  signIn,
  signUp,
  uniqueEmail,
} from './helpers';

/**
 * Editorial manager against the labelled local development backend.
 *
 * This proves the UI and application-level authorisation end to end. It is NOT
 * the Supabase persistence proof: that lives in supabase-editorial.spec.ts and
 * only runs with a dedicated staging environment. The local data directory is
 * isolated by playwright.config.ts and deleted by global-teardown.ts.
 */

test.skip(
  Boolean(process.env.E2E_BASE_URL),
  'Local backend editorial flow only runs when Playwright owns the server.',
);

test.describe.configure({ mode: 'serial' });

test('anonymous visitors cannot open or call the editorial manager', async ({ page, request }) => {
  // The studio layout gates anonymous visitors before the page-level redirect.
  await page.goto('/studio/editorial');
  await expect(page).toHaveURL(/\/login\?next=(%2F|\/)studio/);

  expect((await request.get('/api/studio/editorial-picks')).status()).toBe(401);
  expect(
    (
      await request.post('/api/studio/editorial-picks', {
        data: { slug: 'anything' },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.delete('/api/studio/editorial-picks', {
        data: { id: '00000000-0000-0000-0000-000000000000' },
      })
    ).status(),
  ).toBe(401);
});

test('an ordinary creator is denied the manager and the API', async ({ page }) => {
  await signUp(page, {
    name: 'E2E Ordinary Creator',
    email: uniqueEmail('e2e-creator'),
  });

  await page.goto('/studio/editorial');
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByRole('heading', { name: 'Editorial picks' })).toHaveCount(0);

  const response = await page.request.post('/api/studio/editorial-picks', {
    data: { slug: 'anything' },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).error).toMatch(/Only an editor/i);

  const read = await page.request.get('/api/studio/editorial-picks');
  expect(read.status()).toBe(403);

  const remove = await page.request.delete('/api/studio/editorial-picks', {
    data: { id: '00000000-0000-0000-0000-000000000000' },
  });
  expect(remove.status()).toBe(403);
});

test('an editor can add a pick, see it publicly, then remove it', async ({ page, browser }) => {
  await signUp(page, { name: 'E2E Editor', email: E2E_EDITOR_EMAIL });
  await page.goto('/studio/editorial');

  await expect(page.getByRole('heading', { name: 'Editorial picks' })).toBeVisible();
  await expect(page.getByText('Add or update a pick')).toBeVisible();

  const candidate = page.locator('#pick-slug option').nth(1);
  const slug = await candidate.getAttribute('value');
  expect(slug).toBeTruthy();
  const optionText = (await candidate.textContent()) ?? '';
  const title = optionText.split(' · ').slice(1).join(' · ').trim();
  expect(title.length).toBeGreaterThan(0);

  const marker = `E2E editor note ${Date.now()}`;
  await page.locator('#pick-slug').selectOption(slug!);
  await page.locator('#pick-note').fill(marker);
  await page.locator('#pick-position').fill('0');
  await page.getByRole('button', { name: 'Save pick' }).click();

  await expect(page.getByText(/Saved an editorial pick/)).toBeVisible();
  await expect(page.getByText(marker)).toBeVisible();

  // Local backend persistence (the Supabase proof is a separate, skipped suite).
  const storePath = path.join(process.cwd(), '.e2e-data', 'discovery.json');
  const stored = JSON.parse(readFileSync(storePath, 'utf8')) as {
    picks: { slug: string; note: string; active: boolean }[];
  };
  const row = stored.picks.find((pick) => pick.slug === slug);
  expect(row?.note).toBe(marker);
  expect(row?.active).toBe(true);

  // Public discovery board.
  const publicPage = await browser.newPage();
  await publicPage.goto('/discover');
  await expect(publicPage.getByText(marker).first()).toBeVisible();
  await expect(publicPage.getByText('Editorial pick', { exact: true }).first()).toBeVisible();

  // Homepage editorial rail.
  await publicPage.goto('/');
  await expect(publicPage.getByText(marker).first()).toBeVisible();

  // Remove through the manager.
  await page.getByRole('button', { name: `Remove pick for ${title}` }).click();
  await expect(page.getByText('Pick removed from the discovery board.')).toBeVisible();

  const afterRemoval = JSON.parse(readFileSync(storePath, 'utf8')) as {
    picks: { slug: string }[];
  };
  expect(afterRemoval.picks.some((pick) => pick.slug === slug)).toBe(false);

  await publicPage.goto('/discover');
  await expect(publicPage.getByText(marker)).toHaveCount(0);
  await publicPage.goto('/');
  await expect(publicPage.getByText(marker)).toHaveCount(0);

  await publicPage.close();
});

test('the editor API still rejects an unpublished slug', async ({ page }) => {
  await signIn(page, E2E_EDITOR_EMAIL);
  const response = await page.request.post('/api/studio/editorial-picks', {
    data: { slug: 'a-draft-that-does-not-exist', note: `Rejected ${Date.now()}` },
  });
  expect(response.status()).toBe(422);

  const read = await page.request.get('/api/studio/editorial-picks');
  expect(read.status()).toBe(200);
  expect((await read.json()).available).toBe(true);
});
