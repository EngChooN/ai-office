// 사용: node shot.mjs  → ../staff-panel-chat-full.png (+ 확인용 /tmp/spc/*.png)
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(process.env.HOME + '/gwanak-hiking/package.json');
const { chromium } = require('playwright');
const dir = path.dirname(fileURLToPath(import.meta.url));
const url = 'file://' + path.resolve(dir, '../index.html') + '?cap=1';
fs.mkdirSync('/tmp/spc', { recursive: true });
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1520, height: 1000 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(url); await p.waitForTimeout(1500);
const ov = await p.evaluate(() => [...document.querySelectorAll('.phone,.sp')].filter(e => e.scrollWidth > e.clientWidth + 1).length);
console.log('오류', errs.length, errs.slice(0, 3), '가로 넘침 장면', ov, '문서폭', await p.evaluate(() => document.documentElement.scrollWidth));
await p.screenshot({ path: path.resolve(dir, '../staff-panel-chat-full.png'), fullPage: true });
for (const s of ['snow','s1','s2','s3']) { const e = await p.$('#' + s); await e.screenshot({ path: `/tmp/spc/${s}.png` }); }
await b.close();
