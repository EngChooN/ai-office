// 폰(390폭) 기준 검사: 16px 미만 글자 / 48×48px 미만 조작 영역 / 조작 영역 사이 8px 미만 / 알림이 조작 영역을 가림.
// 사용: node phone-check.mjs a                 (전체)
//       node phone-check.mjs a today inbox     (특정 페이지만)
//       node phone-check.mjs a --list          (칸마다 문제 요소를 적음)
//       node phone-check.mjs a --w=820         (태블릿 폭: 알림 가림·접기만)
// 세는 법
//  - 글자: 보이는 요소 중 글자(텍스트 노드)를 직접 가진 요소의 계산된 글자 크기 < 16px.
//    빼는 것: svg 안, aria-hidden 안(그림·꾸밈), .sk(회색 줄), .pv-shot·.map(축소 그림).
//  - 조작 영역: button, a, summary, input, select, 체크·라디오·스위치를 품은 label(입력칸 제목 label은 뺌), [role=button|tab|switch|checkbox|radio|menuitem|option], .bn, .fchip, .tap.
//    다른 조작 영역 안에 들어 있는 것은 바깥 것만 잰다(라벨째 누르는 체크 등). 가로·세로 둘 다 48px 이상이어야 함.
//    disabled 도 잰다(크기는 같아야 하므로). 빼는 것: aria-hidden·inert 안, .pv-shot·.map 안, 닫힌 접기 안쪽, 창(또는 폰 아래 시트의 어두운 막)이 열렸을 때 뒤 화면, 크기 0.
//    스크롤 영역 밖으로 완전히 넘어간 것도 뺀다(조금이라도 보이면 잰다).
//    위 막대·아래 메뉴·창 아래 버튼 줄처럼 고정된 층과 본문 사이 간격은 재지 않는다(본문이 그 밑으로 스크롤됨).
//  - 간격: 서로 포함 관계가 아닌 두 조작 영역의 가장 가까운 거리 < 8px. 같은 .tabs/.bnav/.seg 묶음 안 이웃은
//    붙어 있는 한 덩어리 분절 버튼이라 뺀다(한 칸씩 48px 이상은 위에서 따로 잰다). 위아래로 붙은 목록 줄(둘 다 폭 280·높이 48 이상)도 뺀다.
//  - 알림 가림: 떠 있는(fixed) .toast 가 바깥의 조작 영역이나 글자(실제 글자 줄 영역)와 겹치면 그 칸을 '가림'으로 센다.
//  - --w=820(또는 1400): 그 폭에서 알림 가림·접기 눌림만 센다(글자 16px·48px·간격은 폰 규격이라 390에서만).
//  - 접기 눌림: 보이는 접기(summary)를 화면 가운데로 스크롤한 뒤 그 가운데 점에 실제로 닿는 요소가 접기 자신인지 본다(알림 등을 닫지 않은 상태).
//    창(.overlay)이 열려 있으면 창 안의 접기만 본다(뒤 화면은 창이 덮는 게 맞음).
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
const phone = W < 768;

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(here, 'pages.js'), 'utf8'), ctx);
const M = ctx.window.MANIFEST;
const pages = M.pages.filter((p) => !only.length || only.includes(p.id));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: M.heights[W] }, deviceScaleFactor: 1 });
let cells = 0;
const tot = { sums: 0, sumBlocked: 0, fontCells: 0, fontEls: 0, tapEls: 0, tapCells: 0, gapPairs: 0, gapCells: 0, coverCells: 0 };
const lines = [];
for (const pg of pages) {
  for (const st of pg.states) {
    cells++;
    await page.goto(`file://${path.join(here, 'frame.html')}?k=${plan}&p=${pg.id}&s=${st.id}`);
    await page.waitForTimeout(60);
    const r = await page.evaluate((phone) => {
      // 창(.overlay)이 열리면 뒤 화면은 창이 덮으므로 뺀다. 닫힌 접기 안쪽(펼치기 전엔 안 보임)도 뺀다
      // 창(.overlay)이나 폰 아래 시트의 어두운 막(-veil)이 보이면 뒤 화면(.app)은 누를 수 없으니 뺀다
      const ovl = document.querySelector('.overlay') || [...document.querySelectorAll('.board-veil, .results-veil, .staff-panel-sheet')].some((v) => v.getClientRects().length);
      const skipF = (el) => el.closest('svg, .sk, .pv-shot, .map, details:not([open]) > :not(summary)') || (el.closest('[aria-hidden="true"], [inert]') && !(ovl && el.closest('.app')));
      const skip = (el) => el.closest('svg, [aria-hidden="true"], [inert], .sk, .pv-shot, .map, details:not([open]) > :not(summary)') || (ovl && el.closest('.app'));
      const shown = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
      const lab = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} "${(el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 20)}"`;
      // 글자
      const small = [];
      for (const el of document.body.querySelectorAll('*')) {
        if (skipF(el) || !shown(el)) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!own) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (phone && fs < 15.95) small.push(`${fs}px ${lab(el)}`);
      }
      // 조작 영역
      const SEL = 'button, a, summary, input, select, label:has(input, .rd, .cb, .sw, [class*="-cb"], [class*="-sw"], [role]), [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=option], [role=slider], .bn, .fchip, .tap';
      // 스크롤 영역 밖으로 완전히 넘어가 안 보이는 것은 그 순간 누를 수 없으니 뺀다(조금이라도 보이면 잰다)
      const clipped = (el) => { const b = el.getBoundingClientRect(); for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { if (!/(auto|scroll|hidden)/.test(getComputedStyle(p).overflowY)) continue; const c = p.getBoundingClientRect(); if (b.bottom <= c.top || b.top >= c.bottom) return true; } return false; };
      const all = [...document.body.querySelectorAll(SEL)].filter((el) => !skip(el) && shown(el) && !clipped(el));
      const targets = all.filter((el) => !all.some((o) => o !== el && o.contains(el)));
      const tiny = [];
      const boxes = targets.map((el) => ({ el, b: el.getBoundingClientRect(), grp: el.closest('.tabs, .bnav, .seg') }));
      for (const { el, b } of boxes) if (phone && (b.width < 47.5 || b.height < 47.5)) tiny.push(`${Math.round(b.width)}×${Math.round(b.height)} ${lab(el)}`);
      const gaps = [];
      for (let i = 0; phone && i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], c = boxes[j];
        if (a.grp && a.grp === c.grp) continue;
        // 위아래로 붙은 목록 줄(둘 다 폭 280px 이상·높이 48px 이상)은 구분선으로 나뉜 한 목록이라 뺀다
        const rowish = (x) => x.b.width >= 280 && x.b.height >= 47.5;
        if (rowish(a) && rowish(c) && (Math.abs(a.b.bottom - c.b.top) < 8 || Math.abs(c.b.bottom - a.b.top) < 8)) continue;
        const dx = Math.max(0, Math.max(a.b.left, c.b.left) - Math.min(a.b.right, c.b.right));
        const dy = Math.max(0, Math.max(a.b.top, c.b.top) - Math.min(a.b.bottom, c.b.bottom));
        // 서로 다른 고정 층(아래 메뉴 등)과 본문은 화면에서 실제로 겹쳐 보이지 않을 수 있으니 같은 흐름끼리만
        const LAYER = '.bnav, .actbar, .toast-host, .appbar, .dlg .da, .main:has(.room)>.toast-band'; // 방 화면의 알림 띠는 위에 떠 있는 층
        const fa = a.el.closest(LAYER), fc = c.el.closest(LAYER);
        if (fa !== fc) continue;
        if (Math.max(dx, dy) < 7.5) gaps.push(`${lab(a.el)} ↔ ${lab(c.el)} ${Math.round(Math.max(dx, dy))}px`);
      }
      // 알림 가림
      const covers = [];
      const texts = [...document.body.querySelectorAll('*')].filter((el) => !skipF(el) && shown(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
      for (const t of document.querySelectorAll('.toast')) {
        if (!shown(t)) continue;
        const tb = t.getBoundingClientRect();
        if (getComputedStyle(t.closest('.toast-host') || t).position !== 'fixed') continue;
        for (const { el, b } of boxes) {
          if (t.contains(el) || el.closest('.bnav, .actbar')) continue;
          if (b.left < tb.right && b.right > tb.left && b.top < tb.bottom && b.bottom > tb.top) covers.push(lab(el));
        }
        // 글자는 요소 상자가 아니라 실제 글자 줄 영역(Range)으로 잰다(짧은 제목의 빈 오른쪽은 가려도 괜찮음)
        for (const el of texts) {
          if (t.contains(el) || el.contains(t) || el.closest('.bnav, .actbar')) continue;
          const rects = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { const rg = document.createRange(); rg.selectNodeContents(n); return [...rg.getClientRects()]; });
          if (rects.some((b) => b.left < tb.right && b.right > tb.left && b.top < tb.bottom && b.bottom > tb.top)) covers.push('글자 ' + lab(el));
        }
      }
      // 접기 눌림
      const ov = document.querySelector('.overlay');
      let sums = 0; const blocked = [];
      for (const sm of document.querySelectorAll('summary')) {
        if (skip(sm) || !shown(sm) || (ov && !ov.contains(sm))) continue;
        sums++;
        sm.scrollIntoView({ block: 'center' });
        const b = sm.getBoundingClientRect();
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        if (!hit || !sm.contains(hit)) blocked.push(`${lab(sm)} ← ${hit ? lab(hit) : '없음'}`);
      }
      scrollTo(0, 0);
      return { small, tiny, gaps, covers, sums, blocked };
    }, phone);
    const where = `${pg.id}/${st.id}`;
    if (r.small.length) { tot.fontCells++; tot.fontEls += r.small.length; }
    if (r.tiny.length) { tot.tapCells++; tot.tapEls += r.tiny.length; }
    if (r.gaps.length) { tot.gapCells++; tot.gapPairs += r.gaps.length; }
    if (r.covers.length) tot.coverCells++;
    tot.sums += r.sums; tot.sumBlocked += r.blocked.length;
    if (list && (r.small.length || r.tiny.length || r.gaps.length || r.covers.length || r.blocked.length)) {
      lines.push(where);
      for (const s of r.small.slice(0, 6)) lines.push('   글자 ' + s);
      if (r.small.length > 6) lines.push(`   글자 …외 ${r.small.length - 6}`);
      for (const s of r.tiny.slice(0, 6)) lines.push('   조작 ' + s);
      if (r.tiny.length > 6) lines.push(`   조작 …외 ${r.tiny.length - 6}`);
      for (const s of r.gaps.slice(0, 4)) lines.push('   간격 ' + s);
      if (r.gaps.length > 4) lines.push(`   간격 …외 ${r.gaps.length - 4}`);
      if (r.covers.length) lines.push('   가림 ' + r.covers.slice(0, 3).join(', '));
      for (const s of r.blocked) lines.push('   접기 막힘 ' + s);
    }
  }
}
await browser.close();
for (const l of lines) console.log(l);
console.log(`${plan} ${phone ? '폰' : '폭'} ${W}: 칸 ${cells}개 | 16px 미만 글자 ${tot.fontCells}칸(${tot.fontEls}개) | 48px 미만 조작 ${tot.tapEls}개(${tot.tapCells}칸) | 8px 미만 간격 ${tot.gapPairs}쌍(${tot.gapCells}칸) | 알림 가림 ${tot.coverCells}칸 | 접기 ${tot.sums}곳 중 못 누름 ${tot.sumBlocked}곳`);
process.exit(tot.fontCells + tot.tapEls + tot.gapPairs + tot.coverCells + tot.sumBlocked ? 1 : 0);
