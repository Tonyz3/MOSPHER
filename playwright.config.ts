import { defineConfig } from '@playwright/test';
import path from 'node:path';

/**
 * Playwright configuration for the MOSPHER end-to-end suite.
 *
 * The suite runs against a production build (`npm run test:e2e` builds first).
 * It uses the local development backend on an isolated data directory unless a
 * staging server is supplied through E2E_BASE_URL. Supabase-backed tests only
 * run when their dedicated environment variables are present.
 *
 * The system Chrome channel is used so no browser download is required. Set
 * E2E_CHANNEL=msedge (or an installed channel) to switch.
 */

const port = Number(process.env.E2E_PORT ?? 3200);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;
const externalServer = Boolean(process.env.E2E_BASE_URL);
const dataDir = path.join(process.cwd(), '.e2e-data');

const serverEnv: Record<string, string> = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  ),
);

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL,
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    headless: process.env.E2E_HEADED !== 'true',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: externalServer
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
          MOSPHER_EDITOR_EMAILS: 'e2e-editor@mospher.test,e2e-dbc-admin@mospher.test',
          // Keep the suite isolated from a developer's real administrator
          // allowlist in .env.local. The DBC spec signs in as this account.
          MOSPHER_ADMIN_EMAILS: 'e2e-dbc-admin@mospher.test',
          // Keep the suite on the unconfigured preview state even after a real
          // Devnet PoolConfig is registered in .env.local.
          SOLANA_DBC_CONFIG_ADDRESS: '',
          SOLANA_DBC_ENABLE_CREATE: 'false',
          SOLANA_DBC_VERIFIED: 'false',
          MOSPHER_AI_PROVIDER: 'none',
          // Force the labelled local backend even if .env.local points at a
          // real Supabase project. Next does not override keys already present
          // in the environment, and the app treats empty strings as unset.
          NEXT_PUBLIC_SUPABASE_URL: '',
          NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
          SUPABASE_SERVICE_ROLE_KEY: '',
        },
      },
});
