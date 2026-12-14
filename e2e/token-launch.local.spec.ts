import { expect, test, type Page } from '@playwright/test';
import { signUp, uniqueEmail } from './helpers';

/**
 * Local-backend checks for token launch discoverability.
 *
 * The local environment deliberately has no SOLANA_DBC_CONFIG_ADDRESS, so the
 * launch workspace must render a preview with disabled controls. These tests
 * also prove the retired Pump.fun panel is no longer reachable from the editor.
 */

test.skip(
  Boolean(process.env.E2E_BASE_URL),
  'Local token-launch UX checks only run when Playwright owns the server.',
);

const signUpCreator = async (page: Page, prefix: string) =>
  signUp(page, { name: 'E2E Token Creator', email: uniqueEmail(prefix) });

test('the story editor offers Meteora and no Pump.fun launch option', async ({ page }) => {
  await signUpCreator(page, 'e2e-token-entry');
  await page.goto('/studio/new');

  await expect(page.getByText(/pump\.fun/i)).toHaveCount(0);

  const entry = page.locator('section', { hasText: 'Meteora token launch' });
  await expect(entry).toBeVisible();
  await expect(entry.getByText(/Optional · publishing never requires a token/i)).toBeVisible();

  const workspace = entry.getByRole('link', { name: /Open token workspace/i });
  await expect(workspace).toHaveAttribute('href', '/studio/tokens');

  // No launch control exists in the editor; the real form lives in the workspace.
  await expect(page.getByRole('button', { name: /launch token/i })).toHaveCount(0);
});

test('the token workspace shows an honest preview with locked launch controls', async ({ page }) => {
  await signUpCreator(page, 'e2e-token-preview');
  await page.goto('/studio/tokens');

  await expect(
    page.getByRole('heading', { name: 'Creator tokens and on-chain fees.' }),
  ).toBeVisible();
  await expect(page.getByText('Meteora token launches are being prepared.')).toBeVisible();

  const capability = page.locator('section', { hasText: 'Meteora launch capability' });
  await expect(capability.getByText('Preview', { exact: true })).toBeVisible();

  // The form is safe to preview, but the launch control is disabled.
  await expect(page.locator('input[placeholder="MOSPHER Notes"]')).toBeEnabled();
  const launch = page.getByRole('button', { name: /launch locked/i });
  await expect(launch).toBeDisabled();

  // Fee terms are explained even before a PoolConfig exists.
  await expect(page.getByText('Creator fee terms')).toBeVisible();
  await expect(page.getByText(/minimum \d+%/i)).toBeVisible();

  await expect(page.getByText(/pump\.fun/i)).toHaveCount(0);
});

test('token discoverability does not replace payouts or publication tools', async ({ page }) => {
  await signUpCreator(page, 'e2e-token-nav');

  await page.goto('/studio');
  await expect(page.getByRole('link', { name: /Tokens & launches/i }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Payouts/i }).first()).toBeVisible();

  await page.goto('/studio/payouts');
  await expect(
    page.getByRole('heading', { name: 'The wallet you would be paid to.' }),
  ).toBeVisible();
  await expect(page.getByText('Payout execution is not enabled')).toBeVisible();

  await page.goto('/studio/new');
  await expect(page.getByText('Publication fee').first()).toBeVisible();
  await expect(page.getByText('SPL token association')).toBeVisible();
});
