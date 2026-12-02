#!/usr/bin/env node
/**
 * Brand guard.
 *
 * The project was bootstrapped from an unrelated starter identity. This check
 * fails the build if any legacy brand string survives in shipped source,
 * metadata or public assets, before it can reach a reader.
 *
 * Documentation (DEVELOPMENT_STATUS.md / CHANGELOG.md) is excluded because it
 * records the migration itself.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const scanRoots = ['app', 'components', 'lib', 'supabase', 'public'];
const scanFiles = ['README.md', 'package.json'];
const ignoredDirs = new Set(['node_modules', '.next', '.git', 'dist', 'out']);
const ignoredExtensions = new Set(['.woff2', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.mp4']);

const legacy = [/signal\s*wire/i, /signalwire/i, /signal-wire/i];

const offenders = [];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (ignoredDirs.has(entry.name)) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
      continue;
    }
    if (ignoredExtensions.has(path.extname(entry.name).toLowerCase())) continue;
    const text = await readFile(full, 'utf8').catch(() => '');
    if (legacy.some((pattern) => pattern.test(text))) {
      offenders.push(path.relative(root, full));
    }
  }
}

for (const directory of scanRoots) {
  await walk(path.join(root, directory)).catch(() => {});
}
for (const file of scanFiles) {
  const text = await readFile(path.join(root, file), 'utf8').catch(() => '');
  if (legacy.some((pattern) => pattern.test(text))) offenders.push(file);
}

if (offenders.length > 0) {
  console.error('Legacy brand strings found in:');
  for (const file of offenders) console.error(`  - ${file}`);
  console.error('\nReplace them with the MOSPHER identity before shipping.');
  process.exit(1);
}

console.log('Brand check passed: no legacy identity strings in shipped source.');
