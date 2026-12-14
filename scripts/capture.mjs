import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.AUDIT_BASE_URL ?? 'http://127.0.0.1:3300';
const shots = path.join(process.cwd(), '.audit-shots');
await fs.mkdir(shots, { recursive: true });
const routes = [
  ['home', '/'],
  ['news', '/news'],
  ['events', '/events'],
  ['discover', '/discover'],
  ['markets', '/markets'],
  ['creators', '/creators'],
  ['pricing', '/pricing'],
  ['standards', '/standards'],
  ['article', '/news/solanas-consumer-payments-stack-is-quietly-maturing'],
];
const widths = [768, 1366];

const browser = await chromium.launch({ channel: 'chrome' });
for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: width > 900 ? 900 : 1024 } });
  for (const [name, route] of routes) {
    await page.goto(BASE + route, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shots, `${name}-${width}.png`), fullPage: false });
  }
  await page.close();
}
await browser.close();
console.log('captured');
