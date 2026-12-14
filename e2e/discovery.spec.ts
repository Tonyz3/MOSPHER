import { expect, test } from '@playwright/test';

/** Public discovery board, its sections, navigation and labelled states. */

test('discovery board renders every section and the method', async ({ page }) => {
  await page.goto('/discover');

  await expect(page.getByText('Discovery centre', { exact: true })).toBeVisible();
  for (const section of [
    'Trending reporting',
    'Editorial picks',
    'Developing events',
    'Market movers',
    'Trending Solana tokens',
    'Featured creators',
    'Browse by desk',
    'Methodology',
  ]) {
    await expect(page.getByText(section, { exact: true }).first()).toBeVisible();
  }

  await expect(page.locator('#methodology')).toBeVisible();
});

test('editorial picks are either labelled or honestly empty', async ({ page }) => {
  await page.goto('/discover');
  const section = page.locator('section').filter({ hasText: 'Chosen by a person.' });
  await expect(section).toBeVisible();

  const picks = section.getByText('Editorial pick', { exact: true }).first();
  const empty = section
    .getByText('No editorial picks are active.', { exact: true })
    .first();
  await expect(picks.or(empty)).toBeVisible();
});

test('public navigation reaches discovery and a desk archive', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Discover' }).first().click();
  await expect(page).toHaveURL(/\/discover$/);

  await page.locator('a[href="/topic/solana"]').first().click();
  await expect(page).toHaveURL(/\/topic\/solana$/);
  await expect(page.locator('h1')).toBeVisible();
});

test('discovery exposes its availability notices instead of silent blanks', async ({ page }) => {
  await page.goto('/discover');
  const body = await page.locator('body').innerText();

  // Market/token sections must say when live data is unavailable; readership
  // notices must say when analytics cannot be read. At least one of these
  // conditions is expected in a local run without the service role.
  const honest =
    /Live market data is unavailable/i.test(body) ||
    /Live token data is unavailable/i.test(body) ||
    /readership/i.test(body) ||
    /CoinGecko|DexScreener/i.test(body);
  expect(honest).toBe(true);
  await expect(page.locator('body')).not.toContainText('NaN');
});
