/**
 * Read-only visual audit. Visits public routes at six viewport widths and
 * reports horizontal overflow, console errors, page errors and missing h1s.
 * Screenshots land in .audit-shots for manual comparison.
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.AUDIT_BASE_URL ?? 'http://127.0.0.1:3300';
const shots = path.join(process.cwd(), '.audit-shots');
await fs.mkdir(shots, { recursive: true });

const only = (process.env.AUDIT_ONLY ?? '').split(',').filter(Boolean);
const rawRoutes = [
  ['home', '/'],
  ['discover', '/discover'],
  ['news', '/news'],
  ['article', '/news/solanas-consumer-payments-stack-is-quietly-maturing'],
  ['markets', '/markets'],
  ['asset', '/markets/btc'],
  ['events', '/events'],
  ['event', '/events/solana-consumer-stack'],
  ['creators', '/creators'],
  ['creator', '/creators/adanwosu'],
  ['topic', '/topic/solana'],
  ['search', '/search?q=solana'],
  ['pricing', '/pricing'],
  ['about', '/about'],
  ['standards', '/standards'],
  ['contact', '/contact'],
  ['terms', '/legal/terms'],
  ['privacy', '/legal/privacy'],
  ['login', '/login'],
  ['signup', '/signup'],
  ['notfound', '/this-page-does-not-exist'],
];
const routes = only.length ? rawRoutes.filter(([name]) => only.includes(name)) : rawRoutes;

const rawViewports = [
  { name: 'mobile-320', width: 320, height: 720 },
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'wide-1920', width: 1920, height: 1080 },
];
const vpOnly = (process.env.AUDIT_VIEWPORTS ?? '').split(',').filter(Boolean);
const viewports = vpOnly.length
  ? rawViewports.filter((v) => vpOnly.includes(v.name))
  : rawViewports;

const browser = await chromium.launch({ channel: process.env.AUDIT_CHANNEL ?? 'chrome' });
const findings = [];

for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  for (const [name, route] of routes) {
    errors.length = 0;
    let status = 0;
    try {
      const response = await page.goto(BASE + route, { waitUntil: 'load', timeout: 45_000 });
      status = response?.status() ?? 0;
      await page.waitForTimeout(250);
    } catch (error) {
      findings.push({ vp: vp.name, route, issue: 'navigation', detail: String(error) });
      continue;
    }

    const result = await page.evaluate(() => {
      const doc = document.documentElement;
      const viewportWidth = doc.clientWidth;
      const scrollWidth = doc.scrollWidth;
      const offenders = [];
      for (const el of document.querySelectorAll('body *')) {
        const style = getComputedStyle(el);
        if (style.position === 'fixed' || style.visibility === 'hidden' || style.display === 'none') continue;
        // Closed <details> keep their children in the layout tree but paint nothing;
        // measuring them produces phantom overflow. Skip them.
        if (el.closest('details:not([open])')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.right > viewportWidth + 2 || rect.left < -2) {
          // Ignore descendants of intentional horizontal scrollers.
          let parent = el.parentElement;
          let inScroller = false;
          while (parent && parent !== document.body) {
            const ps = getComputedStyle(parent);
            if (
              ps.overflowX === 'auto' ||
              ps.overflowX === 'scroll' ||
              ps.overflowX === 'hidden' ||
              ps.overflowX === 'clip'
            ) {
              inScroller = true;
              break;
            }
            parent = parent.parentElement;
          }
          if (!inScroller) {
            offenders.push({
              tag: el.tagName.toLowerCase(),
              cls: String(el.className).slice(0, 120),
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              text: (el.textContent ?? '').trim().slice(0, 60),
            });
          }
        }
      }
      const h1s = [...document.querySelectorAll('h1')].map((el) => (el.textContent ?? '').trim());
      return {
        viewportWidth,
        scrollWidth,
        overflow: scrollWidth - viewportWidth,
        h1s,
        offenders: offenders.slice(0, 6),
        header: Boolean(document.querySelector('header')),
        navLinks: document.querySelectorAll('header nav a').length,
      };
    });

    const row = { vp: vp.name, route, status, ...result, errors: [...errors] };
    if (status === 404) {
      row.errors = row.errors.filter((error) => !error.includes('Failed to load resource'));
    }
    if (result.overflow > 1 || result.offenders.length || row.errors.length || !result.h1s.length) {
      findings.push(row);
    }

    if (
      (vp.name === 'mobile-375' || vp.name === 'desktop-1440') &&
      ['home', 'discover', 'news', 'article', 'markets', 'asset', 'events', 'creators', 'pricing', 'standards', 'login'].includes(name)
    ) {
      await page.screenshot({
        path: path.join(shots, `${name}-${vp.name}.png`),
        fullPage: false,
      });
    }
  }
  await context.close();
}

await browser.close();
await fs.writeFile(path.join(shots, 'findings.json'), JSON.stringify(findings, null, 2));
console.log(`Audited ${routes.length} routes x ${viewports.length} viewports.`);
console.log(`Findings: ${findings.length}`);
for (const f of findings) {
  console.log(
    [
      f.vp,
      f.route,
      `status=${f.status ?? 'n/a'}`,
      `overflow=${f.overflow ?? 'n/a'}`,
      f.h1s ? `h1=${f.h1s.length}` : '',
      f.errors?.length ? `errors=${f.errors.length}` : '',
      f.offenders?.length ? `offenders=${f.offenders.length}` : '',
    ]
      .filter(Boolean)
      .join(' | '),
  );
  for (const o of f.offenders ?? []) {
    console.log(`   -> ${o.tag}.${o.cls} [${o.left},${o.right}] ${o.text}`);
  }
  for (const e of f.errors ?? []) console.log(`   !! ${e}`);
}
