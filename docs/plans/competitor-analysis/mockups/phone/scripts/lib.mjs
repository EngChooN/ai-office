import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
export const BASE = 'http://localhost:5398/mobile-preview.html';
export async function open(q = '', w = 360, h = 800, extra = {}) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', ...extra });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(`${BASE}?lang=ko&tips=0${q ? '&' + q : ''}`);
  await p.waitForTimeout(2500);
  return { b, p };
}
export async function texts(p) {
  return p.evaluate(() => document.body.innerText.slice(0, 3000));
}
export const OUT = '/Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/phone';
import fs from 'node:fs';
export async function shot(p, dir, name) {
  fs.mkdirSync(`${OUT}/${dir}`, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/${dir}/${name}.png` });
  console.log('saved', dir, name);
}
export const hideIsland = (p) => p.evaluate(() => {
  document.querySelectorAll('div,section').forEach(d => { const r = d.getBoundingClientRect(); if (/물어요/.test(d.textContent) && r.top < 40 && r.height < 70 && r.height > 30) { d.style.visibility = 'hidden'; d.style.pointerEvents = 'none'; } });
});
