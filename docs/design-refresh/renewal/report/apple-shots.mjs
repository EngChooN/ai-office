// 애플식 겉모습 진행 사진: node apple-shots.mjs page/state[@w] … → apple-shots/<page>-<state>-<w>.png
// 폰(390)은 844 높이 한 화면, 820·1400은 해당 높이 한 화면. --full이면 전체 길이
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const require = createRequire(path.join(os.homedir(), 'gwanak-hiking', 'node_modules', 'x.js'));
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const full = args.includes('--full');
const H = { 360: 780, 390: 844, 820: 1180, 1400: 900 };
const browser = await chromium.launch();
for (const a of args.filter((x) => !x.startsWith('--'))) {
  const [ps, w = '390'] = a.split('@');
  const [p, s] = ps.split('/');
  const page = await browser.newPage({ viewport: { width: +w, height: H[w] }, deviceScaleFactor: 2 });
  await page.goto(`file://${path.join(here, 'frame.html')}?k=a&p=${p}&s=${s}`);
  await page.waitForTimeout(300);
  const out = path.join(here, 'apple-shots', `${p}-${s}-${w}.png`);
  await page.screenshot({ path: out, fullPage: full });
  console.log(out);
  await page.close();
}
await browser.close();
