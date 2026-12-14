import { chromium } from '@playwright/test';
const BASE = process.env.AUDIT_BASE_URL ?? 'http://127.0.0.1:3300';
const route = process.env.AUDIT_ROUTE ?? '/';
const width = Number(process.env.AUDIT_WIDTH ?? 375);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height: 900 } });
await page.goto(BASE + route, { waitUntil: 'load' });
await page.waitForTimeout(600);
const data = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (el.scrollWidth > el.clientWidth + 1) {
      out.push({
        tag: el.tagName.toLowerCase(),
        cls: String(el.className).slice(0, 120),
        rect: [Math.round(r.left), Math.round(r.right), Math.round(r.width)],
        sw: el.scrollWidth,
        cw: el.clientWidth,
        ox: getComputedStyle(el).overflowX,
        text: (el.textContent ?? '').trim().slice(0, 40),
      });
    }
  }
  return out;
});
console.log(JSON.stringify(data, null, 2));
await browser.close();
