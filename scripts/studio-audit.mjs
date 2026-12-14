import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.AUDIT_BASE_URL ?? 'http://127.0.0.1:3300';
const width = Number(process.env.AUDIT_WIDTH ?? 1440);
const height = Number(process.env.AUDIT_HEIGHT ?? (width < 600 ? 812 : 900));
const editor = process.env.AUDIT_EDITOR === 'true';
const email = editor ? 'audit-editor@mospher.test' : `audit-${Date.now()}@mospher.test`;
const suffix = `${width}${editor ? '-editor' : ''}`;
const shots = path.join(process.cwd(), '.audit-shots');
await fs.mkdir(shots, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width, height } });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

await page.goto(`${BASE}/signup`, { waitUntil: 'load' });
await page.getByLabel('Name', { exact: true }).fill('Audit Editor');
await page.getByLabel('Email').fill(email);
await page.getByLabel('Password', { exact: true }).fill('audit-password-123');
const terms = page.getByRole('checkbox');
if (await terms.count()) await terms.first().check();
await page.getByRole('button', { name: /^Create account$/ }).click();
await page.waitForURL(/\/studio/, { timeout: 30_000 }).catch(() => {});
if (!page.url().includes('/studio')) {
  await page.goto(`${BASE}/login`, { waitUntil: 'load' });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('audit-password-123');
  await page.getByRole('button', { name: /^Sign in$/ }).click();
  await page.waitForURL(/\/studio/, { timeout: 30_000 }).catch(() => {});
}
console.log('After signup/login:', page.url());

const routes = [
  ['studio', '/studio'],
  ['studio-new', '/studio/new'],
  ['studio-publications', '/studio/publications'],
  ['studio-analytics', '/studio/analytics'],
  ['studio-payments', '/studio/payments'],
  ['studio-events', '/studio/events'],
  ['studio-events-new', '/studio/events/new'],
  ['studio-profile', '/studio/profile'],
  ['research', '/research'],
  ['research-library', '/research/library'],
  ['checkout-missing', '/checkout/nonexistent'],
];
if (editor) {
  routes.push(
    ['studio-review', '/studio/review'],
    ['studio-editorial', '/studio/editorial'],
    ['admin-ai', '/admin/ai'],
    ['admin-monetisation', '/admin/monetisation'],
  );
}

for (const [name, route] of routes) {
  errors.length = 0;
  const response = await page.goto(BASE + route, { waitUntil: 'load', timeout: 45_000 });
  await page.waitForTimeout(500);
  const result = await page.evaluate(() => {
    const doc = document.documentElement;
    const vw = doc.clientWidth;
    const h1s = [...document.querySelectorAll('h1')].map((el) => (el.textContent ?? '').trim());
    const bad = [];
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.position === 'fixed') continue;
      if (s.contentVisibility === 'hidden') continue;
      if (el.closest('details:not([open])')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.right > vw + 2) {
        let p = el.parentElement;
        let clipped = false;
        while (p && p !== document.body) {
          const ps = getComputedStyle(p);
          if (['hidden', 'auto', 'scroll', 'clip'].includes(ps.overflowX)) { clipped = true; break; }
          p = p.parentElement;
        }
        if (!clipped) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 70)} @${Math.round(r.left)}..${Math.round(r.right)}`);
      }
    }
    return {
      vw,
      sw: doc.scrollWidth,
      overflow: doc.scrollWidth - vw,
      h1s,
      bad: bad.slice(0, 5),
    };
  });
  console.log(`\n${route} status=${response?.status()} overflow=${result.overflow} h1=${JSON.stringify(result.h1s)}`);
  for (const b of result.bad) console.log('  wide:', b);
  for (const e of errors) console.log('  error:', e);
  await page.screenshot({ path: path.join(shots, `${name}-${suffix}.png`), fullPage: false });
}

await browser.close();
console.log('\nAccount:', email);
