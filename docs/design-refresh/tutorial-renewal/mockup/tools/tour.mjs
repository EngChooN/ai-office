// 둘러보기 전·후 시안 (s7a 사무실 보기 · s7b 비서 · s7c 업무 보드)
// node tour.mjs <s7a|s7b|s7c> <before|after> <pc|phone|1024> [outDir] [dsf]
// 앱 코드는 고치지 않는다. '전'은 지금 둘러보기 그대로, '후'는 지금 상자를 숨기고 같은 상자(복제)에 새 문구·진행 표시·자리·강조를 덧입힌다.
// 미리보기 상태만 바꾸는 것: s7a는 진단(30-tour-01)과 같게 건물 밖 지도, s7b는 진단(30-tour-02)과 같게 비서 대화를 비움(빠른 질문 버튼이 보이게).
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const OUT_DEF = '/private/tmp/ao-tutmock/docs/design-refresh/tutorial-renewal/mockup'
const [scene, state, dev, outDir = OUT_DEF, dsf = '2'] = process.argv.slice(2)
const mob = dev === 'phone'
const W = mob ? 390 : dev === '1024' ? 1024 : 1400
const H = mob ? 844 : dev === '1024' ? 768 : 900
const port = mob ? 5410 : 5427
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +dsf, isMobile: mob, hasTouch: mob, colorScheme: 'light' })
const p = await ctx.newPage()
p.on('pageerror', (e) => console.log('pageerror', e.message))
await p.goto(`http://localhost:${port}/mobile-preview.html?iso&lang=ko&tips=0&mode=light`)
await p.waitForTimeout(3000)

// 떠 있는 창('휴대폰 연결이 바뀌었어요')은 닫고, 위 알림·안내 띠는 화면에서만 숨긴다
async function closeNoise() {
  for (let k = 0; k < 3; k++) {
    const x = p.locator('[role="dialog"]:not([data-coach-tour]):not([data-tour-after])').getByRole('button', { name: '닫기', exact: true })
    if (await x.count()) await x.first().click({ timeout: 1000 }).catch(() => {})
    await p.waitForTimeout(250)
  }
  await p.addStyleTag({ content: '[data-toast-host]{visibility:hidden!important}' }) // 위 알림 섬(허락을 물어요·외 N건)
  await p.evaluate(() => {
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('[data-coach-tour]')) continue
      const s = getComputedStyle(el)
      if (s.position !== 'fixed') continue
      const r = el.getBoundingClientRect()
      // 위 알림 알약 (허락을 물어요·말풍선…) — 둘러보기와 상관없는 알림
      if (/외 \d+건/.test(el.innerText || '') && r.top < 60 && r.height < 80) el.style.display = 'none'
    }
    // 안내 띠 'ChatGPT 계정으로도…' 숨김
    for (const el of document.querySelectorAll('div,section')) if (/^ChatGPT 계정으로도/.test((el.innerText || '').trim()) && el.getBoundingClientRect().height < 90) el.style.display = 'none'
  })
}
await closeNoise()
await p.getByRole('button', { name: /사무실 보기/ }).first().click({ timeout: 8000 }).catch(() => console.log('no office btn'))
await p.waitForTimeout(1500)
await p.getByRole('button', { name: '닫기', exact: true }).first().click({ timeout: 1500 }).catch(() => {})
await p.getByRole('button', { name: '들어가기', exact: true }).first().click({ timeout: 4000 }).catch(() => console.log('no enter'))
await p.waitForTimeout(2000)
if (scene === 's7a') {
  // 진단 사진처럼 건물 밖(처음 쓰는 사람이 처음 보는 지도)
  await p.getByRole('button', { name: /밖으로/ }).first().click({ timeout: 3000 }).catch(() => console.log('no outside'))
  await p.waitForTimeout(1800)
}
if (scene === 's7b') {
  await p.evaluate(() => window.__officeStore.setState((s) => ({ secretary: { ...(s.secretary || {}), messages: [] } })))
}
await p.evaluate(() => window.__officeStore.getState().setView('today'))
await p.waitForTimeout(800)
await p.evaluate(() => window.__officeStore.getState().setCoachTourOpen(true))
await p.waitForTimeout(1500)
await closeNoise()

// 단계 찾기: 제목 글자로
const want = { s7a: /회사 레벨/, s7b: /^\W*비서$/, s7c: /보드/ }[scene]
for (let i = 0; i < 12; i++) {
  const title = await p.evaluate(() => (document.querySelector('[data-coach-tour] b')?.innerText || '').trim())
  if (want.test(title)) break
  await p.locator('[data-coach-tour]').getByRole('button', { name: /다음/ }).click()
  await p.waitForTimeout(1200)
}
await p.waitForTimeout(1500)
await closeNoise()

// ---------- 지킬 줄·강조 대상 재기 ----------
const TOTAL = mob ? 10 : 11 // 폰은 바탕화면 비서 단계가 빠짐
const AFTER = {
  s7a: { n: 1, chapter: '사무실', icon: '🏢', title: '사무실 보기', body: '직원이 일하고 쉬는 모습을 보는 곳이에요. 직원을 누르면 오른쪽에 자세히 나와요.' },
  s7b: { n: 2, chapter: '사무실', title: '비서', body: '하고 싶은 일을 말로 하면 비서가 알맞은 직원에게 맡겨요. 어느 화면에서나 ⌘+K로 열 수 있어요.' },
  s7c: { n: mob ? 5 : 6, chapter: '일 시키기', title: '오늘의 업무 › 보드', body: '할 일을 카드로 올리고 담당자를 골라 시작해요. 큰 일은 리더에게 주면 알아서 나눠 맡겨요.' },
}[scene]

const info = await p.evaluate(({ scene, mob }) => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } }
  const U = (els) => { const rs = els.filter(Boolean).map((e) => e.getBoundingClientRect()); if (!rs.length) return null; return { x: Math.round(Math.min(...rs.map((r) => r.left))), y: Math.round(Math.min(...rs.map((r) => r.top))), r: Math.round(Math.max(...rs.map((r) => r.right))), b: Math.round(Math.max(...rs.map((r) => r.bottom))) } }
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden' }
  const all = (sel) => [...document.querySelectorAll(sel)].filter((e) => vis(e) && !e.closest('[data-coach-tour]'))
  const byText = (re, sel) => all(sel).filter((e) => re.test((e.innerText || '').trim()))
  const smallest = (arr) => arr.sort((a, b) => { const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return A.width * A.height - B.width * B.height })[0]
  const keep = {}
  let target = null // '후' 강조 대상
  if (scene === 's7a') {
    const cv = all('canvas').sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    let box = cv; while (box.parentElement && box.parentElement.getBoundingClientRect().height < box.getBoundingClientRect().height + 4) box = box.parentElement
    target = box
    const m = box.getBoundingClientRect()
    keep['다음 확장 보기'] = R(smallest(byText(/^다음 확장 보기\s*›?$/, 'button,a')))
    keep['들어가기'] = R(smallest(byText(/^들어가기$/, 'button')))
    keep['지도 아래 글자'] = U(all('p,div,span').filter((e) => { const r = e.getBoundingClientRect(); return r.top >= m.bottom - 1 && r.top < m.bottom + 70 && r.height < 30 && e.children.length === 0 && (e.innerText || '').trim() && r.left < m.right && r.right > m.left }))
    keep['확대·축소 단추'] = U(all('button').filter((e) => { const r = e.getBoundingClientRect(); return r.left > m.left && r.right < m.right + 1 && r.top > m.top && r.bottom < m.bottom + 1 && r.width < 60 }))
  }
  if (scene === 's7b') {
    target = mob ? null : smallest(all('[data-tour]').filter((e) => /nav-secretary/.test(e.getAttribute('data-tour'))))
    const empty = smallest(byText(/^무엇을 도와드릴까요\?$/, 'h4,h3,div'))
    const panel = empty?.parentElement
    const chips = panel ? [...panel.querySelectorAll('button')].filter(vis) : []
    keep['빠른 질문 버튼 줄'] = U(chips)
    keep['빈 화면 제목·설명'] = U([empty, empty?.nextElementSibling])
    const input = all('textarea,input').sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top)[0]
    let bar = input; while (bar && bar.parentElement && bar.parentElement.getBoundingClientRect().height < 80) bar = bar.parentElement
    keep['입력 칸'] = R(bar)
    if (mob) target = bar // 폰은 왼쪽 메뉴가 없어 말 거는 입력 칸을 강조
  }
  if (scene === 's7c') {
    target = smallest(all('[data-tour]').filter((e) => /nav-board/.test(e.getAttribute('data-tour'))))
    const f = smallest(byText(/^전체\s*\d*$/, 'button,[role=tab]'))
    const drops = ['프로젝트', '담당'].map((w) => smallest(all('body *').filter((e) => new RegExp('^' + w + '\\s*[:：]').test((e.innerText || '').trim()) && e.getBoundingClientRect().height < 60 && e.getBoundingClientRect().height > 20))).filter(Boolean)
    const chips = [...(f ? [...f.parentElement.querySelectorAll('button,[role=tab]')].filter(vis) : []), ...drops]
    keep['필터 줄(전체·내 차례·프로젝트·담당)'] = U(chips)
    keep['필터 글자'] = chips.map((c) => c.innerText.trim().replace(/\s+/g, ' ')).join(' | ')
    keep['내 차례 제목'] = R(smallest(byText(/^내 차례$/, 'h2,h3,div,span,b')))
    keep['카드 단추(검토 완료·다시 요청)'] = U(byText(/^(검토 완료|다시 요청)$/, 'button'))
  }
  return { keep, target: R(target) }
}, { scene, mob })

if (state === 'after') {
  await p.evaluate(({ A, TOTAL, mob, W, H, scene, info }) => {
    const tip = document.querySelector('[data-coach-tour]')
    const layer = tip.parentElement
    const ring = layer.firstElementChild !== tip ? layer.firstElementChild : null
    const nt = tip.cloneNode(true)
    nt.removeAttribute('data-coach-tour'); nt.setAttribute('data-tour-after', '')
    nt.style.transition = 'none'
    tip.style.visibility = 'hidden'
    // 강조: 새 대상 둘레 (지금과 같은 모양: 4px 파란 테 + 바깥 어둡게)
    if (ring) ring.style.display = 'none'
    const t = info.target, PAD = 6
    const hl = document.createElement('div')
    hl.className = 'pointer-events-none fixed rounded-(--r-in)'
    if (t) Object.assign(hl.style, { left: t.x - PAD + 'px', top: t.y - PAD + 'px', width: t.r - t.x + PAD * 2 + 'px', height: t.b - t.y + PAD * 2 + 'px', boxShadow: '0 0 0 4px var(--primary), 0 0 0 9999px var(--overlay-bg)' })
    else hl.className = 'fixed inset-0 bg-overlay'
    hl.setAttribute('data-tour-after-ring', '')
    layer.insertBefore(hl, layer.firstChild)

    const prog = nt.children[0], title = nt.querySelector('b'), body = nt.querySelector('p')
    // 진행 표시 하나: 얇은 막대 + 'n/전체 · 장 이름'
    prog.innerHTML = `<i aria-hidden style="display:inline-block;width:${mob ? 72 : 60}px;height:4px;border-radius:9px;background:var(--line);position:relative;overflow:hidden"><i style="position:absolute;left:0;top:0;bottom:0;width:${(A.n / TOTAL) * 100}%;background:var(--primary)"></i></i><span class="ml-1 tabular-nums">${A.n}/${TOTAL} · ${A.chapter}</span>`
    // 제목: 아이콘 그림은 지금 것 그대로 + 새 이름
    ;[...title.childNodes].filter((n) => n.nodeType === 3).forEach((n) => n.remove())
    title.append(' ' + A.title)
    if (A.icon && !title.querySelector('svg,img,span')) title.prepend(A.icon)
    body.textContent = A.body
    const last = nt.lastElementChild
    if (last && last.tagName === 'P' && /다음 장/.test(last.innerText)) last.remove() // '다음 장' 줄은 진행 표시 하나로 합침
    if (A.n === 1) [...nt.querySelectorAll('button')].filter((x) => /이전/.test(x.innerText)).forEach((x) => x.remove())
    // 진한 판(뒤 글자 안 비침)
    nt.style.background = 'rgba(255,255,255,0.97)'
    nt.style.webkitBackdropFilter = nt.style.backdropFilter = 'blur(24px) saturate(1.4)'
    if (mob) { body.style.fontSize = '16px'; body.style.lineHeight = '24px'; title.style.fontSize = '17px'; prog.style.fontSize = '15px' }
    layer.appendChild(nt)

    // 자리: 지킬 줄·대상과 겹치지 않는 반대쪽 빈 곳
    const M = 12, GAP = 14, TAB = 84 // 폰 아래 탭 높이 여유
    const w = mob ? W - 2 * M : 340
    nt.style.width = w + 'px'; nt.style.maxHeight = 'none'
    const h = nt.getBoundingClientRect().height
    const K = info.keep
    let left, top
    if (scene === 's7a') {
      if (mob) { left = M; top = Math.min(H - TAB - h, Math.max(K['지도 아래 글자']?.b ?? t.b, t.b) + GAP) }
      else { left = t.x + 16; top = t.y + 16 } // 지도 칸 왼쪽 위 안쪽 — 아래 단추 줄·글자에서 먼 곳
    }
    if (scene === 's7b') {
      if (mob) { left = M; top = Math.max(M + 52, (K['빠른 질문 버튼 줄']?.b ?? 0) + GAP); if (top + h > t.y - GAP) top = t.y - GAP - h } // 입력 칸(아래) 반대쪽 = 위, 빠른 질문 줄 아래
      else { left = t.r + GAP; top = Math.max(t.y, (K['빠른 질문 버튼 줄']?.b ?? 0) + GAP) } // 메뉴 오른쪽, 빠른 질문 줄 아래
    }
    if (scene === 's7c') {
      const f = K['필터 줄(전체·내 차례·프로젝트·담당)'], c = K['카드 단추(검토 완료·다시 요청)']
      if (mob) { left = M; top = H - TAB - h } // 대상(위 탭) 반대쪽 = 아래 탭 위
      else { left = Math.max(t.r + GAP, (c?.r ?? 0) + 24); top = f.b + GAP } // 필터 줄 아래·카드 오른쪽 빈 곳
    }
    left = Math.max(M, Math.min(left, W - M - w)); top = Math.max(M, Math.min(top, H - M - h))
    nt.style.left = left + 'px'; nt.style.top = top + 'px'
  }, { A: AFTER, TOTAL, mob, W, H, scene, info })
}
await p.waitForTimeout(400)

// ---------- 검사: 겹침·잘림·줄 수 ----------
const chk = await p.evaluate(({ state }) => {
  const tipEl = state === 'after' ? document.querySelector('[data-tour-after]') : document.querySelector('[data-coach-tour]')
  const r = tipEl.getBoundingClientRect()
  const ringEl = state === 'after' ? document.querySelector('[data-tour-after-ring]') : tipEl.parentElement.firstElementChild
  const rr = ringEl.getBoundingClientRect()
  const bp = tipEl.querySelector('p'), cs = getComputedStyle(bp)
  const lh = parseFloat(cs.lineHeight)
  const clipped = [tipEl, ...tipEl.querySelectorAll('*')].filter((e) => e.clientWidth > 0 && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map((e) => `${e.tagName}:${(e.innerText || '').slice(0, 12)} sw${e.scrollWidth}/cw${e.clientWidth} sh${e.scrollHeight}/ch${e.clientHeight}`)
  return { tip: { x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }, ring: { x: Math.round(rr.left), y: Math.round(rr.top), r: Math.round(rr.right), b: Math.round(rr.bottom) }, body: { fontSize: cs.fontSize, lineHeight: cs.lineHeight, lines: Math.round(bp.getBoundingClientRect().height / lh) }, clipped, bg: getComputedStyle(tipEl).backgroundColor, progress: tipEl.children[0].innerText.trim() }
}, { state })
const ovl = (a, t) => { if (!a || typeof a !== 'object') return null; const x = Math.max(0, Math.min(t.r, a.r) - Math.max(t.x, a.x)); const y = Math.max(0, Math.min(t.b, a.b) - Math.max(t.y, a.y)); return Math.round(x * y) }
const overlaps = {}
for (const [k, v] of Object.entries(info.keep)) overlaps[k] = typeof v === 'string' ? v : { rect: v && [v.x, v.y, v.r, v.b], overlapPx: ovl(v, chk.tip) }
const ringIsFull = chk.ring.r - chk.ring.x >= W - 1 && chk.ring.b - chk.ring.y >= H - 1
console.log(JSON.stringify({ shot: `${scene}-${state}-${dev}`, view: [W, H], tip: chk.tip, ring: ringIsFull ? 'none(전체 어둡게)' : chk.ring, ringOverlapPx: ringIsFull ? null : ovl(chk.ring, chk.tip), overlaps, body: chk.body, progress: chk.progress, clipped: chk.clipped, bg: chk.bg }))
await p.screenshot({ path: `${outDir}/${scene}-${state}-${dev}.png` })
await b.close()
