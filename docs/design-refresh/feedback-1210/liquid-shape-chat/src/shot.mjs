// 시안 캡처: node shot.mjs [full]
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('/Users/joonyoung/gwanak-hiking/package.json');
const { chromium } = require('playwright-core');
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(dir, '..');
const url = 'file://' + path.join(out, 'index.html') + '?auto=0&cap=1';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1520, height: 1000 }, deviceScaleFactor: 2 });
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(url);
await p.waitForTimeout(800);
console.log('errors', errs);
console.log('corner-shape', await p.evaluate(() => CSS.supports('corner-shape', 'superellipse(2)')));
await p.locator('#cap-phone').screenshot({ path: path.join(out, 'compare-phone-ref.png') });
await p.locator('#cap-pc').screenshot({ path: path.join(out, 'compare-pc-1400.png') });
if (process.argv[2] === 'full') {
  for (const [sel, name] of [['#shape-blocks', 'chk-shapes.png'], ['#outl', 'chk-outl.png'], ['#inputs', 'chk-inputs.png'], ['#tops', 'chk-tops.png']])
    await p.locator(sel).screenshot({ path: path.join(dir, name) });
}
await b.close();
