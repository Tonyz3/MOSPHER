/**
 * Downloads the latin woff2 files for the MOSPHER type system into public/fonts.
 * Run with: node scripts/fetch-fonts.mjs
 *
 * We self-host fonts instead of calling fonts.googleapis.com at runtime so the
 * site renders identically offline, avoids a third-party request on every load,
 * and has no flash of unstyled text.
 *
 * Filenames are fixed so they match the @font-face rules in app/globals.css.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'fonts');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const families = [
  {
    name: 'Newsreader',
    query: 'family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400..600',
    files: {
      normal: { file: 'newsreader-var.woff2', weight: '400 700' },
      italic: { file: 'newsreader-var-italic.woff2', weight: '400 600' },
    },
  },
  {
    name: 'Instrument Sans',
    query: 'family=Instrument+Sans:ital,wght@0,400..700;1,400..700',
    files: {
      normal: { file: 'instrument-sans-var.woff2', weight: '400 700' },
    },
  },
  {
    name: 'JetBrains Mono',
    query: 'family=JetBrains+Mono:wght@400..700',
    files: {
      normal: { file: 'jetbrains-mono-var.woff2', weight: '400 700' },
    },
  },
];

const faces = [];

for (const family of families) {
  const cssUrl = `https://fonts.googleapis.com/css2?${family.query}&display=swap`;
  const css = await fetch(cssUrl, { headers: { 'User-Agent': UA } }).then((r) => {
    if (!r.ok) throw new Error(`Font CSS failed for ${family.name}: ${r.status}`);
    return r.text();
  });

  // Google emits one @font-face per unicode subset; only the latin block is
  // bundled. Splitting on the comment keeps the following face intact.
  const latinBlocks = css.split('/* latin */').slice(1);
  for (const block of latinBlocks) {
    const style = /font-style:\s*([^;]+);/.exec(block)?.[1]?.trim() ?? 'normal';
    const target = family.files[style];
    if (!target) continue;

    const url = /url\((https:[^)]+\.woff2)\)/.exec(block)?.[1];
    if (!url) continue;

    const bytes = Buffer.from(
      await fetch(url, { headers: { 'User-Agent': UA } }).then((r) => r.arrayBuffer()),
    );
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, target.file), bytes);
    faces.push({ family: family.name, file: target.file, weight: target.weight, style });
    console.log(`saved public/fonts/${target.file} (${(bytes.length / 1024).toFixed(1)} kB)`);
  }
}

const unicodeRange =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, ' +
  'U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, ' +
  'U+2212, U+2215, U+FEFF, U+FFFD';

const css = faces
  .map(
    (f) => `@font-face {
  font-family: '${f.family}';
  font-style: ${f.style};
  font-weight: ${f.weight};
  font-display: swap;
  src: url('/fonts/${f.file}') format('woff2');
  unicode-range: ${unicodeRange};
}`,
  )
  .join('\n\n');

await writeFile(path.join(outDir, 'fonts.css'), `${css}\n`);
console.log(`\nwrote public/fonts/fonts.css (${faces.length} faces)`);
