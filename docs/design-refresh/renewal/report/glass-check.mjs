// 유리 검사: node glass-check.mjs a [페이지…] [--w=390|820|1400] [--list]
// 칸마다 보이는 .glass와 폰 머리 막대(.appbar, 흐림 바탕)(제목 막대·아래 메뉴·＋ 버튼·행동 막대·왼쪽 메뉴판·PC 머리 막대) 안쪽을 본다.
//  1) 흰 받침: 유리 안 요소의 배경이 흰색에 가깝고(밝기 0.8 이상) 불투명도 0.5 이상이면 문제
//  2) 글자 대비 < 4.5, 아이콘 대비 < 3: 유리 뒤를 가장 불리한 검정으로 두고(흐림이 도와주지 않는 경우)
//     유리 농도(::before 실제 값, 지금 흰 68%·왼쪽 메뉴판 80%) → 유리 안 요소 배경들을 차례로 겹친 색과 글자·아이콘 색을 비교(계산값, 보수적)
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
const M = ctx.window.MANIFEST;
const pages = M.pages.filter((p) => !only.length || only.includes(p.id));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: M.heights[W] }, deviceScaleFactor: 1 });
let cells = 0, glassN = 0, plates = 0, lowText = 0, lowIcon = 0, minText = 99, minIcon = 99, minTextAt = '', minIconAt = '';
const lines = [];
for (const pg of pages) {
  for (const st of pg.states) {
    cells++;
    await page.goto(`file://${path.join(here, 'frame.html')}?k=${plan}&p=${pg.id}&s=${st.id}`);
    await page.waitForTimeout(40);
    const r = await page.evaluate(() => {
      const shown = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
      const rgba = (s) => { const m = (s.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
      const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
      const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const lab = (el) => `${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(' ').filter(Boolean).slice(0, 2).join('.')} "${(el.innerText || el.closest('[aria-label]')?.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 16)}"`;
      const out = { glass: 0, plates: [], text: [], icon: [], minT: 99, minI: 99, minTAt: '', minIAt: '' };
      for (const g of document.querySelectorAll('.glass, .appbar')) { // 폰 머리 막대(흐림 ::before)도 같은 방식
        if (!shown(g)) continue;
        out.glass++;
        let base = over(rgba(getComputedStyle(g, '::before').backgroundColor), { r: 0, g: 0, b: 0, a: 1 });
        const own = rgba(getComputedStyle(g).backgroundColor); if (own.a > 0) base = over(own, base); // 파랑을 입힌 유리 버튼(.btn.primary.glass)은 자기 바탕
        const bgOf = (el) => { const chain = []; for (let e = el; e && e !== g; e = e.parentElement) chain.unshift(e); let c = base; for (const e of chain) { const b = rgba(getComputedStyle(e).backgroundColor); if (b.a > 0) c = over(b, c); } return c; };
        for (const el of g.querySelectorAll('*')) {
          if (!shown(el) || el.closest('.lg, .count')) continue;
          const inner = el.closest('.glass'); if (inner && inner !== g && g.contains(inner)) continue; // 머리 안 유리 버튼은 그 유리에서 따로 잰다 // 파란 로고·숫자 배지는 유리 밖 색 규칙(파랑 위 흰 글자)
          const b = rgba(getComputedStyle(el).backgroundColor);
          if (b.a >= 0.5 && L(b) >= 0.8 && !el.matches('.badge')) out.plates.push(lab(el) + ` 배경 ${getComputedStyle(el).backgroundColor}`);
          if (el.tagName.toLowerCase() === 'svg') {
            const v = cr(rgba(getComputedStyle(el).color), bgOf(el.parentElement));
            if (v < out.minI) { out.minI = v; out.minIAt = lab(el); }
            if (v < 3) out.icon.push(`${v.toFixed(2)} ${lab(el)}`);
            continue;
          }
          if (el.closest('svg')) continue;
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (!own) continue;
          const v = cr(rgba(getComputedStyle(el).color), bgOf(el));
          if (v < out.minT) { out.minT = v; out.minTAt = lab(el); }
          if (v < 4.5) out.text.push(`${v.toFixed(2)} ${lab(el)}`);
        }
      }
      return out;
    });
    const where = `${pg.id}/${st.id}`;
    glassN += r.glass; plates += r.plates.length; lowText += r.text.length; lowIcon += r.icon.length;
    if (r.minT < minText) { minText = r.minT; minTextAt = `${where} ${r.minTAt}`; }
    if (r.minI < minIcon) { minIcon = r.minI; minIconAt = `${where} ${r.minIAt}`; }
    if (list && (r.plates.length || r.text.length || r.icon.length)) {
      lines.push(where);
      for (const s of r.plates.slice(0, 4)) lines.push('   흰 받침 ' + s);
      for (const s of r.text.slice(0, 4)) lines.push('   글자 ' + s);
      for (const s of r.icon.slice(0, 4)) lines.push('   아이콘 ' + s);
    }
  }
}
await browser.close();
for (const l of lines) console.log(l);
console.log(`${plan} 유리 ${W}: 칸 ${cells}개 · 유리 ${glassN}개 | 흰 받침 ${plates}개 | 글자 대비<4.5 ${lowText}개 | 아이콘 대비<3 ${lowIcon}개 | 최저 글자 ${minText.toFixed(2)} (${minTextAt}) · 최저 아이콘 ${minIcon.toFixed(2)} (${minIconAt}) — 뒤가 검정일 때 계산값`);
process.exit(plates + lowText + lowIcon ? 1 : 0);
