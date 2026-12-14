import { chromium } from '@playwright/test';

const BASE = process.env.AUDIT_BASE_URL ?? 'http://127.0.0.1:3300';
const routes = (process.env.AUDIT_ROUTES ?? '/,/news,/search?q=solana').split(',');
const width = Number(process.env.AUDIT_WIDTH ?? 375);

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height: 900 } });

for (const route of routes) {
  await page.goto(BASE + route, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const data = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const clipped = (el) => {
      let p = el.parentElement;
      while (p && p !== document.body) {
        const s = getComputedStyle(p);
        if (['hidden', 'auto', 'scroll', 'clip'].includes(s.overflowX)) return true;
        p = p.parentElement;
      }
      return false;
    };
    const offenders = [];
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.right > vw + 1 && !clipped(el)) {
        offenders.push({
          tag: el.tagName.toLowerCase(),
          cls: String(el.className).slice(0, 160),
          left: Math.round(r.left),
          right: Math.round(r.right),
          w: Math.round(r.width),
          text: (el.textContent ?? '').trim().slice(0, 50),
          depth: (() => { let d = 0, p = el; while (p.parentElement) { d++; p = p.parentElement; } return d; })(),
        });
      }
    }
    offenders.sort((a, b) => a.depth - b.depth);
    const scrollers = [...document.querySelectorAll('body *')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
      .slice(0, 12)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        cls: String(el.className).slice(0, 140),
        sw: el.scrollWidth,
        cw: el.clientWidth,
        ox: getComputedStyle(el).overflowX,
        text: (el.textContent ?? '').trim().slice(0, 50),
      }));
    return {
      html: { sw: document.documentElement.scrollWidth, cw: vw },
      body: { sw: document.body.scrollWidth, cw: document.body.clientWidth, ox: getComputedStyle(document.body).overflowX },
      offenders: offenders.slice(0, 15),
      scrollers,
    };
  });
  console.log(`\n### ${route} @${width}`);
  console.log('html', data.html, 'body', data.body);
  console.log('offenders:');
  for (const o of data.offenders) console.log(`  ${o.depth} ${o.tag}.${o.cls} [${o.left},${o.right}] w=${o.w} :: ${o.text}`);
  console.log('scrollers:');
  for (const s of data.scrollers) console.log(`  ${s.tag}.${s.cls} sw=${s.sw} cw=${s.cw} ox=${s.ox} :: ${s.text}`);
}
await browser.close();
