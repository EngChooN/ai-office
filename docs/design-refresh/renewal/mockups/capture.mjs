// 단독 HTML을 열어 부품 영역과 16개 화면(4폭 × 4단계)을 실제 크기로 찍고 가로 넘침을 검사한다.
// 사용: node capture.mjs a   (playwright는 ~/gwanak-hiking/node_modules 것을 쓴다)
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(path.join(os.homedir(), 'gwanak-hiking', 'node_modules', 'x.js'));
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const keys = process.argv.slice(2).length ? process.argv.slice(2) : ['a', 'b', 'c'];

const browser = await chromium.launch();
let failed = false;
for (const k of keys) {
  const file = path.join(here, `components-${k}.html`);
  const outDir = path.join(here, 'captures', k);
  fs.mkdirSync(outDir, { recursive: true });
  const errors = [];
  const external = [];
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => { if (!/^(file|data|about|blob):/.test(r.url())) external.push(r.url()); });
  await page.goto('file://' + file + '?full=1');
  await page.waitForTimeout(300);

  // 문서 자체의 가로 넘침 (보기 화면 1440, 390)
  const docOverflow = {};
  for (const w of [1440, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(100);
    docOverflow[w] = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  const comp = await page.$('#components');
  if (comp) await comp.screenshot({ path: path.join(outDir, 'components.png') });
  const tokens = await page.$('#tokens');
  if (tokens) await tokens.screenshot({ path: path.join(outDir, 'tokens.png') });

  const screens = await page.$$('.screen[data-w][data-step]');
  const report = [];
  for (const s of screens) {
    const info = await s.evaluate((el) => {
      const w = Number(el.dataset.w);
      let wide = null;
      for (const n of el.querySelectorAll('*')) {
        const r = n.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        if (r.width && (r.right - box.left > w + 1 || r.left < box.left - 1)) { wide = (n.className || n.tagName).toString().slice(0, 40); break; }
      }
      return { w, step: el.dataset.step, scrollW: el.scrollWidth, clientW: el.clientWidth, width: el.getBoundingClientRect().width, wide };
    });
    const name = `${info.w}-${info.step}.png`;
    await s.screenshot({ path: path.join(outDir, name) });
    const ok = info.scrollW <= info.clientW + 1 && Math.abs(info.width - info.w) < 1 && !info.wide;
    if (!ok) failed = true;
    report.push(`${ok ? 'ok ' : 'NG '} ${name} 폭${info.width} scroll${info.scrollW}/${info.clientW}${info.wide ? ' 튀어나감:' + info.wide : ''}`);
  }
  if (screens.length !== 16) { failed = true; report.push(`NG 화면 수 ${screens.length} (16이어야 함)`); }
  for (const w of [1440, 390]) if (docOverflow[w] > 0) { failed = true; report.push(`NG 문서 가로 넘침 ${w}: ${docOverflow[w]}px`); }
  if (errors.length) { failed = true; report.push('NG 스크립트 오류: ' + errors.join(' | ')); }
  if (external.length) { failed = true; report.push('NG 외부 요청: ' + external.join(' ')); }
  if (!comp) { failed = true; report.push('NG #components 없음'); }
  console.log(`== ${k}\n` + report.join('\n'));
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
