// 파란 꽉 찬 버튼(.btn.primary) 개수 세기: 화면에 보이는 것 기준, 3개 이상인 칸만 출력.
// 사용: node primary-count.mjs [페이지…] [--w=1400] [--all]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const require = createRequire(path.join(os.homedir(), 'gwanak-hiking', 'node_modules', 'x.js'));
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const all = args.includes('--all');
const wArg = args.find((a) => a.startsWith('--w='));
const only = args.filter((a) => !a.startsWith('--'));
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(here, 'pages.js'), 'utf8'), ctx);
const M = ctx.window.MANIFEST;
const widths = wArg ? [Number(wArg.slice(4))] : M.widths;
const browser = await chromium.launch();
let hits = 0;
for (const pg of M.pages.filter((p) => !only.length || only.includes(p.id))) {
  for (const st of pg.states) {
    const row = [];
    for (const w of widths) {
      const page = await browser.newPage({ viewport: { width: w, height: M.heights[w] } });
      await page.goto(`file://${path.join(here, 'frame.html')}?k=a&p=${pg.id}&s=${st.id}`);
      await page.waitForTimeout(60);
      const labels = await page.evaluate(() => [...document.querySelectorAll('.btn.primary')].filter((b) => {
        const cs = getComputedStyle(b); const r = b.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && !b.disabled && !b.classList.contains('is-disabled') && !b.closest('[hidden],[aria-hidden="true"]');
      }).map((b) => b.innerText.trim().replace(/\s+/g, ' ').slice(0, 14)));
      await page.close();
      if (labels.length >= 3 || all) row.push(`@${w} ${labels.length}: ${labels.join(' | ')}`);
    }
    if (row.length) { hits++; console.log(`${pg.id}/${st.id}\n  ${row.join('\n  ')}`); }
  }
}
await browser.close();
console.log(`\n3개 이상 칸: ${hits}`);
