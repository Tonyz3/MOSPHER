#!/usr/bin/env node
/**
 * Deterministic end-to-end runner.
 *
 * Next.js inlines every NEXT_PUBLIC_* value into the production bundle at build
 * time. The local Playwright suite deliberately runs on the file-backed
 * development backend, so the build must not bake in a real Supabase project
 * from .env.local. Clearing these variables for both the build and the test
 * process keeps the suite isolated even after real credentials are added.
 *
 * Any arguments are forwarded to `playwright test`, for example:
 *   node scripts/run-e2e.mjs --headed
 *   node scripts/run-e2e.mjs e2e/search.spec.ts
 */
import { spawnSync } from 'node:child_process';

const isWindows = process.platform === 'win32';

const isolatedEnv = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: '',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
  SUPABASE_SERVICE_ROLE_KEY: '',
  SUPABASE_SECRET_KEY: '',
};

const run = (command, args) => {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: isolatedEnv,
    shell: isWindows,
  });
  if (result.error) {
    console.error(result.error.message);
    return 1;
  }
  return result.status ?? 1;
};

const buildStatus = run('npm', ['run', 'build']);
if (buildStatus !== 0) process.exit(buildStatus);

const testStatus = run('npx', ['playwright', 'test', ...process.argv.slice(2)]);
process.exit(testStatus);
