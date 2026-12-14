import { expect, type Page } from '@playwright/test';

/** Editor account allow-listed for the local backend by playwright.config.ts. */
export const E2E_EDITOR_EMAIL = 'e2e-editor@mospher.test';
export const E2E_PASSWORD = 'mospher-e2e-password';

export const uniqueEmail = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@mospher.test`;

export async function signUp(
  page: Page,
  input: { name: string; email: string; password?: string },
) {
  await page.goto('/signup');
  await page.locator('#auth-name').fill(input.name);
  await page.locator('#auth-email').fill(input.email);
  await page.locator('#auth-password').fill(input.password ?? E2E_PASSWORD);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/studio$/, { timeout: 20_000 });
}

export async function signIn(page: Page, email: string, password = E2E_PASSWORD) {
  await page.goto('/login');
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/studio$/, { timeout: 20_000 });
}

/** A valid draft payload for the publishing API (body must exceed 300 chars). */
export const draftPayload = (suffix: string) => ({
  title: `E2E ownership draft ${suffix}`,
  dek: 'A disposable draft created by the end-to-end ownership suite for isolation checks.',
  body: `This draft exists only to verify owner isolation. ${'It is not a real report and must never be published. '.repeat(
    6,
  )}`,
  category: 'Markets',
  verification: 'unverified',
  sources: [{ publisher: 'MOSPHER E2E', title: 'Synthetic ownership fixture' }],
  assets: [],
  tags: ['e2e'],
});
