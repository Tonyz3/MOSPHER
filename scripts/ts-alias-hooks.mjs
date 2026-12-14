import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();

const candidates = (base) => [
  base,
  `${base}.ts`,
  `${base}.tsx`,
  path.join(base, 'index.ts'),
  path.join(base, 'index.tsx'),
];

/**
 * Resolve the project's `@/` TypeScript alias for `node --test`. Node 24 strips
 * the types itself; this hook only supplies the path mapping that Next.js
 * normally provides.
 */
export async function resolve(specifier, context, nextResolve) {
  // Next's package exports do not expose the extensionless specifier to Node's
  // ESM resolver, but the tests only need the module shape, not a request.
  if (specifier === 'next/headers' || specifier === 'next/cache') {
    return nextResolve(`${specifier}.js`, context);
  }

  if (specifier.startsWith('@/')) {
    const base = path.join(root, specifier.slice(2));
    for (const candidate of candidates(base)) {
      if (existsSync(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
  }
  return nextResolve(specifier, context);
}
