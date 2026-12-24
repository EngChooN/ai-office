// 친해짐 4단계 선물 후보 시안: node shot4.mjs <giftId> <pc|phone> <light|dark> [outDir]
// ../../tools/shot.mjs 장면 ③(칭찬 뒤)를 그대로 쓰고, 2단계→4단계·고사리→후보 가구만 바꿈
import { readFileSync, existsSync } from 'node:fs'
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const [gift, dev, mode, outDir = '/tmp/cdm/gift4'] = process.argv.slice(2)
const scene = '3'
const NAMES = { 'book-stack': '책 더미', 'snack-basket': '간식 바구니', 'floor-lamp': '스탠드 조명', fishbowl: '어항', 'mini-fridge': '미니 냉장고' }
const giftName = NAMES[gift]
if (!giftName) throw new Error('unknown gift ' + gift)
// 어항은 '직원이 와서 쓰는 가구'라 옆에 두면 강백엔이 자리를 뜸 → 크기·기준점이 같은 책 더미 자리에 그림만 바꿔 끼움
const PROXY = { fishbowl: 'book-stack' }
const placeId = PROXY[gift] || gift
// 장면에 없는 선물(고사리·꽃 화분 등)은 원본 그림 파일로 카드에 넣음
const ART = new URL('../../../../../../../../app/src/renderer/map/iso/office/', import.meta.url)
const fileTex = {}
for (const id of ['fern', 'flower-pot', gift]) { const f = new URL(`${id}.png`, ART); if (existsSync(f)) fileTex[id] = 'data:image/png;base64,' + readFileSync(f).toString('base64') }
const josa = (w) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가')
const mob = dev === 'phone', dark = mode === 'dark'
const W = mob ? 390 : 1400, H = mob ? 844 : 900
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: mob, hasTouch: mob, colorScheme: dark ? 'dark' : 'light' })
const p = await ctx.newPage()
p.on('pageerror', (e) => console.log('pageerror', e.message))
await p.goto(`http://localhost:5398/mobile-preview.html?iso&lang=ko&tips=0&mode=${mode}${scene === '5' ? '&banner=reconnecting&view=map&inside=1' : ''}`)
await p.waitForTimeout(2500)
if (!mob) await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell')))
if (scene !== '5') {
  await p.getByRole('button', { name: /사무실 보기/ }).first().click(); await p.waitForTimeout(1500)
  await p.getByRole('button', { name: '닫기', exact: true }).first().click().catch(() => {})
  await p.getByRole('button', { name: '들어가기', exact: true }).first().click(); await p.waitForTimeout(2500)
}

// 예시 자료: 직원마다 오늘 끝낸 일·안 읽은 보고를 다르게 (합계 17건, 안 읽은 3)
await p.evaluate(({ scene, gift }) => {
  const U = window.__officeStore
  const done = { s1: 4, s2: 2, s3: 2, s4: 1, s5: 3, s6: 1, s7: 0, s8: 0, s9: 1, s10: 3 }
  const unread = { s9: 1, s2: 1, s1: 1 }
  U.setState((s) => ({ staff: s.staff.map((x) => ({ ...x, todayDone: done[x.id] ?? 0, unreadReports: unread[x.id] ?? 0 })) }))
  if (scene === '3') U.setState((s) => ({ shop: { ...s.shop, grid: [...(s.shop.grid || []), { uid: 'gift-s10', itemId: gift, floor: 1, gx: 3, gy: 4, rot: 0 }] } }))
}, { scene, gift: placeId })
await p.waitForTimeout(1800)
if (placeId !== gift) {
  await p.evaluate(async ({ placeId, gift, url }) => {
    const s = window.__isoOffice, img = new Image(); img.src = url; await img.decode()
    // 장면 속 가구 그림은 원본의 2배(점 그대로 확대)
    const cv = document.createElement('canvas'); cv.width = img.width * 2; cv.height = img.height * 2; const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false; cx.drawImage(img, 0, 0, cv.width, cv.height)
    const key = `iso-item-${gift}-cdm`; s.textures.addCanvas(key, cv)
    const w = (l) => l.forEach((o) => { if (o.texture && o.texture.key.startsWith(`iso-item-${placeId}`)) o.setTexture(key); if (o.list) w(o.list) }); w(s.children.list)
  }, { placeId, gift, url: fileTex[gift] })
  await p.waitForTimeout(400)
}

if (scene === '4b') {
  await p.evaluate(() => window.__officeStore.getState().select('s7')); await p.waitForTimeout(1800)
  await p.screenshot({ path: `${outDir}/${gift}-4b-${dev}-${mode}.png` }); await b.close(); process.exit(0)
}

// 폰: 지도를 크게(기획서 4-2 "지도 꽉 차게")
if (mob) {
  await p.addStyleTag({ content: '.cdm-big{height:400px!important;flex:none!important}' })
  await p.evaluate(() => { let e = document.querySelector('canvas'); while (e && !String(e.className).includes('bg-[#1b1e25]')) e = e.parentElement; e?.classList.add('cdm-big') })
  await p.waitForTimeout(1000)
}

await p.evaluate(({ scene, mob }) => {

  const S = (inner, size = 16, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`
  const I = {
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    help: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  }
  const css = `
  .cdm-l{position:absolute;inset:0;pointer-events:none;z-index:5;font-family:inherit}
  .cdm-b{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#1c1c1e;border-radius:14px;padding:6px 11px;font-size:13px;line-height:18px;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.28)}
  .cdm-b::after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:inherit;}
  .cdm-b{border-top-color:#fff}
  [data-mode=dark] .cdm-b{background:#2c2f38;color:#f2f3f7;border-top-color:#2c2f38;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 2px 10px rgba(0,0,0,.5)}
  [data-layout=phone] .cdm-b,.cdm-m .cdm-b{font-size:12px;line-height:16px;padding:5px 9px}
  .cdm-help{font-weight:700;padding:7px 12px 7px 10px}
  .cdm-help .ic{color:#c2410c;vertical-align:-3px;margin-right:4px}
  [data-mode=dark] .cdm-help .ic{color:#ffb36b}
  .cdm-help small{display:block;font-weight:500;font-size:12px;line-height:16px;color:#545458;margin-top:1px}
  [data-mode=dark] .cdm-help small{color:#aeb1ba}
  .cdm-b.R::after{left:16px;margin-left:0}
  .cdm-help.L::after{left:auto;right:16px;margin-left:0}
  .cdm-help.R::after{left:16px;margin-left:0}
  .cdm-help.S::after{left:-6px;top:50%;bottom:auto;margin:-6px 0 0;border:6px solid transparent;border-left:0;border-right-color:#fff}
  [data-mode=dark] .cdm-help.S::after{border-right-color:#2c2f38}
  .cdm-help.on{box-shadow:0 0 0 3px var(--primary),0 2px 10px rgba(0,0,0,.3)}
  .cdm-mail{position:absolute;transform:translate(-50%,-100%);width:30px;height:30px;border-radius:999px;background:#fff;color:var(--primary);display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.3)}
  [data-mode=dark] .cdm-mail{background:#2c2f38;color:#80b6ff;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 2px 8px rgba(0,0,0,.5)}
  .cdm-mail i{position:absolute;top:1px;right:1px;width:9px;height:9px;border-radius:99px;background:#ff3b30;box-shadow:0 0 0 2px #fff}
  [data-mode=dark] .cdm-mail i{box-shadow:0 0 0 2px #2c2f38}
  .cdm-tag{position:absolute;transform:translateY(-50%);display:flex;align-items:center;gap:1px;height:17px;padding:0 4px;border-radius:6px;background:rgba(20,22,28,.78);white-space:nowrap}
  .cdm-tag .st{color:#ffc93c;fill:#ffc93c}
  .cdm-tag .cf{color:#f3d9b1;margin-left:2px}
  .cdm-tag em{font-style:normal;color:#ffc93c;font-size:11px;font-weight:700;margin-left:1px}
  .cdm-pill{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 6px 0 12px;border-radius:999px;background:var(--fill);font-size:13px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-pill b{color:var(--text);font-weight:700;font-variant-numeric:tabular-nums}
  .cdm-pill .sep{width:1px;height:14px;background:var(--line)}
  .cdm-pill .i{display:grid;place-items:center;width:26px;height:26px;border-radius:99px;color:var(--muted-foreground)}
  .cdm-pill .i.on{background:var(--sel);color:var(--primary)}
  .cdm-news{border-bottom:1px solid var(--line);padding:12px 0 6px}
  .cdm-news h4{display:flex;align-items:baseline;gap:6px;margin:0;padding:0 16px 6px;font-size:15px;line-height:22px;font-weight:700;color:var(--text)}
  .cdm-news h4 span{color:var(--primary);font-size:13px;font-weight:600}
  .cdm-row{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 16px;font-size:14px;line-height:20px;color:var(--text)}
  .cdm-row .dot{width:8px;height:8px;border-radius:9px;background:var(--primary);flex:none}
  .cdm-row .dot.read{background:transparent}
  .cdm-row img,.cdm-row .av{width:28px;height:28px;flex:none;image-rendering:pixelated;object-fit:cover}
  .cdm-row .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .cdm-row .t b{font-weight:650}
  .cdm-row .t .m{color:var(--muted-foreground)}
  .cdm-row.read .t{color:var(--muted-foreground)}
  .cdm-row .ch{color:var(--muted-foreground);flex:none}
  .cdm-mini{display:inline-flex;align-items:center;gap:0;margin-left:6px;vertical-align:-2px}
  .cdm-mini .st{color:#f5a400;fill:#f5a400}
  .cdm-mini .cf{color:#8a5a2b;margin-left:3px}
  [data-mode=dark] .cdm-mini .cf{color:#e2b98a}
  .cdm-card{position:absolute;inset:0;z-index:20;background:var(--surface);border-radius:inherit;padding:16px;display:flex;flex-direction:column;gap:12px;color:var(--text);overflow:hidden}
  .cdm-sheet{background:rgba(255,255,255,.94)!important;-webkit-backdrop-filter:blur(30px) saturate(1.6);backdrop-filter:blur(30px) saturate(1.6);box-shadow:0 -8px 30px rgba(0,0,0,.12);position:fixed;left:0;right:0;bottom:0;z-index:60;height:62vh;border-radius:36px 36px 0 0;padding:25px 16px 24px;display:flex;flex-direction:column;gap:12px;color:var(--text);overflow:hidden}
  [data-mode=dark] .cdm-sheet{background:rgba(30,32,38,.94)!important}
  .cdm-sheet::before{content:"";position:absolute;top:8px;left:50%;width:36px;height:5px;margin-left:-18px;border-radius:3px;background:var(--grabber)}
  .cdm-dim{position:fixed;inset:0;z-index:55;background:rgba(0,0,0,.25)}
  .cdm-hd{display:flex;align-items:center;gap:12px}
  .cdm-hd .av{width:52px;height:52px;border-radius:16px;background:var(--fill);display:grid;place-items:center;overflow:hidden;flex:none}
  .cdm-hd .av img{width:46px;height:46px;image-rendering:pixelated;object-fit:cover}
  .cdm-hd .nm{flex:1;min-width:0}
  .cdm-hd .nm b{display:block;font-size:18px;line-height:24px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cdm-hd .nm span{display:flex;align-items:center;gap:4px;font-size:13px;line-height:18px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-hd .nm span .w{color:var(--primary)}
  .cdm-x{width:36px;height:36px;border-radius:99px;background:var(--fill);display:grid;place-items:center;color:var(--muted-foreground);flex:none}
  .cdm-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .cdm-cell{background:var(--fill);border-radius:16px;padding:9px 12px;min-width:0}
  .cdm-cell small{display:block;font-size:12px;line-height:16px;color:var(--muted-foreground)}
  .cdm-cell b{display:block;font-size:15px;line-height:21px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cdm-hrt{display:flex;flex-direction:column;gap:6px}
  .cdm-hrt .top{display:flex;align-items:center;gap:6px;font-size:13px;line-height:18px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-hrt .top b{color:var(--text);font-weight:650}
  .cdm-hrt .top .hc{color:#e5484d;fill:#e5484d}
  .cdm-hrt .top .i{margin-left:auto;color:var(--muted-foreground);display:grid;place-items:center;width:28px;height:28px;border-radius:99px}
  .cdm-bar{height:8px;border-radius:99px;background:var(--fill);overflow:hidden;display:flex;gap:2px}
  .cdm-bar i{flex:1;background:var(--fill)}
  .cdm-bar i.on{background:#e5484d}
  .cdm-up{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:99px;background:#ffe4e6;color:#be123c;font-size:12px;font-weight:700}
  [data-mode=dark] .cdm-up{background:#4c1d2a;color:#ffb3c1}
  .cdm-gifts{display:flex;flex-direction:column;gap:6px}
  .cdm-gifts > small{font-size:13px;line-height:18px;color:var(--muted-foreground)}
  .cdm-gifts > small b{color:var(--text);font-weight:650}
  .cdm-gl{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
  .cdm-g{border-radius:14px;background:var(--fill);padding:6px 4px 5px;text-align:center;min-width:0}
  .cdm-g .im{height:40px;display:grid;place-items:center}
  .cdm-g .im img{max-height:38px;max-width:44px;image-rendering:pixelated}
  .cdm-g.lock .im img{opacity:.35;filter:grayscale(1)}
  .cdm-g span{display:block;font-size:11px;line-height:14px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-g.open{background:var(--sel);box-shadow:inset 0 0 0 2px var(--primary)}
  .cdm-g.open span{color:var(--primary);font-weight:700}
  .cdm-btns{display:flex;gap:8px}
  .cdm-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:44px;border-radius:999px;font-size:15px;font-weight:600;white-space:nowrap}
  .cdm-btn.pri{background:var(--primary);color:#fff}
  [data-mode=dark] .cdm-btn.pri{background:var(--primary-fill,#2f7be6);color:#fff}
  .cdm-btn.sec{background:var(--fill);color:var(--primary)}
  .cdm-btn.pri svg{fill:#fff}
  .cdm-left{font-size:12px;line-height:16px;color:var(--muted-foreground);text-align:center;margin-top:-4px}
  .cdm-note{font-size:12px;line-height:16px;color:var(--muted-foreground);opacity:.85;text-align:center}
  .cdm-plus{position:absolute;transform:translate(-50%,-100%);display:flex;align-items:center;gap:3px;color:#fff;font-weight:800;font-size:15px;text-shadow:0 1px 2px rgba(0,0,0,.6)}
  .cdm-plus svg{color:#ff5a7a;fill:#ff5a7a;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
  .cdm-island{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:200;display:flex;align-items:center;gap:8px;padding:9px 16px;border-radius:999px;white-space:nowrap}
  .cdm-island svg{color:#ff8fa3;fill:#ff8fa3}
  .cdm-sel{position:absolute;border-radius:7px;box-shadow:0 0 0 2.5px #4d9bff,0 0 8px rgba(77,155,255,.8)}
  .cdm-l svg,.cdm-card svg,.cdm-sheet svg,.cdm-pill svg,.cdm-island svg{flex:none}
  .cdm-ring{position:absolute;transform:translate(-50%,-50%);width:46px;height:20px;border-radius:50%;border:2.5px solid #4d9bff;box-shadow:0 0 6px rgba(77,155,255,.7)}
  .cdm-pop{position:absolute;z-index:30;width:270px;padding:12px 14px;border-radius:20px;font-size:13px;line-height:19px;color:var(--text)}
  .cdm-pop p{margin:0}
  .cdm-pop p + p{margin-top:6px}
  .cdm-pop b{font-weight:700}
  `
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`)
  const star = (n, sz) => Array.from({ length: Math.min(n, 3) }, () => S(I.star, sz, 'class="st"')).join('') + (n > 3 ? '<em>+</em>' : '')
  // ── 사무실 화면 안 "Lv." → "단계" (추천안)
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n; (n = tw.nextNode());) {
    if (n.nodeValue.includes('회사 Lv.')) n.nodeValue = n.nodeValue.replace(/회사 Lv\.(\d+)/, '사무실 $1단계')
    if (/Lv\.\d+에 열려요/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/Lv\.(\d+)에/, '사무실 $1단계에')
  }
  // ── 성과판 (오늘 끝낸 일 · 오늘 번 코인 ⓘ)
  const total = window.__officeStore.getState().staff.reduce((a, x) => a + (x.todayDone || 0), 0)
  const lvRow = [...document.querySelectorAll('div')].find((d) => String(d.className).includes('flex-wrap') && d.textContent.startsWith('사무실 ') && d.textContent.includes('다음 확장 보기'))
  const pill = `<span class="cdm-pill" data-cdm="score">오늘 끝낸 일 <b>${total}건</b><span class="sep"></span>${S(I.coins, 15)} 오늘 번 코인 <b>+120</b><span class="i ${scene === '1' && !mob ? 'on' : ''}">${S(I.info, 15)}</span></span>`
  if (mob) lvRow.insertAdjacentHTML('afterend', `<div style="margin-top:-4px">${pill}</div>`)
  else { lvRow.style.flexWrap = 'nowrap'; lvRow.insertAdjacentHTML('beforeend', `<span style="margin-left:auto"></span>${pill}`) }

  // ── 최근 소식 (직원 목록 칸 맨 위) + 목록에 별·커피잔
  const st = window.__officeStore.getState().staff
  const head = [...document.querySelectorAll('div')].find((d) => /^1층 직원/.test(d.textContent.trim()) && String(d.className).includes('pt-3'))
  const avatarOf = (name) => { const row = [...document.querySelectorAll('button')].find((b) => b.querySelector('b')?.textContent.trim() === name); const im = row?.querySelector('img'); if (im) return im.src; const c = row?.querySelector('canvas'); return c ? c.toDataURL() : '' }
  for (const b of document.querySelectorAll('button')) {
    const nm = b.querySelector('b'); const x = nm && st.find((s) => s.name === nm.textContent.trim())
    if (!x || b.closest('.cdm-card')) continue
    const n = x.todayDone || 0
    if (n || x.status === 'idle') nm.insertAdjacentHTML('afterend', `<span class="cdm-mini">${star(n, 12)}${x.status === 'idle' ? S(I.coffee, 13, 'class="cf"') : ''}</span>`)
    if (scene === '2' || scene === '3') if (x.id === 's10') b.style.background = 'var(--sel)'
  }
  const news = [
    ['임안드', '안드로이드 1.1 화면 옮기기 결과가 왔어요', false],
    ['박패턴', '구조 검토 의견이 왔어요', false],
    ['정리드', '오늘 정리 보고가 왔어요', false],
    ['강백엔', '원격 폰 배치안을 끝냈어요', true],
  ]
  const newsHtml = `<div class="cdm-news"><h4>최근 소식 <span>안 읽은 3</span></h4>${news.map(([n, t, r]) => `<div class="cdm-row ${r ? 'read' : ''}"><i class="dot ${r ? 'read' : ''}"></i><img src="${avatarOf(n)}"><span class="t"><b>${n}</b> <span class="m">·</span> ${t}</span>${S(I.chev, 16, 'class="ch"')}</div>`).join('')}</div>`
  if (head) head.insertAdjacentHTML('beforebegin', newsHtml)

}, { scene, mob })
await p.waitForTimeout(1200)
if (mob && (scene === '1' || scene === '4')) {
  const extra = await p.evaluate(() => { let best = 0; for (const e of document.querySelectorAll('*')) { const cs = getComputedStyle(e); if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 4) best = Math.max(best, e.scrollHeight - e.clientHeight) } return best })
  await p.setViewportSize({ width: W, height: H + extra + 8 }); await p.waitForTimeout(1200)
  const extra2 = await p.evaluate(() => { let best = 0; for (const e of document.querySelectorAll('*')) { const cs = getComputedStyle(e); if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 4) best = Math.max(best, e.scrollHeight - e.clientHeight) } return best })
  if (extra2) { await p.setViewportSize({ width: W, height: H + extra + extra2 + 8 }); await p.waitForTimeout(1200) }
}
if (mob && (scene === '2' || scene === '3')) {
  await p.evaluate(() => { const box = document.querySelector('canvas').closest('[class*="bg-[#1b1e25]"]'); box.scrollIntoView({ block: 'start' }); let e = box; while (e && !(e.scrollTop > 0)) e = e.parentElement; if (e) e.scrollTop -= 60 })
  await p.waitForTimeout(1200)
}
// 장면 고정: 쉬는 직원을 책상 옆 빈 바닥으로, 걷기 멈춤, 카메라 맞춤, 겹치는 기존 말풍선 숨김
await p.evaluate(({ mob }) => {
  const s = window.__isoOffice
  const w = (gx, gy) => [32 * (gx - gy) + 641.76, 16 * (gx + gy) + 214]
  const move = mob ? { s2: [8.5, 4.5], s8: [9.5, 9.5] } : { s2: [8.5, 4.5], s8: [8.5, 10.5] }
  for (const a of s.actors.values()) { const m = move[a.staff.id]; if (m) { const [x, y] = w(...m); a.container.x = x; a.container.y = y; a.container.setDepth?.(y) } }
  s.scene.pause()
  s.isUserCamera = true
  const c = s.cameras.main; c.setZoom(mob ? 1.62 : 2.0); c.centerOn(mob ? 604 : 596, mob ? 322 : 318)
  const hide = (t) => { const par = t.parentContainer; if (par && !par.list.some((o) => o !== t && o.type === 'Text' && o.visible && o.text && o.text !== '!')) par.setVisible(false); else t.setVisible(false) }
  const walk = (l) => l.forEach((o) => { if (o.type === 'Text' && o.visible && /^결재 대기/.test(o.text)) hide(o); if (o.list) walk(o.list) })
  walk(s.children.list)
  // 막힌 두 직원의 "!" 표시 (도와주실래요?가 대신함)
  for (const a of s.actors.values()) if (['s4', 's7'].includes(a.staff.id)) {
    const walk2 = (l) => l.forEach((o) => { if (o.type === 'Text' && o.text === '!' ) { const bd = o.getBounds(); o.setVisible(false); for (const q of l) { if (q === o || q.type === 'Text') continue; const qb = q.getBounds?.(); if (qb && qb.right > bd.x - 2 && qb.x < bd.right + 2 && qb.bottom > bd.y - 2 && qb.y < bd.bottom + 2) q.setVisible(false) } } if (o.list) walk2(o.list) })
    walk2(a.container.list)
  }
}, { mob })
await p.waitForTimeout(400)
// 컨테이너 밖 "!"도 숨김 (머리 근처만)
await p.evaluate(() => {
  const s = window.__isoOffice
  const heads = ['s4', 's7'].map((id) => [...s.actors.values()].find((a) => a.staff.id === id)).filter(Boolean).map((a) => [a.container.x, a.container.y + s.headY(a)])
  const walk = (l) => l.forEach((o) => { if (o.type === 'Text' && o.text === '!' && o.visible) { const bd = o.getBounds(); if (heads.some(([x, y]) => Math.abs(bd.centerX - x) < 40 && Math.abs(bd.centerY - y) < 50)) { o.setVisible(false); const par = o.parentContainer; if (par) for (const q of par.list) { if (q === o || q.type === 'Text') continue; const qb = q.getBounds?.(); if (qb && qb.right > bd.x - 2 && qb.x < bd.right + 2 && qb.bottom > bd.y - 2 && qb.y < bd.bottom + 2) q.setVisible(false) } } } if (o.list) walk(o.list) })
  walk(s.children.list)
})
await p.waitForTimeout(300)

const info = await p.evaluate(({ gift }) => {
  // 이름표는 '자리에 있을 때·고른 직원'만 보임(IsoOfficeScene applyLook). 어항(움직이는 소품)을 놓으면 강백엔 이름표가 꺼져 있어
  // 고른 직원처럼 다시 켬 — 실제 앱에서 고른 직원은 이름표가 보임
  for (const a of window.__isoOffice.actors.values()) if (a.staff.id === 's10' && !a.name.visible) { console.log('mode', a.mode, a.goal?.mode); a.name.setVisible(true) }
  const s = window.__isoOffice, cam = s.cameras.main, cv = s.game.canvas
  const k = cv.clientWidth / cv.width
  const box = cv.closest('[class*="bg-[#1b1e25]"]') || cv.parentElement
  const br = box.getBoundingClientRect(), cr = cv.getBoundingClientRect()
  const toCss = (wx, wy) => [cr.left - br.left + (wx - cam.worldView.x) * cam.zoom * k, cr.top - br.top + (wy - cam.worldView.y) * cam.zoom * k]
  const labels = {}
  const walk = (l) => l.forEach((o) => { if (o.type === 'Text' && o.visible && o.text) { const bd = o.getBounds(); const [x1, y1] = toCss(bd.x, bd.y), [x2, y2] = toCss(bd.right, bd.bottom); labels[o.text.replace('★ ', '')] = [x1, y1, x2, y2] } if (o.list) walk(o.list) })
  walk(s.children.list)
  const heads = {}
  for (const a of s.actors.values()) if (a.container.visible) { const [x, y] = toCss(a.container.x, a.container.y + s.headY(a)); const [fx, fy] = toCss(a.container.x, a.container.y); heads[a.staff.id] = { name: a.staff.name, x, y, fx, fy, status: a.staff.status, hiredAt: a.staff.hiredAt, role: a.staff.role } }
  const tex = {}
  for (const id of ['fern', 'flower-pot', gift, 'arc-lamp']) { const key = `iso-item-${id}-r0-n`; if (s.textures.exists(key)) { const img = s.textures.get(key).getSourceImage(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); tex[id] = c.toDataURL() } }
  // 후보 가구가 화면에서 차지하는 칸과, 그 뒤(위쪽)에 있는 직원 머리를 가리는지
  let giftBox = null
  const walkI = (l) => l.forEach((o) => { if (o.texture && /^iso-item-/.test(o.texture.key) && o.texture.key.includes(gift) && o.visible) { const bd = o.getBounds(); const [x1, y1] = toCss(bd.x, bd.y), [x2, y2] = toCss(bd.right, bd.bottom); giftBox = { x1, y1, x2, y2, depth: o.depth } } if (o.list) walkI(o.list) })
  walkI(s.children.list)
  return { heads, labels, k: cam.zoom * k, tex, boxW: br.width, boxH: br.height, giftBox }
}, { gift })
for (const [k, v] of Object.entries(fileTex)) if (!info.tex[k]) info.tex[k] = v
console.log('giftBox', JSON.stringify(info.giftBox))
if (info.giftBox) { const g = info.giftBox; const near = Object.values(info.heads).filter((h) => h.x > g.x1 - 12 && h.x < g.x2 + 12 && h.y > g.y1 - 24 && h.y < g.y2 + 4).map((h) => h.name); console.log('headsNearGift', JSON.stringify(near)) }

await p.evaluate(({ scene, mob, info, now, gift, giftName, josa }) => {

  const S = (inner, size = 16, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`
  const I = {
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    help: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  }
  const css = `
  .cdm-l{position:absolute;inset:0;pointer-events:none;z-index:5;font-family:inherit}
  .cdm-b{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#1c1c1e;border-radius:14px;padding:6px 11px;font-size:13px;line-height:18px;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.28)}
  .cdm-b::after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:inherit;}
  .cdm-b{border-top-color:#fff}
  [data-mode=dark] .cdm-b{background:#2c2f38;color:#f2f3f7;border-top-color:#2c2f38;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 2px 10px rgba(0,0,0,.5)}
  [data-layout=phone] .cdm-b,.cdm-m .cdm-b{font-size:12px;line-height:16px;padding:5px 9px}
  .cdm-help{font-weight:700;padding:7px 12px 7px 10px}
  .cdm-help .ic{color:#c2410c;vertical-align:-3px;margin-right:4px}
  [data-mode=dark] .cdm-help .ic{color:#ffb36b}
  .cdm-help small{display:block;font-weight:500;font-size:12px;line-height:16px;color:#545458;margin-top:1px}
  [data-mode=dark] .cdm-help small{color:#aeb1ba}
  .cdm-b.R::after{left:16px;margin-left:0}
  .cdm-help.L::after{left:auto;right:16px;margin-left:0}
  .cdm-help.R::after{left:16px;margin-left:0}
  .cdm-help.S::after{left:-6px;top:50%;bottom:auto;margin:-6px 0 0;border:6px solid transparent;border-left:0;border-right-color:#fff}
  [data-mode=dark] .cdm-help.S::after{border-right-color:#2c2f38}
  .cdm-help.on{box-shadow:0 0 0 3px var(--primary),0 2px 10px rgba(0,0,0,.3)}
  .cdm-mail{position:absolute;transform:translate(-50%,-100%);width:30px;height:30px;border-radius:999px;background:#fff;color:var(--primary);display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.3)}
  [data-mode=dark] .cdm-mail{background:#2c2f38;color:#80b6ff;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 2px 8px rgba(0,0,0,.5)}
  .cdm-mail i{position:absolute;top:1px;right:1px;width:9px;height:9px;border-radius:99px;background:#ff3b30;box-shadow:0 0 0 2px #fff}
  [data-mode=dark] .cdm-mail i{box-shadow:0 0 0 2px #2c2f38}
  .cdm-tag{position:absolute;transform:translateY(-50%);display:flex;align-items:center;gap:1px;height:17px;padding:0 4px;border-radius:6px;background:rgba(20,22,28,.78);white-space:nowrap}
  .cdm-tag .st{color:#ffc93c;fill:#ffc93c}
  .cdm-tag .cf{color:#f3d9b1;margin-left:2px}
  .cdm-tag em{font-style:normal;color:#ffc93c;font-size:11px;font-weight:700;margin-left:1px}
  .cdm-pill{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 6px 0 12px;border-radius:999px;background:var(--fill);font-size:13px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-pill b{color:var(--text);font-weight:700;font-variant-numeric:tabular-nums}
  .cdm-pill .sep{width:1px;height:14px;background:var(--line)}
  .cdm-pill .i{display:grid;place-items:center;width:26px;height:26px;border-radius:99px;color:var(--muted-foreground)}
  .cdm-pill .i.on{background:var(--sel);color:var(--primary)}
  .cdm-news{border-bottom:1px solid var(--line);padding:12px 0 6px}
  .cdm-news h4{display:flex;align-items:baseline;gap:6px;margin:0;padding:0 16px 6px;font-size:15px;line-height:22px;font-weight:700;color:var(--text)}
  .cdm-news h4 span{color:var(--primary);font-size:13px;font-weight:600}
  .cdm-row{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 16px;font-size:14px;line-height:20px;color:var(--text)}
  .cdm-row .dot{width:8px;height:8px;border-radius:9px;background:var(--primary);flex:none}
  .cdm-row .dot.read{background:transparent}
  .cdm-row img,.cdm-row .av{width:28px;height:28px;flex:none;image-rendering:pixelated;object-fit:cover}
  .cdm-row .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .cdm-row .t b{font-weight:650}
  .cdm-row .t .m{color:var(--muted-foreground)}
  .cdm-row.read .t{color:var(--muted-foreground)}
  .cdm-row .ch{color:var(--muted-foreground);flex:none}
  .cdm-mini{display:inline-flex;align-items:center;gap:0;margin-left:6px;vertical-align:-2px}
  .cdm-mini .st{color:#f5a400;fill:#f5a400}
  .cdm-mini .cf{color:#8a5a2b;margin-left:3px}
  [data-mode=dark] .cdm-mini .cf{color:#e2b98a}
  .cdm-card{position:absolute;inset:0;z-index:20;background:var(--surface);border-radius:inherit;padding:16px;display:flex;flex-direction:column;gap:12px;color:var(--text);overflow:hidden}
  .cdm-sheet{background:rgba(255,255,255,.94)!important;-webkit-backdrop-filter:blur(30px) saturate(1.6);backdrop-filter:blur(30px) saturate(1.6);box-shadow:0 -8px 30px rgba(0,0,0,.12);position:fixed;left:0;right:0;bottom:0;z-index:60;height:62vh;border-radius:36px 36px 0 0;padding:25px 16px 24px;display:flex;flex-direction:column;gap:12px;color:var(--text);overflow:hidden}
  [data-mode=dark] .cdm-sheet{background:rgba(30,32,38,.94)!important}
  .cdm-sheet::before{content:"";position:absolute;top:8px;left:50%;width:36px;height:5px;margin-left:-18px;border-radius:3px;background:var(--grabber)}
  .cdm-dim{position:fixed;inset:0;z-index:55;background:rgba(0,0,0,.25)}
  .cdm-hd{display:flex;align-items:center;gap:12px}
  .cdm-hd .av{width:52px;height:52px;border-radius:16px;background:var(--fill);display:grid;place-items:center;overflow:hidden;flex:none}
  .cdm-hd .av img{width:46px;height:46px;image-rendering:pixelated;object-fit:cover}
  .cdm-hd .nm{flex:1;min-width:0}
  .cdm-hd .nm b{display:block;font-size:18px;line-height:24px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cdm-hd .nm span{display:flex;align-items:center;gap:4px;font-size:13px;line-height:18px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-hd .nm span .w{color:var(--primary)}
  .cdm-x{width:36px;height:36px;border-radius:99px;background:var(--fill);display:grid;place-items:center;color:var(--muted-foreground);flex:none}
  .cdm-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .cdm-cell{background:var(--fill);border-radius:16px;padding:9px 12px;min-width:0}
  .cdm-cell small{display:block;font-size:12px;line-height:16px;color:var(--muted-foreground)}
  .cdm-cell b{display:block;font-size:15px;line-height:21px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cdm-hrt{display:flex;flex-direction:column;gap:6px}
  .cdm-hrt .top{display:flex;align-items:center;gap:6px;font-size:13px;line-height:18px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-hrt .top b{color:var(--text);font-weight:650}
  .cdm-hrt .top .hc{color:#e5484d;fill:#e5484d}
  .cdm-hrt .top .i{margin-left:auto;color:var(--muted-foreground);display:grid;place-items:center;width:28px;height:28px;border-radius:99px}
  .cdm-bar{height:8px;border-radius:99px;background:var(--fill);overflow:hidden;display:flex;gap:2px}
  .cdm-bar i{flex:1;background:var(--fill)}
  .cdm-bar i.on{background:#e5484d}
  .cdm-up{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:99px;background:#ffe4e6;color:#be123c;font-size:12px;font-weight:700}
  [data-mode=dark] .cdm-up{background:#4c1d2a;color:#ffb3c1}
  .cdm-gifts{display:flex;flex-direction:column;gap:6px}
  .cdm-gifts > small{font-size:13px;line-height:18px;color:var(--muted-foreground)}
  .cdm-gifts > small b{color:var(--text);font-weight:650}
  .cdm-gl{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
  .cdm-g{border-radius:14px;background:var(--fill);padding:6px 4px 5px;text-align:center;min-width:0}
  .cdm-g .im{height:40px;display:grid;place-items:center}
  .cdm-g .im img{max-height:38px;max-width:44px;image-rendering:pixelated}
  .cdm-g.lock .im img{opacity:.35;filter:grayscale(1)}
  .cdm-g span{display:block;font-size:11px;line-height:14px;color:var(--muted-foreground);white-space:nowrap}
  .cdm-g.open{background:var(--sel);box-shadow:inset 0 0 0 2px var(--primary)}
  .cdm-g.open span{color:var(--primary);font-weight:700}
  .cdm-btns{display:flex;gap:8px}
  .cdm-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:44px;border-radius:999px;font-size:15px;font-weight:600;white-space:nowrap}
  .cdm-btn.pri{background:var(--primary);color:#fff}
  [data-mode=dark] .cdm-btn.pri{background:var(--primary-fill,#2f7be6);color:#fff}
  .cdm-btn.sec{background:var(--fill);color:var(--primary)}
  .cdm-btn.pri svg{fill:#fff}
  .cdm-left{font-size:12px;line-height:16px;color:var(--muted-foreground);text-align:center;margin-top:-4px}
  .cdm-note{font-size:12px;line-height:16px;color:var(--muted-foreground);opacity:.85;text-align:center}
  .cdm-plus{position:absolute;transform:translate(-50%,-100%);display:flex;align-items:center;gap:3px;color:#fff;font-weight:800;font-size:15px;text-shadow:0 1px 2px rgba(0,0,0,.6)}
  .cdm-plus svg{color:#ff5a7a;fill:#ff5a7a;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
  .cdm-island{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:200;display:flex;align-items:center;gap:8px;padding:9px 16px;border-radius:999px;white-space:nowrap}
  .cdm-island svg{color:#ff8fa3;fill:#ff8fa3}
  .cdm-sel{position:absolute;border-radius:7px;box-shadow:0 0 0 2.5px #4d9bff,0 0 8px rgba(77,155,255,.8)}
  .cdm-l svg,.cdm-card svg,.cdm-sheet svg,.cdm-pill svg,.cdm-island svg{flex:none}
  .cdm-ring{position:absolute;transform:translate(-50%,-50%);width:46px;height:20px;border-radius:50%;border:2.5px solid #4d9bff;box-shadow:0 0 6px rgba(77,155,255,.7)}
  .cdm-pop{position:absolute;z-index:30;width:270px;padding:12px 14px;border-radius:20px;font-size:13px;line-height:19px;color:var(--text)}
  .cdm-pop p{margin:0}
  .cdm-pop p + p{margin-top:6px}
  .cdm-pop b{font-weight:700}
  `
  
  const H = info.heads, L = info.labels
  const box = document.querySelector('canvas').closest('[class*="bg-[#1b1e25]"]')
  const layer = document.createElement('div'); layer.className = 'cdm-l' + (mob ? ' cdm-m' : ''); box.appendChild(layer)
  const add = (html) => { layer.insertAdjacentHTML('beforeend', html); return layer.lastElementChild }
  const id = (name) => Object.keys(H).find((k) => H[k].name === name)
  const st = window.__officeStore.getState().staff
  const head = [...document.querySelectorAll('div')].find((d) => /^1층 직원/.test(d.textContent.trim()) && String(d.className).includes('pt-3'))
  const avatarOf = (name) => { const row = [...document.querySelectorAll('button')].find((b) => b.querySelector('b')?.textContent.trim() === name); const im = row?.querySelector('img'); if (im) return im.src; const c = row?.querySelector('canvas'); return c ? c.toDataURL() : '' }
  const star = (n, sz) => Array.from({ length: Math.min(n, 3) }, () => S(I.star, sz, 'class="st"')).join('') + (n > 3 ? '<em>+</em>' : '')

  // ── 머리 위 표시
  const sc = info.k / 1.8 // 크기 보정 기준
  const aboveName = (name) => { const l = L[name]; const m = name === '정리드' && L['2층 회의 중']; return m ? m[1] - 4 : l ? l[1] - 4 : H[id(name)].y - 14 }
  const help = (name, reason, on, side) => { const h = H[id(name)]; if (mob && name !== '오큐에이') reason = ''; const tx = side === 'S' ? 'translate(0,-50%)' : side === 'L' ? 'translate(calc(-100% + 22px),-100%)' : side === 'R' ? 'translate(-22px,-100%)' : ''; add(`<div class="cdm-b cdm-help ${on ? 'on' : ''} ${side || ''}" style="left:${side === 'S' ? h.x + 22 : h.x}px;top:${side === 'S' ? h.y + 14 : aboveName(name)}px;${tx ? 'transform:' + tx : ''}">${S(I.help, 15, 'class="ic"')}도와주실래요?${reason ? `<small>${reason}</small>` : ''}</div>`) }
  const mail = (name) => { const h = H[id(name)]; add(`<div class="cdm-mail" style="left:${h.x}px;top:${aboveName(name)}px">${S(I.mail, 16)}<i></i></div>`) }
  const say = (name, text) => { const h = H[id(name)]; add(`<div class="cdm-b" style="left:${h.x}px;top:${aboveName(name)}px">${text}</div>`) }
  const tag = (name, n, coffee) => { const l = L[name]; if (!l) { const h = H[id(name)]; add(`<div class="cdm-tag" style="left:${h.x + 14}px;top:${h.y + 10}px">${star(n, 11)}${coffee ? S(I.coffee, 12, 'class="cf"') : ''}</div>`); return } add(`<div class="cdm-tag" style="left:${l[2] + 3}px;top:${(l[1] + l[3]) / 2}px">${star(n, 11)}${coffee ? S(I.coffee, 12, 'class="cf"') : ''}</div>`) }
  for (const x of st) if (id(x.name)) tag(x.name, x.todayDone || 0, x.status === 'idle')

  if (scene === '1' || scene === '5') {
    help('한리뷰', '파일 수정 허락을 기다려요', false, 'L')
    help('오큐에이', '에뮬레이터에 연결이 안 돼요', false, 'S')
    mail('임안드'); mail('박패턴'); mail('정리드')
    say('김버전', '오늘도 잘 부탁드려요!')
  }
  if (scene === '2' || scene === '3') {
    help('한리뷰', '파일 수정 허락을 기다려요', false, 'L'); help('오큐에이', '에뮬레이터에 연결이 안 돼요', false, 'S')
    mail('임안드'); mail('박패턴'); mail('정리드')
    const h = H.s10
    { const l = L['강백엔']; add(`<div class="cdm-sel" style="left:${l[0] - 3}px;top:${l[1] - 3}px;width:${l[2] - l[0] + 6}px;height:${l[3] - l[1] + 6}px"></div>`) }
    if (scene === '3') {
      { const hh = H.s10; add(`<div class="cdm-b" style="left:${hh.x}px;top:${aboveName('강백엔')}px;transform:translate(-22px,-100%)">고마워요! 힘이 나요</div>`); document.querySelector('.cdm-l').lastElementChild.classList.add('R') }
      { const bb = document.querySelector('.cdm-l .cdm-b.R'); add(`<div class="cdm-plus" style="left:${bb.offsetLeft + bb.offsetWidth + 22}px;top:${bb.offsetTop - 8}px">${S(I.heart, 18)}+1</div>`) }
    }
  }
  if (scene === '4') {
    help('한리뷰', '파일 수정 허락을 기다려요', false, 'L')
    help('오큐에이', '에뮬레이터에 연결이 안 돼요', true, 'S')
    mail('임안드'); mail('박패턴'); mail('정리드')
  }

  // ── 성과판 ⓘ 안내 (PC 장면 1)
  if (scene === '1' && !mob) {
    const pr = document.querySelector('[data-cdm="score"]').getBoundingClientRect()
    document.body.insertAdjacentHTML('beforeend', `<div class="cdm-pop glass-menu" style="position:fixed;left:${pr.right - 270}px;top:${pr.bottom + 8}px"><p><b>코인</b>은 일을 끝내야만, <b>하트</b>는 칭찬해야만 쌓여요.</p><p>하트로 코인을 살 수는 없어요.</p></div>`)
  }

  // ── 직원 카드 (장면 2·3)
  if (scene === '2' || scene === '3') {
    const after = scene === '3'
    const h = H.s10, days = Math.floor((now - h.hiredAt) / 86400000) + 1
    const hearts = after ? 5 : 4 // 막대는 이번 단계 도달(가득)
    const bar = Array.from({ length: 5 }, (_, i) => `<i class="${i < hearts ? 'on' : ''}"></i>`).join('')
    const g = (idk, name, lv, open) => `<div class="cdm-g ${open ? 'open' : 'lock'}"><div class="im">${info.tex[idk] ? `<img src="${info.tex[idk]}">` : S(I.lock, 18)}</div><span>${open ? '놓였어요' : lv + '단계'}</span><span style="color:var(--text)">${name}</span></div>`
    const body = `
      <div class="cdm-hd"><div class="av"><img src="${avatarOf('강백엔')}"></div><div class="nm"><b>강백엔</b><span>백엔드 개발자 · <span class="w">${S(I.play, 11, 'fill="currentColor"')} 일하는 중</span></span></div><div class="cdm-x">${S(I.x, 18)}</div></div>
      <div class="cdm-grid">
        <div class="cdm-cell"><small>특기</small><b>백엔드 개발자</b></div>
        <div class="cdm-cell"><small>오늘 끝낸 일</small><b>3건</b></div>
        <div class="cdm-cell"><small>함께한 날</small><b>함께한 지 ${days}일째</b></div>
        <div class="cdm-cell"><small>친해짐</small><b>4단계 <span class="cdm-up">올랐어요</span></b><small>든든해요</small></div>
      </div>
      <div class="cdm-hrt"><div class="top">${S(I.heart, 15, 'class="hc"')} 하트 <b>30개</b> · 다음 단계까지 30개<span class="i">${S(I.info, 16)}</span></div><div class="cdm-bar">${bar}</div></div>
      <div class="cdm-gifts"><small><b>자리 꾸밈</b> · 친해질수록 자리에 선물이 놓여요</small><div class="cdm-gl">${g('fern', '고사리 화분', 2, true)}${g('flower-pot', '꽃 화분', 3, true)}${g(gift, giftName, 4, true)}${g('arc-lamp', '아크 조명', 5)}</div></div>
      <div class="cdm-btns"><div class="cdm-btn pri">${S(I.heart, 17)} 칭찬하기</div><div class="cdm-btn sec">${S(I.chat, 17)} 대화하기</div></div>
      <div class="cdm-left">오늘 ${after ? 2 : 3}번 더 칭찬할 수 있어요</div>
      <div class="cdm-note">칭찬해도 일 결과는 바뀌지 않아요</div>`
    if (mob) {
      document.body.insertAdjacentHTML('beforeend', `<div class="cdm-dim"></div><div class="cdm-sheet glass-panel">${body}</div>`)
    } else {
      let pane = head; while (pane && !(getComputedStyle(pane).borderTopLeftRadius !== '0px' && pane.getBoundingClientRect().height > 500)) pane = pane.parentElement
      pane.style.position = 'relative'
      pane.insertAdjacentHTML('beforeend', `<div class="cdm-card">${body}</div>`)
    }
    if (after) {
      const isl = document.querySelector('.island'); const host = isl
      document.body.insertAdjacentHTML('beforeend', `<div class="cdm-island island" style="${mob ? 'top:calc(env(safe-area-inset-top,0px) + 8px);max-width:370px' : ''}">${S(I.heart, 15)}<span>강백엔님과 친해짐 4단계! 자리에 ${giftName}${josa} 놓였어요</span></div>`)
    }
  }
}, { scene, mob, info, now: Date.now(), gift, giftName, josa: josa(giftName) })
await p.waitForTimeout(600)

// 가로 넘침·글자 잘림 검사
const chk = await p.evaluate(() => {
  const out = { pageOverflow: document.documentElement.scrollWidth > innerWidth + 1, clipped: [] }
  for (const e of document.querySelectorAll('[class^="cdm"], [class*=" cdm"], .cdm-l *, .cdm-card *, .cdm-sheet *, [data-cdm] *')) {
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden' && e.clientWidth > 0) out.clipped.push(e.className + ':' + e.textContent.slice(0, 30))
  }
  const r = document.querySelector('.cdm-island')?.getBoundingClientRect(); if (r && (r.left < 0 || r.right > innerWidth)) out.clipped.push('island out')
  return out
})
console.log(scene, dev, mode, JSON.stringify(chk))

if (mob && scene !== '2' && scene !== '3' && scene !== '5') {
  await p.screenshot({ path: `${outDir}/${gift}-${dev}-${mode}.png`, fullPage: true })
} else if (mob && scene !== '5') {
  await p.screenshot({ path: `${outDir}/${gift}-${dev}-${mode}.png` })
} else {
  await p.screenshot({ path: `${outDir}/${gift}-${dev}-${mode}.png` })
}
await b.close()
