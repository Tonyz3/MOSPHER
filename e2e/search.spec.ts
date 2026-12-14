import { expect, test } from '@playwright/test';

/**
 * Public search coverage: header dialog, suggestions, navigation, results page,
 * filters, progressive loading, empty state and the client error state.
 */

test.describe('search dialog', () => {
  test('opens with the keyboard, accepts a query, shows grouped results and closes', async ({
    page,
  }) => {
    await page.goto('/');
    const dialog = page.getByRole('dialog', { name: 'Search MOSPHER' });
    // The shortcut is a client listener; retry until hydration has attached it.
    await expect(async () => {
      await page.keyboard.press('Control+K');
      await expect(dialog).toBeVisible({ timeout: 1_500 });
    }).toPass({ timeout: 15_000 });

    const input = dialog.getByRole('combobox', { name: 'Search query' });
    await expect(input).toBeFocused();
    await input.fill('solana');

    await expect(dialog.getByRole('listbox', { name: 'Search suggestions' })).toBeVisible();
    await expect(dialog.getByRole('option').first()).toBeVisible();
    await expect(dialog).toContainText('results');

    // Keyboard order must follow the rendered order.
    const first = await input.getAttribute('aria-activedescendant');
    await input.press('ArrowDown');
    await expect
      .poll(() => input.getAttribute('aria-activedescendant'))
      .not.toBe(first);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Search MOSPHER' })).toBeVisible();
  });

  test('navigates to the selected suggestion', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Search MOSPHER' }).click();

    const dialog = page.getByRole('dialog', { name: 'Search MOSPHER' });
    await dialog.getByRole('combobox', { name: 'Search query' }).fill('solana');

    const optionLink = dialog.locator('[role="option"] a').first();
    await expect(optionLink).toBeVisible();
    const href = await optionLink.getAttribute('href');
    expect(href).toBeTruthy();

    await optionLink.click();
    await page.waitForURL(`**${href}`);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('shows an empty state for a query with no records', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Search MOSPHER' }).click();
    const dialog = page.getByRole('dialog', { name: 'Search MOSPHER' });
    await dialog.getByRole('combobox', { name: 'Search query' }).fill('zzzzxqjv987654');

    await expect(dialog.getByText('No published record matched.')).toBeVisible();
    await expect(dialog.getByText(/Drafts are never searchable/)).toBeVisible();
  });
});

test.describe('search results page', () => {
  test('shows results, filters by kind and keeps the URL shareable', async ({ page }) => {
    await page.goto('/search?q=solana');
    const rows = page.locator('ul[aria-label="Search results"] > li');
    await expect(rows.first()).toBeVisible();

    await page.getByRole('button', { name: /^Stories/ }).click();
    await expect(page).toHaveURL(/type=story/);

    await expect
      .poll(async () => {
        const kinds = await rows.evaluateAll((nodes) =>
          nodes.map((node) => node.querySelector('a > span')?.textContent?.trim() ?? ''),
        );
        return kinds.length > 0 && kinds.every((kind) => kind === 'Stories');
      })
      .toBe(true);
  });

  test('loads more results without duplicating page one', async ({ page }) => {
    await page.goto('/search?q=solana');
    const rows = page.locator('ul[aria-label="Search results"] > li');
    await expect(rows.first()).toBeVisible();
    const before = await rows.count();

    const loadMore = page.getByRole('button', { name: 'Load more results' });
    if (!(await loadMore.isVisible())) {
      test.info().annotations.push({
        type: 'note',
        description: 'The corpus fits on one page; load-more is not rendered.',
      });
      return;
    }

    await loadMore.click();
    await expect.poll(() => rows.count()).toBeGreaterThan(before);
    await expect(page).not.toHaveURL(/page=/);

    const showing = await page
      .locator('p', { hasText: /^Showing \d+ of \d+$/ })
      .textContent();
    const [, shown, total] = showing?.match(/Showing (\d+) of (\d+)/) ?? [];
    expect(Number(shown)).toBe(await rows.count());
    expect(Number(shown)).toBeLessThanOrEqual(Number(total));
  });

  test('shows an empty state rather than fabricated results', async ({ page }) => {
    await page.goto('/search?q=zzzzxqjv987654');
    await expect(page.getByText('No published record matched.')).toBeVisible();
  });

  test('shows a recoverable error state when the API fails', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/search**', async (route) => {
      calls += 1;
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Search is temporarily unavailable.' }),
      });
    });

    await page.goto('/search');
    await page.getByRole('textbox', { name: 'Search MOSPHER' }).fill('solana');

    // The same copy heads the panel and describes the failure.
    await expect(
      page.getByText('Search is temporarily unavailable.', { exact: true }).first(),
    ).toBeVisible();
    expect(calls).toBe(1);

    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => calls).toBe(2);
  });
});
