import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

/**
 * Cross-engine browser matrix. Runs a focused, read-only smoke suite in
 * Chromium (system Chrome channel), Firefox and WebKit against a production
 * build. This is simulated engine coverage, not physical-device testing.
 *
 *   npm run build
 *   npx playwright test -c playwright.browsers.config.ts
 */

const port = Number(process.env.BROWSER_PORT ?? 3201);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;
const dataDir = path.join(process.cwd(), '.e2e-browsers');

const serverEnv: Record<string, string> = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  ),
);

export default defineConfig({
  testDir: './e2e',
  testMatch: /browser-matrix\.spec\.ts/,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: process.env.E2E_CHANNEL ?? 'chrome' },
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run start -- --port ${port}`,
        url: `${baseURL}/api/search?q=solana`,
        reuseExistingServer: false,
        timeout: 120_000,
        env: {
          ...serverEnv,
          NEXT_PUBLIC_SITE_URL: baseURL,
          MOSPHER_DATA_DIR: dataDir,
          MOSPHER_EDITOR_EMAILS: 'browser-matrix@mospher.test',
          MOSPHER_AI_PROVIDER: 'none',
          NEXT_PUBLIC_SUPABASE_URL: '',
          NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
          SUPABASE_SERVICE_ROLE_KEY: '',
        },
      },
});
