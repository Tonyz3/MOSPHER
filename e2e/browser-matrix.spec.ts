import path from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * Read-only cross-engine checks: public routes at the six release viewports,
 * mobile navigation, search dialog and form controls. Physical-device testing
 * is out of scope; these are Playwright's Chromium, Firefox and WebKit builds.
 *
 * Each viewport gets a fresh page. Re-navigating one page rapidly aborts
 * Next.js link prefetches and makes the router log benign "Failed to fetch RSC
 * payload" fallbacks, which would mask real errors.
 */

const routes = [
  ['home', '/'],
  ['discover', '/discover'],
  ['news', '/news'],
  ['article', '/news/solanas-consumer-payments-stack-is-quietly-maturing'],
  ['markets', '/markets'],
  ['events', '/events'],
  ['creators', '/creators'],
  ['search', '/search?q=solana'],
  ['login', '/login'],
] as const;

const widths = [320, 375, 430, 768, 1366, 1440] as const;

// Next logs these when a prefetch is aborted by navigation. They are router
// fallbacks, not page failures. Everything else is treated as a real error.
const isAbortedPrefetch = (message: string) =>
  message.includes('Failed to fetch RSC payload') ||
  (message.includes('?_rsc=') && message.includes('access control checks'));

for (const [name, route] of routes) {
  test(`${name}: layout is stable at every release viewport`, async ({ browser }, testInfo) => {
    for (const width of widths) {
      const page = await browser.newPage({
        viewport: { width, height: width < 600 ? 800 : 900 },
      });
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console: ${message.text()}`);
      });
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

      try {
        const response = await page.goto(route, { waitUntil: 'load' });
        expect(response?.status(), `${route} at ${width}px`).toBe(200);
        await page.waitForLoadState('networkidle');

        await expect(page.locator('h1').first()).toBeVisible();

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          return {
            overflow: doc.scrollWidth - doc.clientWidth,
            hasHeader: Boolean(document.querySelector('header')),
            headerLinks: document.querySelectorAll('header a').length,
            backToSite: [...document.querySelectorAll('a')].some(
              (element) => element.getAttribute('href') === '/',
            ),
          };
        });

        expect(metrics.overflow, `document overflow on ${route} at ${width}px`).toBeLessThanOrEqual(1);
        if (name === 'login') {
          // The auth layout deliberately has no site header, only a return link.
          expect(metrics.backToSite, `no return link on ${route}`).toBe(true);
        } else {
          expect(metrics.hasHeader, `shared header missing on ${route}`).toBe(true);
          expect(metrics.headerLinks, `header has no links on ${route}`).toBeGreaterThan(0);
        }

        if ((name === 'home' || name === 'news') && (width === 320 || width === 1440)) {
          await page.screenshot({
            path: path.join('.audit-shots', `${testInfo.project.name}-${name}-${width}.png`),
          });
        }
      } finally {
        await page.close();
      }

      expect(errors.filter((error) => !isAbortedPrefetch(error)), errors.join('\n')).toEqual([]);
    }
  });
}

test('mobile navigation opens, shows destinations and closes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');

  await page.getByRole('button', { name: 'Open menu' }).click();
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: /Discover|Latest|Markets/ }).first()).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Create a free account' })).toBeVisible();

  await page.getByRole('button', { name: 'Close menu' }).click();
  await expect(dialog).toBeHidden();
});

test('search dialog opens and returns grouped results', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  // Wait for client hydration before relying on the global key listener; WebKit
  // can otherwise receive the shortcut before React has attached the handler.
  await page.waitForLoadState('networkidle');

  // The header search button is intentionally hidden below sm; the global
  // keyboard shortcut is the mobile entry point.
  await page.keyboard.press('Control+K');
  const dialog = page.getByRole('dialog', { name: 'Search MOSPHER' });
  await expect(dialog).toBeVisible();

  const input = dialog.getByRole('combobox', { name: 'Search query' });
  await input.fill('solana');
  await expect(dialog.getByRole('option').first()).toBeVisible({ timeout: 15_000 });

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('sign-in form exposes labelled, enabled controls', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/login');

  await expect(page.getByLabel('Email')).toBeEnabled();
  await expect(page.getByLabel('Password', { exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Sign in$/ })).toBeEnabled();
});
