import { expect, test } from '@playwright/test';

/**
 * Rate-limit handling.
 *
 * The API's in-process limiter is exercised by the unit suite; these tests
 * deterministically simulate its 429 response at the network boundary so the UI
 * contract can be checked without exhausting the developer's own quota. They
 * assert that a single user action produces a single request, that useful
 * feedback is shown, and that no automatic retry loop starts.
 */

const rateLimited = {
  status: 429,
  contentType: 'application/json',
  headers: { 'retry-after': '30' },
  body: JSON.stringify({
    error: 'Too many search requests. Try again in a moment.',
    code: 'RATE_LIMITED',
  }),
};

test('results page shows rate-limit feedback and does not retry automatically', async ({
  page,
}) => {
  let calls = 0;
  await page.route('**/api/search**', async (route) => {
    calls += 1;
    await route.fulfill(rateLimited);
  });

  await page.goto('/search');
  await page.getByRole('textbox', { name: 'Search MOSPHER' }).fill('solana');

  await expect(page.getByText('Too many search requests. Try again in a moment.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  expect(calls).toBe(1);

  // No timer or effect may keep hammering the endpoint after a failure.
  await page.waitForTimeout(2_500);
  expect(calls).toBe(1);

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => calls).toBe(2);
  await expect(page.getByText('Too many search requests. Try again in a moment.')).toBeVisible();
});

test('search dialog shows rate-limit feedback and stays usable', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/search**', async (route) => {
    calls += 1;
    await route.fulfill(rateLimited);
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Search MOSPHER' }).click();
  const dialog = page.getByRole('dialog', { name: 'Search MOSPHER' });
  await dialog.getByRole('combobox', { name: 'Search query' }).fill('solana');

  await expect(
    dialog.getByText('Too many search requests. Try again in a moment.'),
  ).toBeVisible();
  await expect(dialog.getByText('Search is temporarily unavailable.')).toBeVisible();
  expect(calls).toBe(1);

  await page.waitForTimeout(2_000);
  expect(calls).toBe(1);

  // The dialog remains usable: clearing the query returns to the recent view.
  await dialog.getByRole('combobox', { name: 'Search query' }).fill('');
  await expect(dialog.getByText('Explore')).toBeVisible();
});
