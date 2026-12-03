// 보고서 칸 검사: 빈칸 / 가로 스크롤 / 글자 잘림 / 화면 밖으로 나간 요소 / 스크립트 오류 / 외부 연결.
// 사용: node check.mjs a                 (안 A 전체)
//       node check.mjs a today inbox     (특정 페이지만)
//       node check.mjs a today --shots   (captures/<안>/<페이지>/<상황>-<폭>.png 저장)
// playwright는 ~/gwanak-hiking/node_modules 것을 쓴다.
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
const shots = args.includes('--shots');
const [plan = 'a', ...only] = args.filter((a) => !a.startsWith('--'));

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(here, 'pages.js'), 'utf8'), ctx);
const M = ctx.window.MANIFEST;
const pages = M.pages.filter((p) => !only.length || only.includes(p.id));

const browser = await chromium.launch();
const problems = [];
let cells = 0;
for (const pg of pages) {
  const file = path.join(here, plan, `${pg.id}.js`);
  if (!fs.existsSync(file)) { problems.push(`빈칸  ${pg.id}: 페이지 파일 없음 (${plan}/${pg.id}.js)`); continue; }
  for (const w of M.widths) {
    const page = await browser.newPage({ viewport: { width: w, height: M.heights[w] }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('request', (r) => { if (!/^(file|data|about|blob):/.test(r.url())) errors.push('외부 연결 ' + r.url()); });
    for (const st of pg.states) {
      cells++;
      const where = `${pg.id}/${st.id}@${w}`;
      errors.length = 0;
      await page.goto(`file://${path.join(here, 'frame.html')}?k=${plan}&p=${pg.id}&s=${st.id}`);
      await page.waitForTimeout(80);
      const r = await page.evaluate(() => {
        const out = { missing: document.body.dataset.missing === '1', hscroll: document.documentElement.scrollWidth - innerWidth, clipped: [], outside: [], emptyBody: !document.body.innerText.trim() };
        const ok = (el) => el.closest('.hscroll, .clamp2, .clamp3, svg, .map, .pv-shot, .progress, .sk');
        const label = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} "${(el.innerText || '').trim().slice(0, 24)}"`;
        for (const el of document.body.querySelectorAll('*')) {
          if (ok(el)) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const rect = el.getBoundingClientRect();
          if (!rect.width) continue;
          if ((rect.right > innerWidth + 1 || rect.left < -1) && cs.position !== 'fixed') out.outside.push(label(el));
          const hides = cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap';
          if (hides && el.innerText && el.scrollWidth > el.clientWidth + 1 && el.children.length < 4) out.clipped.push(label(el));
          if (cs.overflowY === 'hidden' && el.innerText && el.scrollHeight > el.clientHeight + 2 && !el.matches('.app, body, html, .pane, .card, .dlg')) out.clipped.push(label(el) + ' (세로)');
        }
        out.outside = out.outside.slice(0, 3); out.clipped = out.clipped.slice(0, 3);
        return out;
      });
      if (r.missing || r.emptyBody) problems.push(`빈칸  ${where}`);
      if (r.hscroll > 0) problems.push(`가로  ${where}: ${r.hscroll}px 넘침`);
      for (const c of r.outside) problems.push(`밖    ${where}: ${c}`);
      for (const c of r.clipped) problems.push(`잘림  ${where}: ${c}`);
      for (const e of errors) problems.push(`오류  ${where}: ${e}`);
      if (shots) {
        const dir = path.join(here, 'captures', plan, pg.id);
        fs.mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: path.join(dir, `${st.id}-${w}.png`) });
      }
    }
    await page.close();
  }
}
await browser.close();
console.log(`${plan}: 칸 ${cells}개 검사, 문제 ${problems.length}건`);
for (const p of problems) console.log('  ' + p);
process.exit(problems.length ? 1 : 0);
