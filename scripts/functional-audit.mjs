/**
 * Functional audit: exercises the primary interactive controls on the public
 * site, the auth forms and the Creator Studio, and records console errors.
 * Run against a production server: node scripts/functional-audit.mjs
 */
import { chromium } from '@playwright/test';

const BASE = process.env.AUDIT_BASE_URL ?? 'http://127.0.0.1:3300';
const EDITOR_EMAIL = process.env.AUDIT_EDITOR_EMAIL ?? 'audit-editor@mospher.test';
const PASSWORD = 'audit-password-123';

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

let failures = 0;
const results = [];
const check = async (name, fn, { allow = [] } = {}) => {
  const before = consoleErrors.length;
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
  } catch (error) {
    failures += 1;
    results.push({ name, ok: false, detail: error instanceof Error ? error.message : String(error) });
  }
  const newErrors = consoleErrors
    .slice(before)
    .filter((error) => !allow.some((pattern) => pattern.test(error)));
  if (newErrors.length) {
    failures += 1;
    results.push({ name: `${name} — console`, ok: false, detail: newErrors.join(' | ') });
  }
};
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

await check('home: header, hero, token board', async () => {
  await page.goto(BASE + '/', { waitUntil: 'load' });
  assert((await page.locator('h1').count()) === 1, 'expected one h1');
  assert((await page.locator('header nav[aria-label="Primary"] a').count()) >= 6, 'nav links missing');
  const rows = page.locator('table tbody tr');
  assert((await rows.count()) > 0, 'token board empty');
  return `${await rows.count()} token rows`;
});

await check('search dialog: open, suggest, close', async () => {
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Search MOSPHER' });
  await dialog.waitFor({ state: 'visible', timeout: 5000 });
  // Let the open effect reset state before typing, as a person would.
  await page.waitForTimeout(150);
  const response = page.waitForResponse(
    (r) =>
      r.url().includes('/api/search') &&
      new URL(r.url()).searchParams.get('q') === 'solana',
    { timeout: 10_000 },
  );
  await dialog.getByLabel('Search query').fill('solana');
  assert((await dialog.getByLabel('Search query').inputValue()) === 'solana', 'search input did not accept text');
  await response;
  await page.locator('[role="listbox"]').waitFor({ state: 'visible', timeout: 5000 });
  const options = await page.locator('[role="listbox"] [role="option"]').count();
  assert(options > 0, 'search returned no suggestions for solana');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached', timeout: 3000 });
  return `${options} suggestions`;
});

await check('news: category filter, search, reset, empty state', async () => {
  await page.goto(BASE + '/news', { waitUntil: 'load' });
  const count = page.locator('span').filter({ hasText: /^\d+ stor(y|ies)/ }).first();
  const initial = (await count.textContent())?.trim() ?? '';
  await page.getByRole('group', { name: 'Filter by category' }).getByRole('button', { name: 'Solana', exact: true }).click();
  const filtered = (await count.textContent())?.trim() ?? '';
  assert(filtered !== initial, `category filter did not change count (${filtered})`);
  assert(filtered.includes('Solana'), `count label missing category: ${filtered}`);
  assert((await page.locator('article a[href^="/news/"]').count()) > 0, 'no story rows after filter');
  await page.getByLabel('Search the wire').fill('zzzz-no-such-story');
  await page.getByText('Nothing on that frequency.').waitFor({ state: 'visible', timeout: 3000 });
  await page.getByRole('button', { name: 'Reset filters' }).click();
  assert(((await count.textContent())?.trim() ?? '') === initial, 'reset did not restore count');
  return `${initial} → ${filtered} → ${initial}`;
});

await check('markets: sortable columns', async () => {
  await page.goto(BASE + '/markets', { waitUntil: 'load' });
  const rows = page.locator('table tbody tr');
  const priceHeader = page.locator('th', { has: page.getByRole('button', { name: 'Price', exact: true }) }).first();
  await priceHeader.getByRole('button', { name: 'Price', exact: true }).click();
  await page.waitForTimeout(150);
  assert((await priceHeader.getAttribute('aria-sort')) === 'descending', 'price sort not descending');
  const firstDesc = (await rows.first().innerText()).split('\n').slice(1, 2).join('');
  await priceHeader.getByRole('button', { name: 'Price', exact: true }).click();
  await page.waitForTimeout(150);
  assert((await priceHeader.getAttribute('aria-sort')) === 'ascending', 'price sort not ascending');
  const firstAsc = (await rows.first().innerText()).split('\n').slice(1, 2).join('');
  assert(firstAsc !== firstDesc, `ascending and descending produced the same first row (${firstAsc})`);
  return `${firstDesc} → ${firstAsc}`;
});

await check('events: state chip, desk filter, empty state', async () => {
  await page.goto(BASE + '/events', { waitUntil: 'load' });
  const count = page.locator('span').filter({ hasText: /^\d+ events?$/ }).first();
  const initial = (await count.textContent())?.trim() ?? '';
  const completed = page.getByRole('button', { name: /^Completed/ });
  await completed.click();
  assert((await completed.getAttribute('aria-pressed')) === 'true', 'completed chip not pressed');
  const filtered = (await count.textContent())?.trim() ?? '';
  assert(filtered !== initial, 'state filter did not change count');
  await page.getByPlaceholder('Search the record — title, desk, asset…').fill('zzzz-no-such-event');
  await page.getByText('No event matches that record.').waitFor({ state: 'visible', timeout: 3000 });
  await page.getByPlaceholder('Search the record — title, desk, asset…').fill('');
  await page.getByRole('button', { name: /^All/ }).click();
  assert(((await count.textContent())?.trim() ?? '') === initial, 'event filters did not reset');
  return `${initial} → ${filtered}`;
});

await check('discover: expand signals drawer', async () => {
  await page.goto(BASE + '/discover', { waitUntil: 'load' });
  const signals = page.getByText('Signals', { exact: true }).first();
  await signals.click();
  const open = page.locator('details[open]').first();
  await open.waitFor({ state: 'visible', timeout: 3000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(overflow <= 1, `page overflowed after opening signals (${overflow}px)`);
  await signals.click();
  return 'opens and closes without overflow';
});

await check('article: sources and copy link', async () => {
  await page.goto(BASE + '/news/solanas-consumer-payments-stack-is-quietly-maturing', { waitUntil: 'load' });
  const sources = page.getByText('Sources', { exact: true }).first();
  await sources.scrollIntoViewIfNeeded();
  await sources.click();
  const copy = page.getByRole('button', { name: 'Copy link' });
  assert((await copy.count()) === 1, 'copy link control missing');
  return 'article sources expandable';
});

await check('creators: directory links', async () => {
  await page.goto(BASE + '/creators', { waitUntil: 'load' });
  const links = page.locator('a[href^="/creators/"]');
  assert((await links.count()) >= 3, 'creator profile links missing');
  return `${await links.count()} profile links`;
});

await check('login: empty and invalid credentials', async () => {
  await page.goto(BASE + '/login', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText('Enter a valid email address.').waitFor({ state: 'visible', timeout: 3000 });
  await page.getByText('Use at least 8 characters.').waitFor({ state: 'visible', timeout: 3000 });
  await page.getByLabel('Email').fill(`nobody-${Date.now()}@mospher.test`);
  await page.getByLabel('Password', { exact: true }).fill('wrong-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText('Email or password is incorrect.').waitFor({ state: 'visible', timeout: 10_000 });
  return 'validation and server error shown';
}, { allow: [/401/] });

await check('signup: terms validation', async () => {
  await page.goto(BASE + '/signup', { waitUntil: 'load' });
  await page.getByLabel('Name', { exact: true }).fill('Audit Person');
  await page.getByLabel('Email').fill(`audit-${Date.now()}@mospher.test`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page
    .getByText('Agree to the terms and privacy notice to continue.')
    .waitFor({ state: 'visible', timeout: 3000 });
  return 'terms checkbox enforced';
});

// Creator Studio: create or reuse the editor account.
await check('studio: sign in as editor', async () => {
  await page.goto(BASE + '/signup', { waitUntil: 'load' });
  await page.getByLabel('Name', { exact: true }).fill('Audit Editor');
  await page.getByLabel('Email').fill(EDITOR_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.waitForTimeout(2500);
  if (!page.url().includes('/studio')) {
    await page.goto(BASE + '/login', { waitUntil: 'load' });
    await page.getByLabel('Email').fill(EDITOR_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  }
  await page.waitForURL(/\/studio/, { timeout: 20_000 });
  assert((await page.locator('h1').count()) === 1, 'studio h1 missing');
  const sidebarLinks = await page.locator('a[href^="/studio/"]').count();
  assert(sidebarLinks >= 5, 'studio navigation missing');
  return `${sidebarLinks} studio links`;
}, { allow: [/409/] });

await check('studio: draft save, reload, disabled publish', async () => {
  await page.goto(BASE + '/studio/new', { waitUntil: 'load' });
  const headline = `Audit draft ${Date.now()}`;
  await page.locator('#story-title').fill(headline);
  await page
    .getByPlaceholder('A one-sentence standfirst. What does the reader learn?')
    .fill('A temporary draft created by the automated functional audit.');
  await page.locator('#story-body').fill('Body text for the audit draft. '.repeat(20));
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Draft saved. Only you can see it.').waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForURL(/draft=/, { timeout: 5000 });
  const publish = page.getByRole('button', { name: 'Publish', exact: true });
  assert(await publish.isDisabled(), 'publish should stay disabled without a source');
  const title = await publish.getAttribute('title');
  assert(title === 'Complete the checklist first', `unexpected publish title: ${title}`);
  await page.reload({ waitUntil: 'load' });
  const value = await page.locator('#story-title').inputValue();
  assert(value === headline, 'draft did not persist across reload');
  return `${headline} persisted`;
});

await check('studio: profile save', async () => {
  await page.goto(BASE + '/studio/profile', { waitUntil: 'load' });
  const bio = page.locator('#profile-bio');
  const original = await bio.inputValue();
  await bio.fill(`${original} Audit.`.trim());
  await page.getByRole('button', { name: 'Save profile' }).click();
  await page.getByText('Saved', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
  await page.reload({ waitUntil: 'load' });
  const persisted = await page.locator('#profile-bio').inputValue();
  assert(persisted.endsWith('Audit.'), 'profile bio did not persist');
  await page.locator('#profile-bio').fill(original);
  await page.getByRole('button', { name: 'Save profile' }).click();
  await page.getByText('Saved', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
  return 'profile writes and restores';
});

// Mobile shell.
const mobile = await browser.newPage({ viewport: { width: 375, height: 812 } });
mobile.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(`mobile: ${msg.text()}`);
});
await check('mobile: menu opens, navigates, closes', async () => {
  await mobile.goto(BASE + '/', { waitUntil: 'load' });
  const menu = mobile.getByRole('dialog', { name: 'Menu' });
  await mobile.getByRole('button', { name: 'Open menu' }).click();
  await menu.waitFor({ state: 'visible', timeout: 3000 });
  assert((await menu.locator('nav a').count()) >= 6, 'mobile nav links missing');
  assert((await mobile.evaluate(() => document.body.style.overflow)) === 'hidden', 'body scroll not locked');
  await menu.getByRole('link', { name: /Markets/ }).click();
  await mobile.waitForURL(/\/markets/, { timeout: 10000 });
  await mobile.getByRole('button', { name: 'Open menu' }).click();
  await mobile.getByRole('button', { name: 'Close menu' }).click();
  await menu.waitFor({ state: 'detached', timeout: 3000 });
  return 'menu opens, navigates and closes';
});

await check('mobile: horizontal nav affordance', async () => {
  await mobile.goto(BASE + '/', { waitUntil: 'load' });
  const info = await mobile.evaluate(() => {
    const strip = document.querySelector('header nav[aria-label="Primary"]')?.parentElement;
    if (!strip) return null;
    const style = getComputedStyle(strip);
    return {
      scrollable: strip.scrollWidth > strip.clientWidth,
      mask: style.maskImage !== 'none' || style.webkitMaskImage !== 'none',
    };
  });
  assert(info !== null, 'primary nav strip missing');
  assert(info.mask, 'scroll fade cue missing on mobile nav');
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(overflow <= 1, `document overflow ${overflow}px`);
  return `scrollable=${info.scrollable} fade=${info.mask}`;
});

await check('not-found route renders', async () => {
  const response = await mobile.goto(BASE + '/this-page-does-not-exist', { waitUntil: 'load' });
  assert(response?.status() === 404, `expected 404, got ${response?.status()}`);
  await mobile.getByText('Off the wire.').waitFor({ state: 'visible', timeout: 3000 });
  return 'custom 404 shown';
}, { allow: [/404/] });

await mobile.close();
await browser.close();

for (const result of results) {
  console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name} — ${result.detail}`);
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed; ${failures} failure(s).`);
process.exit(failures ? 1 : 0);
