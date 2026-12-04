// 분위기 3차 유리 시안 검사. style-v2-check.mjs 에 유리용 검사를 더함:
//  - 반투명 층이 있으면 맨 밑을 검정·흰색으로 바꿔 계산한 최악 대비(보수적 계산)
//  - 실제 합성 화면 픽셀: 유리 안 글자를 지운 캡처에서 글자 자리 픽셀과의 최저 대비
//    (뒤 그대로 / 검정 / 흰색 / 검정·흰 줄무늬 4조건)
//  - 그림 깨짐, 외부 요청, 유리 끔(html.solid) 상태의 글자·누르는 곳·넘침
// 사용: source ~/.nvm/nvm.sh && nvm use 24
//       node style-v2-check.mjs [대상.html] [--json] [--all]
//   대상 기본값: 같은 폴더의 style-v2.html
//   --json : 같은 폴더에 <대상이름>-check.json 저장
//   --all  : 문제 상세를 칸마다 다 출력(기본은 항목당 12건까지)
// 검사: 1) 글자 < 16px  2) 누르는 요소 높이·폭 < 48px  3) 글자 대비 < 4.5 (배경 그림 위는 '측정 불가')
//       4) 폰 가로 넘침(> 390)  5) 테마별 배경-글자 색 조합 목록  6) 첫 button :focus-visible 외곽선 < 2px
// 각 iframe(srcdoc)을 새 페이지로 따로 열어 PC 1400x900, 폰 390x844 에서 검사. 바깥 페이지는 1400 폭으로 한 번.
// playwright는 ~/gwanak-hiking/node_modules 것을 쓴다(report/check.mjs 와 같음).
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(path.join(os.homedir(), 'gwanak-hiking', 'node_modules', 'x.js'));
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const wantJson = args.includes('--json');
const showAll = args.includes('--all');
const target = path.resolve(here, args.find((a) => !a.startsWith('--')) || 'style-v3-glass.html');
if (!fs.existsSync(target)) {
  console.error(`대상 파일 없음: ${target}`);
  process.exit(2);
}

const MIN_FONT = 16, MIN_TAP = 48, MIN_CONTRAST = 4.5, PHONE_W = 390, MIN_OUTLINE = 2;
const VIEW = { pc: { width: 1400, height: 900 }, phone: { width: 390, height: 844 } };

// 페이지 안에서 돌리는 검사. 인자: { phone, phoneW, minFont, minTap, minContrast }
function inspect(o) {
  const parse = (s) => {
    const m = s && s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bot) => {
    const a = top.a + bot.a * (1 - top.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const mix = (k) => (top[k] * top.a + bot[k] * bot.a * (1 - top.a)) / a;
    return { r: mix('r'), g: mix('g'), b: mix('b'), a };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const sel = (el) => {
    const one = (e) => {
      let s = e.tagName.toLowerCase();
      if (e.id) s += '#' + e.id;
      const cls = [...e.classList].slice(0, 2);
      if (cls.length) s += '.' + cls.join('.');
      return s;
    };
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 3; e = e.parentElement) parts.unshift(one(e));
    return parts.join(' > ');
  };
  const textOf = (el) => (el.innerText || el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    }
    const cs = getComputedStyle(el);
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') return false;
    return true;
  };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

  const font = [], tap = [], contrast = [], unmeasurable = [], overflow = [];
  const pairs = {};
  const all = [...document.body.querySelectorAll('*')].filter((e) => !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(e.tagName));

  for (const el of all) {
    if (!ownText(el) || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    if (fs < o.minFont) font.push({ sel: sel(el), text: textOf(el), value: fs + 'px' });

    // 배경 찾기: 조상을 따라 올라가며 불투명 배경까지 층을 모은다
    const layers = [];
    let img = null, base = null;
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage && s.backgroundImage !== 'none') { img = e; break; }
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) {
        if (c.a >= 1) { base = c; break; }
        layers.push(c);
      }
    }
    // 그라데이션 바탕이면 그 안의 모든 색을 밑바탕 후보로(가장 나쁜 값). 그림(url) 바탕은 측정 불가
    let bases = [base || { r: 255, g: 255, b: 255, a: 1 }]; // 끝까지 없으면 흰 캔버스
    if (img) {
      const bi = getComputedStyle(img).backgroundImage;
      if (bi.includes('url(')) { unmeasurable.push({ sel: sel(el), text: textOf(el), value: 'bg-image on ' + sel(img).split(' > ').pop() }); continue; }
      bases = [...(bi.match(/rgba?\([^)]+\)/g) || []), getComputedStyle(img).backgroundColor].map(parse).filter((c) => c && c.a > 0).map((c) => over(c, { r: 255, g: 255, b: 255, a: 1 }));
    }
    let fg0 = parse(cs.color) || { r: 0, g: 0, b: 0, a: 1 };
    let bg, fg, cr = 99;
    for (const b0 of bases) {
      let b = b0; for (let i = layers.length - 1; i >= 0; i--) b = over(layers[i], b);
      const f = fg0.a < 1 ? over(fg0, b) : fg0;
      const c = Math.round(ratio(f, b) * 100) / 100;
      if (c < cr) { cr = c; bg = b; fg = f; }
    }
    if (layers.length && el.closest('.glass')) { // 유리: 맨 밑이 검정·흰색일 때 최악값
      for (const b0 of [{ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }]) {
        let b = b0; for (let i = layers.length - 1; i >= 0; i--) b = over(layers[i], b);
        const c = Math.round(ratio(fg, b) * 100) / 100;
        if (c < cr) { cr = c; bg = b; }
      }
    }
    const key = hex(bg) + ' / ' + hex(fg);
    if (!pairs[key]) pairs[key] = { bg: hex(bg), fg: hex(fg), contrast: cr, count: 0, sample: textOf(el) };
    pairs[key].count++;
    if (cr < o.minContrast) contrast.push({ sel: sel(el), text: textOf(el), value: `${cr} (${hex(fg)} on ${hex(bg)})` });
  }

  // 누르는 요소
  const tappables = new Set(document.body.querySelectorAll('button, summary, a, [role=button], .navitem, .bottomnav > *'));
  for (const el of tappables) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < o.minTap || r.height < o.minTap)
      tap.push({ sel: sel(el), text: textOf(el), value: `${Math.round(r.width)}x${Math.round(r.height)}` });
  }

  // 가로 넘침(폰)
  let scrollWidth = document.scrollingElement.scrollWidth;
  if (o.phone) {
    if (scrollWidth > o.phoneW) overflow.push({ sel: 'document', text: '', value: `scrollWidth ${scrollWidth}` });
    const clipped = (el) => {
      for (let e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.overflowX !== 'visible' && e.getBoundingClientRect().right <= o.phoneW + 0.5) return true;
      }
      return false;
    };
    const bad = new Set();
    for (const el of all) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > o.phoneW + 0.5 && !clipped(el)) {
        bad.add(el);
        if (bad.has(el.parentElement)) continue; // 부모가 이미 넘치면 맨 위 것만
        overflow.push({ sel: sel(el), text: textOf(el), value: `right ${Math.round(r.right)}` });
      }
    }
  }
  const broken = [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => ({ sel: sel(i), text: i.alt, value: 'naturalWidth 0' }));
  return { font, tap, contrast, unmeasurable, overflow, broken, pairs: Object.values(pairs), scrollWidth };
}

// 첫 button에 키보드 포커스 → :focus-visible 외곽선 굵기
async function focusCheck(page) {
  const has = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((e) => e.getBoundingClientRect().width > 0);
    if (b) b.setAttribute('data-svc-first', '1');
    return !!b;
  });
  if (!has) return { issue: null, note: 'button 없음' };
  let reached = false;
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate(() => document.activeElement?.hasAttribute('data-svc-first'));
    if (reached) break;
  }
  if (!reached) {
    // Tab으로 못 가면 키 입력 직후 focus() (Chrome은 이때도 :focus-visible 적용)
    await page.keyboard.press('Shift');
    await page.evaluate(() => document.querySelector('[data-svc-first]').focus());
  }
  return page.evaluate((min) => {
    const b = document.querySelector('[data-svc-first]');
    const cs = getComputedStyle(b);
    const fv = b.matches(':focus-visible');
    const w = cs.outlineStyle === 'none' ? 0 : parseFloat(cs.outlineWidth);
    const text = (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40);
    const value = `outline ${w}px ${cs.outlineStyle}${fv ? '' : ' (:focus-visible 아님)'}${cs.boxShadow !== 'none' ? ' · box-shadow 있음' : ''}`;
    b.removeAttribute('data-svc-first');
    return { issue: w < min ? { sel: 'button', text, value } : null, note: value };
  }, MIN_OUTLINE);
}

// 실제 합성 픽셀: 유리 안 글자 자리를 지운 캡처에서 글자색과 최저 대비
const FILLS = { 그대로: null, 검정: '#000', 흰색: '#fff', 줄무늬: 'repeating-linear-gradient(45deg,#000 0 6px,#fff 6px 12px)' };
async function pixelCheck(page) {
  const out = {};
  for (const [name, fill] of Object.entries(FILLS)) {
    const items = await page.evaluate((fill) => {
      const items = [];
      for (const el of document.querySelectorAll('.glass *, .glass')) {
        const tn = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
        if (!tn.length || el.getBoundingClientRect().width < 1 || getComputedStyle(el).visibility === 'hidden') continue;
        const r = document.createRange(); r.setStartBefore(tn[0]); r.setEndAfter(tn[tn.length - 1]);
        const m = getComputedStyle(el).color.match(/[\d.]+/g).map(Number);
        for (const b of r.getClientRects()) if (b.width > 2 && b.height > 2)
          items.push({ t: el.innerText.replace(/\s+/g, ' ').slice(0, 20), x: b.left + scrollX + 1, y: b.top + scrollY + 1, w: b.width - 2, h: b.height - 2, c: m.slice(0, 3) });
      }
      const st = document.createElement('style'); st.id = 'pxs';
      st.textContent = '.glass,.glass *{color:transparent!important;text-shadow:none!important}';
      document.head.append(st);
      if (fill) { const d = document.createElement('div'); d.id = 'pxf'; d.style.cssText = 'position:fixed;inset:0;z-index:1;background:' + fill; document.body.append(d); }
      return items;
    }, fill);
    await page.waitForTimeout(100);
    const shot = (await page.screenshot({ fullPage: true })).toString('base64');
    const res = await page.evaluate(async ({ shot, items }) => {
      document.getElementById('pxs')?.remove(); document.getElementById('pxf')?.remove();
      const im = new Image(); im.src = 'data:image/png;base64,' + shot; await im.decode();
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
      const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
      const L = (r, gg, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
      let worst = { v: 99 };
      for (const it of items) {
        const w = Math.max(1, Math.floor(it.w)), h = Math.max(1, Math.floor(it.h));
        const d = g.getImageData(Math.floor(it.x), Math.floor(it.y), w, h).data;
        const lf = L(...it.c);
        for (let i = 0; i < d.length; i += 4) {
          const lb = L(d[i], d[i + 1], d[i + 2]);
          const v = (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
          if (v < worst.v) worst = { v, t: it.t, px: [d[i], d[i + 1], d[i + 2]] };
        }
      }
      return { n: items.length, worst };
    }, { shot, items });
    out[name] = res;
  }
  return out;
}

async function runCell(browser, label, kind, load) {
  const ctx = await browser.newContext({ viewport: VIEW[kind], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  page.on('request', (q) => { if (!/^(data|file|about|blob):/.test(q.url())) external.push(q.url()); });
  await load(page);
  await page.waitForTimeout(150);
  const r = await page.evaluate(inspect, { phone: kind === 'phone', phoneW: PHONE_W, minFont: MIN_FONT, minTap: MIN_TAP, minContrast: MIN_CONTRAST });
  const f = await focusCheck(page);
  r.focus = f.issue ? [f.issue] : [];
  r.focusNote = f.note;
  r.px = label.theme === 'outer' ? null : await pixelCheck(page);
  await page.evaluate(() => document.documentElement.classList.add('solid'));
  const sr = await page.evaluate(inspect, { phone: kind === 'phone', phoneW: PHONE_W, minFont: MIN_FONT, minTap: MIN_TAP, minContrast: MIN_CONTRAST });
  r.solid = [...sr.font, ...sr.tap, ...sr.contrast, ...sr.overflow].map((x) => ({ ...x, value: '유리 끔: ' + x.value }));
  r.errors = errors;
  r.external = external.map((u) => ({ sel: 'request', text: '', value: u }));
  await ctx.close();
  return { ...label, kind, ...r };
}

const browser = await chromium.launch();
const results = [];

// 바깥 페이지 + iframe 목록
const outerUrl = pathToFileURL(target).href;
const ctx0 = await browser.newContext({ viewport: VIEW.pc });
const p0 = await ctx0.newPage();
await p0.goto(outerUrl, { waitUntil: 'load' });
const frames = await p0.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => ({
  theme: f.dataset.theme || '?', page: f.dataset.page || '?', title: f.title || '',
  kind: f.closest('.phone-viewport') ? 'phone' : 'pc', srcdoc: f.getAttribute('srcdoc') || f.srcdoc || '',
})));
await ctx0.close();

results.push(await runCell(browser, { theme: 'outer', page: 'outer', title: path.basename(target) }, 'pc',
  (p) => p.goto(outerUrl, { waitUntil: 'load' })));
for (const fr of frames) {
  if (!fr.srcdoc) { console.warn(`srcdoc 비어 있음: ${fr.title}`); continue; }
  results.push(await runCell(browser, { theme: fr.theme, page: fr.page, title: fr.title }, fr.kind,
    (p) => p.setContent(fr.srcdoc, { waitUntil: 'load' })));
}
await browser.close();

// 출력
const KEYS = ['font', 'tap', 'contrast', 'unmeasurable', 'overflow', 'focus', 'broken', 'external', 'solid'];
const HEAD = { font: '글자<16', tap: '터치<48', contrast: '대비<4.5', unmeasurable: '측정불가', overflow: '가로넘침', focus: '포커스<2', broken: '그림깨짐', external: '외부요청', solid: '유리끔문제' };
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
console.log(`\n대상: ${target}  (iframe ${frames.length}개 + 바깥 페이지)\n`);
console.log(pad('테마', 7) + pad('페이지', 8) + pad('폭', 7) + KEYS.map((k) => lpad(HEAD[k], 10)).join(''));
const total = Object.fromEntries(KEYS.map((k) => [k, 0]));
for (const r of results) {
  KEYS.forEach((k) => (total[k] += r[k].length));
  const w = r.kind === 'phone' ? '390' : '1400';
  console.log(pad(r.theme, 7) + pad(r.page, 8) + pad(w, 7) + KEYS.map((k) => lpad(r[k].length, 10)).join('')
    + (r.errors.length ? `  스크립트 오류 ${r.errors.length}` : ''));
}
console.log(pad('합계', 22) + KEYS.map((k) => lpad(total[k], 10)).join(''));

console.log('\n── 문제 상세 ──');
const LIMIT = showAll ? Infinity : 12;
for (const r of results) {
  if (!KEYS.some((k) => r[k].length)) continue;
  console.log(`\n[${r.theme} · ${r.page} · ${r.kind === 'phone' ? 390 : 1400}] ${r.title}`);
  for (const k of KEYS) {
    if (!r[k].length) continue;
    console.log(`  ${HEAD[k]} (${r[k].length})`);
    r[k].slice(0, LIMIT).forEach((x) => console.log(`    - ${x.sel}  "${x.text}"  ${x.value}`));
    if (r[k].length > LIMIT) console.log(`    … ${r[k].length - LIMIT}건 더 (--all)`);
  }
  if (r.errors.length) r.errors.forEach((e) => console.log(`  스크립트 오류: ${e}`));
}

console.log('\n── 유리 위 글자: 실제 합성 픽셀 최저 대비 (글자 자리 모든 픽셀) ──');
let pxMin = 99;
for (const r of results) {
  if (!r.px) continue;
  const cells = Object.entries(r.px).map(([k, v]) => { pxMin = Math.min(pxMin, v.worst.v); return `${k} ${v.worst.v.toFixed(2)}`; });
  const w = Object.values(r.px).reduce((a, v) => (v.worst.v < a.v ? v.worst : a), { v: 99 });
  console.log(`  ${r.theme} ${pad(r.page, 7)} ${pad(r.kind === 'phone' ? 390 : 1400, 5)} 글자${lpad(Object.values(r.px)[0].n, 3)}곳  ${cells.join(' · ')}  (최저: "${w.t}" 뒤 rgb(${w.px}))`);
}
console.log(`  전체 최저 ${pxMin.toFixed(2)} ${pxMin < MIN_CONTRAST ? '← 기준 미달' : '(기준 4.5 이상)'}`);

console.log('\n── 테마별 배경 / 글자 색 조합 (대비 낮은 순) ──');
const byTheme = {};
for (const r of results) {
  const t = (byTheme[r.theme] ||= {});
  for (const p of r.pairs) {
    const key = p.bg + p.fg;
    if (t[key]) t[key].count += p.count; else t[key] = { ...p };
  }
}
for (const [theme, m] of Object.entries(byTheme)) {
  console.log(`\n[테마 ${theme}]`);
  Object.values(m).sort((a, b) => a.contrast - b.contrast).forEach((p) =>
    console.log(`  ${p.contrast < MIN_CONTRAST ? '!' : ' '} 배경 ${p.bg}  글자 ${p.fg}  대비 ${lpad(p.contrast.toFixed(2), 5)}  ${lpad(p.count, 4)}곳  예: "${p.sample}"`));
}

if (wantJson) {
  const out = path.join(path.dirname(target), path.basename(target, '.html') + '-check.json');
  const pairsOut = Object.fromEntries(Object.entries(byTheme).map(([t, m]) => [t, Object.values(m).sort((a, b) => a.contrast - b.contrast)]));
  fs.writeFileSync(out, JSON.stringify({ target, thresholds: { MIN_FONT, MIN_TAP, MIN_CONTRAST, PHONE_W, MIN_OUTLINE }, total, results, pairs: pairsOut }, null, 2));
  console.log(`\nJSON 저장: ${out}`);
}
