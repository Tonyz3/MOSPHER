import { expect, test } from '@playwright/test';

/**
 * Public integration surfaces.
 *
 * These checks exercise the joins the platform promises: the market snapshot
 * and its token watchlist anchor, asset pages with live/sample attribution and
 * reporting links, a published article with its source trail, an event with a
 * dated timeline, the RSS feed, and mobile navigation. They run against the
 * isolated production build; no private data or payment state is touched.
 */

test('markets page renders the snapshot and a real token watchlist anchor', async ({ page }) => {
  const response = await page.goto('/markets');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(page.getByText('Full snapshot', { exact: true })).toBeVisible();

  const tokens = page.locator('#tokens');
  await expect(tokens).toBeVisible();
  await expect(tokens.getByRole('heading', { name: /The Solana watchlist/ })).toBeVisible();
  await expect(tokens.getByText(/\d+ pairs/)).toBeVisible();
  await expect(tokens.getByText(/DexScreener|Fixture/).first()).toBeVisible();

  // Attribution is mandatory: live CoinGecko or an explicit sample label.
  await expect(page.getByText(/CoinGecko|Sample/i).first()).toBeVisible();
});

test('asset page attributes market data and links to reporting', async ({ page }) => {
  const response = await page.goto('/markets/btc');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1, name: 'Bitcoin', exact: true })).toBeVisible();
  await expect(page.getByText(/Market data by|Illustrative sample/i).first()).toBeVisible();
  await expect(page.getByText('Reporting that cites BTC', { exact: true })).toBeVisible();

  // Canonical asset URLs stay lowercase; an uppercase ticker redirects.
  await page.goto('/markets/BTC');
  expect(new URL(page.url()).pathname).toBe('/markets/btc');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/markets\/btc$/,
  );
});

test('published article renders its source trail and share control', async ({ page }) => {
  const response = await page.goto(
    '/news/solanas-consumer-payments-stack-is-quietly-maturing',
  );
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sources', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
  await expect(page.getByText(/Verification reflects the record/i)).toBeVisible();
});

test('event page renders a dated timeline and linked reporting', async ({ page }) => {
  const response = await page.goto('/events/solana-consumer-stack');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { name: 'Timeline', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Reporting in this event', exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/independent of price/i).first()).toBeVisible();
});

test('rss feed is served as xml with published items', async ({ request }) => {
  const response = await request.get('/rss.xml');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/rss+xml');

  const body = await response.text();
  expect(body).toContain('<rss');
  expect(body).toContain('<item>');
  expect(body).toContain('/news/');
});

test('mobile navigation opens and reaches markets', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');

  await page.getByRole('button', { name: 'Open menu' }).click();
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  await expect(dialog).toBeVisible();

  await dialog.getByRole('navigation', { name: 'Mobile primary' }).getByRole('link', { name: 'Markets' }).click();
  await expect(page).toHaveURL(/\/markets$/);
});
