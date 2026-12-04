// 폰 가로 스크롤 줄 검사(대표 12-04): 탭바·칩 줄이 가로로 넘치면 목록으로 알린다.
// 넘치는 줄은 (1) 스크롤을 없애거나 (2) .hscroll 안의 떨어진 유리 버튼(.hscroll .tabs → 공통 규칙) + 양 끝 페이드여야 한다.
// 문제: 넘치는데 .hscroll 밖(잘려 보임) / .hscroll 안인데 회색 트랙 알약 묶음(배경 있는 .tabs·.seg)
// 사용: node hscroll-check.mjs a [페이지…] [--w=390] [--list]  (360폭도 같이 보려면 --w=360)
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
const list = args.includes('--list');
const [plan = 'a', ...only] = args.filter((a) => !a.startsWith('--'));
const W = Number((args.find((a) => a.startsWith('--w=')) || '--w=390').slice(4));

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(here, 'pages.js'), 'utf8'), ctx);
const pages = ctx.window.MANIFEST.pages.filter((p) => !only.length || only.includes(p.id));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: 844 } });
const rows = []; const bad = [];
for (const pg of pages) {
  for (const st of pg.states) {
    await page.goto(`file://${path.join(here, 'frame.html')}?k=${plan}&p=${pg.id}&s=${st.id}`);
    await page.waitForTimeout(60);
    const r = await page.evaluate(() => {
      const out = [];
      const shown = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length; };
      for (const el of document.querySelectorAll('.tabs, .seg, .chips, .chiprow, .hscroll')) {
        if (!shown(el) || el.closest('.pv-shot, [aria-hidden="true"]')) continue;
        if (el.matches('.hscroll') ? false : el.closest('.hscroll')) continue; // 안쪽 줄은 .hscroll 쪽에서 본다
        const sc = el.matches('.hscroll') ? el : el;
        if (sc.scrollWidth <= sc.clientWidth + 1) continue;
        const cs = getComputedStyle(sc);
        const scrolls = /auto|scroll/.test(cs.overflowX);
        const inner = el.matches('.hscroll') ? el.querySelector('.tabs, .seg') : null;
        const track = inner && getComputedStyle(inner).backgroundColor !== 'rgba(0, 0, 0, 0)';
        const name = `${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).slice(0, 3).join('.')} "${el.innerText.trim().replace(/\s+/g, ' ').slice(0, 24)}"`;
        out.push({ name, scrolls, track, kind: inner ? 'tabs' : 'chips' });
      }
      return out;
    });
    for (const x of r) {
      const tag = `${pg.id}/${st.id}@${W} ${x.name}`;
      rows.push(`${tag} (${x.kind})`);
      if (!x.scrolls) bad.push(`잘림(스크롤 아님) ${tag}`);
      else if (x.track) bad.push(`회색 트랙 알약이 스크롤됨 ${tag}`);
    }
  }
}
await browser.close();
console.log(`가로로 넘치는 줄 ${rows.length}개`);
for (const r of (list ? rows : rows.slice(0, 40))) console.log('  ' + r);
console.log(`문제 ${bad.length}건`);
for (const b of (list ? bad : bad.slice(0, 20))) console.log('  ' + b);
