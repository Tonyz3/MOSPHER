import { rmSync } from 'node:fs';
import path from 'node:path';

/**
 * Remove the isolated end-to-end data directory.
 *
 * The suite never points MOSPHER_DATA_DIR at `.data`, so this cleanup cannot
 * touch a developer's local publishing store.
 */
export default async function globalTeardown() {
  const dir = path.join(process.cwd(), '.e2e-data');
  if (!dir.endsWith('.e2e-data')) return;
  rmSync(dir, { recursive: true, force: true });
}
