// 모양 검사(대표 12-04 지적 4가지). 사용: node shape-check.mjs a [페이지…] [--w=390,1400] [--list]
// 1) 모서리 단계: 카드·상자·입력칸 역할 요소의 모서리가 --r-card·--r-in·알약(≥ 짧은 변의 절반)·0 중 하나인지
//    역할 = 아래 선택자 또는 '배경이나 그림자가 있고 120×40 이상인 블록'
//    뺀 것(장식): .glass와 그 안, img·svg·canvas, 원(50%)·48 이하 정사각, 미리보기 축소판(.pv-shot·.map·cqw 시안), 스켈레톤(.sk),
//    말풍선(.bub·.cm-txt·비서 말풍선 .sb — 꼬리 모서리 4px), 얼굴 그림(.av), 진행 막대(.progress)·표시(.mark), 폰 아래 시트 아래쪽 두 모서리(0), 사무실 지도 위 요소
// 2) 입력칸 모양: .inp·textarea·.chat-inp·…-sel 은 테두리 0·불투명 흰 바탕 금지, 한 줄(<64)은 알약, 여러 줄은 --r-in
// 3) 카드 안 알약 묶음 여백: .tabs·.seg·.chips·.chiprow 에서 가장 가까운 판(.pane·.card·.win·.dlg·.sheet)의 안쪽 가장자리까지
//    위·왼·오른 거리가 최소(폰 10, 그 외 12) 이상. 판이 화면 전체(폰 대화방 등, 모서리 0)면 화면 가장자리 기준 같은 값
// 4) 폰 머리 색: 390에서 흰 바탕 대화 화면(.room)의 .appbar는 --surface(흰 머리), 그 밖은 바탕 투명 + ::before 흐림(PC 머리와 같은 방식)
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
const WS = (args.find((a) => a.startsWith('--w=')) || '--w=390,1400').slice(4).split(',').map(Number);

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(here, 'pages.js'), 'utf8'), ctx);
const pages = ctx.window.MANIFEST.pages.filter((p) => !only.length || only.includes(p.id));

const browser = await chromium.launch();
const out = { radius: [], input: [], inset: [], head: [] };
let cells = 0;
for (const W of WS) {
  const page = await browser.newPage({ viewport: { width: W, height: W < 768 ? 844 : 900 } });
  for (const pg of pages) {
    for (const st of pg.states) {
      cells++;
      await page.goto(`file://${path.join(here, 'frame.html')}?k=${plan}&p=${pg.id}&s=${st.id}`);
      await page.waitForTimeout(40);
      const r = await page.evaluate((W) => {
        const res = { radius: [], input: [], inset: [], head: [] };
        const root = getComputedStyle(document.documentElement);
        const px = (v) => parseFloat(v) || 0;
        const probe = document.createElement('div'); document.body.append(probe);
        probe.style.cssText = 'position:absolute;width:var(--r-card);height:var(--r-in);background:var(--surface)';
        const RC = probe.getBoundingClientRect().width, RI = probe.getBoundingClientRect().height, SURF = getComputedStyle(probe).backgroundColor; probe.remove();
        const shown = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
        const lab = (el) => `${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).slice(0, 3).join('.')}`;
        const SKIP = '.glass, .gsub, svg, img, canvas, .sk, .pv-shot, .map, .bub, .bub .body, .cm-txt, [class$="-say"] .sb, .av, .progress, .mark, [class*="-site"], [class*="-mini"], .office-stage, .desktop-app, [aria-hidden="true"] .sk';
        const ROLE = '.card, .pane, .win, .sheet, .dlg, .drawer, .toast, .donebox, .failbox, .empty, .stat, .collapse, .hint, .quote, .fileline, .banner, .adv, .inp, textarea, .composer, .chat-inp';
        const okR = (v, w, h) => v === 0 || Math.abs(v - RC) < .6 || Math.abs(v - RI) < .6 || v >= Math.min(w, h) / 2 - .6;
        for (const el of document.body.querySelectorAll('*')) {
          if (!shown(el) || el.closest(SKIP)) continue;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          const rs = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(px);
          if (rs.every((v) => v === 0)) continue;
          if (cs.borderTopLeftRadius.includes('%') || (Math.abs(b.width - b.height) < 2 && b.width <= 48)) continue;
          const bg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.boxShadow !== 'none';
          const role = el.matches(ROLE) || (bg && b.width >= 120 && b.height >= 40 && !el.matches('button, .btn, .fchip, .chip, .badge, .tab, a'));
          if (!role) continue;
          const bad = rs.filter((v) => !okR(v, b.width, b.height));
          if (bad.length) res.radius.push(`${lab(el)} ${rs.join('/')} (${Math.round(b.width)}×${Math.round(b.height)})`);
        }
        for (const el of document.body.querySelectorAll('.inp, textarea, .chat-inp, [class$="-sel"], [class*="-sel "], [class*="catsel"]')) {
          if (!shown(el) || el.closest('.glass, .pv-shot, [class*="-mini"], [class*="-site"]')) continue;
          const cs = getComputedStyle(el); const b = el.getBoundingClientRect(); const r = px(cs.borderTopLeftRadius);
          if (px(cs.borderTopWidth) > 0 && cs.borderTopColor !== 'rgba(0, 0, 0, 0)') res.input.push(`${lab(el)} 테두리 ${cs.borderTopWidth}`);
          if (cs.backgroundColor === 'rgb(255, 255, 255)') res.input.push(`${lab(el)} 불투명 흰 바탕`);
          if (b.height < 64 ? r < b.height / 2 - .6 : Math.abs(r - RI) > .6) res.input.push(`${lab(el)} 모서리 ${r} (높이 ${Math.round(b.height)})`);
        }
        const min = W < 768 ? 10 : 12;
        for (const el of document.body.querySelectorAll('.tabs, .seg, .chips, .chiprow')) {
          if (!shown(el) || el.closest('.glass, .pv-shot, [aria-hidden="true"]')) continue;
          const host = el.parentElement.closest('.pane, .card, .win, .dlg, .sheet');
          if (!host) continue;
          const hb = host.getBoundingClientRect(); const hs = el.closest('.hscroll'); const eb0 = (hs || el).getBoundingClientRect();
          const hcs = hs ? getComputedStyle(hs) : null; // 스크롤 줄은 안쪽 여백까지 친 내용 칸 기준
          const eb = hs ? { top: eb0.top + px(hcs.paddingTop), left: eb0.left + px(hcs.paddingLeft), right: eb0.right - px(hcs.paddingRight) } : eb0;
          const d = { 위: eb.top - hb.top, 왼: eb.left - hb.left, 오른: hb.right - eb.right };
          const far = Object.entries(d).filter(([k, v]) => v < min - .5 && !(k === '위' && v > 40));
          if (far.length) res.inset.push(`${lab(el)} in ${lab(host)} ${far.map(([k, v]) => `${k} ${Math.round(v)}`).join(' ')}`);
        }
        if (W < 768) for (const el of document.querySelectorAll('.appbar')) {
          if (!shown(el)) continue;
          const c = getComputedStyle(el).backgroundColor, b = getComputedStyle(el, '::before');
          if (el.closest('.app:has(.room)')) { if (c !== SURF) res.head.push(`대화 화면 appbar ${c} ≠ ${SURF}(흰 머리)`); }
          else if (c !== 'rgba(0, 0, 0, 0)' || b.display === 'none' || !/blur/.test(b.backdropFilter || b.webkitBackdropFilter)) res.head.push(`appbar 흐림 아님: 바탕 ${c}, ::before ${b.display} ${b.backdropFilter}`);
        }
        return res;
      }, W);
      for (const k of Object.keys(out)) for (const x of r[k]) out[k].push(`${pg.id}/${st.id}@${W} ${x}`);
    }
  }
  await page.close();
}
await browser.close();
const names = { radius: '모서리 단계 밖', input: '입력칸 모양', inset: '카드 안 알약 여백 부족', head: '폰 머리 규칙 다름' };
let total = 0;
console.log(`칸 ${cells}개(폭 ${WS.join('·')})`);
for (const [k, n] of Object.entries(names)) {
  const uniq = [...new Set(out[k])]; total += uniq.length;
  console.log(`${n}: ${uniq.length}건`);
  for (const x of (list ? uniq : uniq.slice(0, 12))) console.log('   ' + x);
}
console.log(`합계 ${total}건`);
