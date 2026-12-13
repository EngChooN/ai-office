// 튜토리얼 개편 전·후 시안 (s1 환영 · s2 연습 고르기 · s3 끝 화면 · s9 설정 안내 입구)
// node onboard.mjs [shot이름 접두사…]   예) node onboard.mjs s1 s3-after
// 앱 코드는 안 고치고 미리보기 위에 DOM 문구 교체·스타일 덮어쓰기·요소 추가로 '후'를 만든다.
// 서버: PC 틀 5427 · 폰 5410 (이미 떠 있어야 함, 주소는 localhost)
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const only = process.argv.slice(2)
const want = (name) => !only.length || only.some((o) => name.startsWith(o))
const report = []

const b = await chromium.launch()

// ── 공통 ──

async function open({ w = 1400, h = 900, mob = false, q = '' } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: mob, hasTouch: mob })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('pageerror', e.message))
  await p.goto(`http://localhost:${mob ? 5410 : 5427}/mobile-preview.html?iso&lang=ko&tips=0&mode=light${q}`)
  await p.waitForTimeout(3000)
  await closePhoneNotice(p)
  // 가게(store)는 사무실 지도가 그려질 때 window.__officeStore로 나온다
  if (mob) {
    await p.getByRole('button', { name: /사무실 보기/ }).first().click()
    await p.waitForTimeout(1500)
    await p.getByRole('button', { name: '닫기', exact: true }).first().click().catch(() => {})
    await p.getByRole('button', { name: '들어가기', exact: true }).first().click().catch(() => {})
  } else {
    await p.evaluate(() => [...document.querySelectorAll('button,a')].find((e) => /사무실 보기/.test(e.innerText))?.click())
  }
  await p.waitForTimeout(2500)
  if (!(await p.evaluate(() => !!window.__officeStore))) throw new Error('store 없음')
  await p.evaluate(HELPERS)
  return p
}

async function closePhoneNotice(p) {
  await p.locator('[role=dialog]:has-text("휴대폰 연결이 바뀌었어요") button:has-text("닫기")').first().click({ force: true, timeout: 1500 }).catch(() => {})
}

// 페이지 안 도우미: 아이콘·글자 바꾸기·잘림 검사
const HELPERS = () => {
  const P = {
    clip: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    pres: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
    compass: '<path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/><circle cx="12" cy="12" r="10"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  }
  window.__ic = (k, size = 18, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[k]}</svg>`
  window.__D = () => document.querySelector('[aria-labelledby=onb-title]')
  /** 큰 판 진한 유리(P14): 뒤 글자가 비치지 않게 — 후 그림 모든 단계에 같이 */
  window.__glass = () => {
    const D = window.__D()
    D.style.setProperty('background', 'rgba(255,255,255,.92)', 'important')
    D.style.setProperty('backdrop-filter', 'blur(30px) saturate(1.6)', 'important')
    D.style.setProperty('-webkit-backdrop-filter', 'blur(30px) saturate(1.6)', 'important')
  }
  /** root 안에서 글자가 old를 품은 가장 안쪽 요소 */
  window.__find = (root, old) => {
    let hit = null
    for (const el of root.querySelectorAll('*')) if (el.textContent.includes(old)) hit = el
    return hit
  }
  window.__set = (root, old, text) => {
    const el = window.__find(root, old)
    if (!el) throw new Error('못 찾음: ' + old)
    el.textContent = text
    el.dataset.mock = '1'
    return el
  }
  window.__mk = (html) => {
    const t = document.createElement('template')
    t.innerHTML = html.trim()
    const el = t.content.firstElementChild
    el.dataset.mock = '1'
    return el
  }
  /** 새로 넣은 글자([data-mock]과 그 안) 잘림 + 창·단추가 화면 밖인지 */
  window.__check = (extraSel = []) => {
    const W = innerWidth, H = innerHeight
    const bad = []
    const name = (el) => (el.textContent || '').trim().slice(0, 24)
    for (const el of document.querySelectorAll('[data-mock], [data-mock] *')) {
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (!hasText) continue
      const cs = getComputedStyle(el)
      if (cs.display !== 'inline') {
        if (el.scrollWidth > el.clientWidth + 1) bad.push(`가로 잘림: ${name(el)}`)
        if (el.scrollHeight > el.clientHeight + 1) bad.push(`세로 잘림: ${name(el)}`)
      }
      const r = el.getBoundingClientRect()
      if (r.width && (r.left < 0 || r.right > W || r.top < 0 || r.bottom > H)) bad.push(`화면 밖: ${name(el)} (${Math.round(r.top)}~${Math.round(r.bottom)})`)
      // 스크롤 칸 안에서 가려지는지
      let sc = el.parentElement
      while (sc && !['auto', 'scroll'].includes(getComputedStyle(sc).overflowY)) sc = sc.parentElement
      if (sc && r.height) {
        const s = sc.getBoundingClientRect()
        if (r.bottom > s.bottom + 1 || r.top < s.top - 1) bad.push(`스크롤 안에 가려짐: ${name(el)}`)
      }
    }
    const D = window.__D()
    const boxes = []
    if (D) {
      const r = D.getBoundingClientRect()
      boxes.push(`창 ${Math.round(r.top)}~${Math.round(r.bottom)} / ${H}`)
      if (r.top < 0 || r.bottom > H) bad.push('창이 화면 밖')
      for (const btn of D.querySelectorAll('button')) {
        const br = btn.getBoundingClientRect()
        if (br.width && (br.top < 0 || br.bottom > H)) bad.push(`단추 화면 밖: ${name(btn)}`)
      }
      const body = D.children[1]
      if (body && body.scrollHeight > body.clientHeight + 1) boxes.push(`본문 스크롤 있음(+${body.scrollHeight - body.clientHeight}px)`)
    }
    for (const sel of extraSel) {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect()
        if (r.top < 0 || r.bottom > H || r.left < 0 || r.right > W) bad.push(`화면 밖: ${sel}`)
        boxes.push(`${sel} ${Math.round(r.top)}~${Math.round(r.bottom)}`)
      }
    }
    return { bad, boxes }
  }
}

async function shot(p, name, extraSel) {
  const res = await p.evaluate((s) => window.__check(s), extraSel || [])
  await p.screenshot({ path: `${OUT}/${name}.png` })
  const line = `${name}: ${res.bad.length ? '문제 ' + res.bad.join(' / ') : '통과'}  [${res.boxes.join(', ')}]`
  report.push(line)
  console.log(line)
}

// 처음 설정 창: 첫 실행 사람처럼 직원 0명 + 업무 0건 (fresh=1로 지도까지 띄운 뒤 직원을 비운다)
async function openOnb(size) {
  const p = await open({ ...size, q: '&onb=0&fresh=1' })
  await p.evaluate(() => {
    const S = window.__officeStore
    S.setState({ staff: S.getState().staff.filter((x) => x.kind !== 'hired') })
    S.getState().setView('today')
  })
  await p.waitForTimeout(1500)
  return p
}
const dlg = (p) => p.locator('[aria-labelledby=onb-title]')
async function toPick(p) {
  await dlg(p).getByRole('button', { name: /시작하기/ }).click()
  await p.waitForTimeout(1200)
  await dlg(p).getByRole('button', { name: /확인하고 연습 시작/ }).click()
  await p.waitForTimeout(1200)
}
async function toFinish(p) {
  await toPick(p)
  await dlg(p).getByRole('button', { name: /연습 시작/ }).click()
  await p.waitForTimeout(1200)
  // 미리보기에는 연습 진행이 없어서, 연습이 끝난 상태(보상 5,000,000)를 직접 넣는다 → Onboarding이 끝 화면(4/4)으로 넘어감
  await p.evaluate(() =>
    window.__officeStore.setState({ tutorial: { scenario: 'task', step: 'done', stepAt: Date.now(), hint: null, note: null, until: null, view: null, waitMs: null, completed: ['task'], reward: 5000000, hasPractice: true, cast: null, taskId: null, meetingId: null, chatRoom: null } }),
  )
  await p.waitForTimeout(2000)
  // 걸린 시간은 미리보기에서 0분 1초로 나와서 전·후 모두 예시 값으로
  await p.evaluate(() => {
    const el = window.__find(window.__D(), '0분 ')
    if (el) el.textContent = '2분 14초'
  })
}

// ── s1 환영 후 ──
const S1_AFTER = () => {
  const D = window.__D()
  window.__glass()
  window.__set(D.children[0], 'AI 직원에게', 'AI 직원에게 일을 시키고, 중요한 것만 확인하고, 결과를 받아 보는 사무실이에요.')
  const cast = window.__find(D, '이 직원들이 연습을')
  cast.innerHTML = '<b>연습 회사</b> 연습 직원 3명이 도와줘요. 진짜 회사는 아직 비어 있어요. 연습이 끝나면 지워져요.'
  cast.dataset.mock = '1'
  window.__set(D, '계정 연결 → 연습 한 번', '계정 연결 → 연습 한 번(약 2분) → 끝. 연습은 AI 사용량이 들지 않아요.')
  window.__set(D, '나중에 하기를 누르면', "나중에 하기를 누르면 안내를 닫고 '오늘의 업무'로 가요. 도움말(?)이나 설정 › 모두 보기 › 앱 정보에서 다시 열 수 있어요.")
}

// ── s2 연습 고르기 ──
const LATER_NOTE = () => window.__set(window.__D(), '나중에 하기를 누르면', "나중에 하기를 누르면 안내를 닫고 '오늘의 업무'로 가요. 도움말(?)이나 설정 › 모두 보기 › 앱 정보에서 다시 열 수 있어요.")
const S2 = (opt) => {
  const D = window.__D()
  window.__glass()
  const group = D.querySelector('[role=radiogroup]')
  const [task, meeting] = group.children
  const decorate = (card, icon, title, desc, isBig) => {
    const btn = card.querySelector('button')
    const [dot, text] = btn.children
    if (isBig) {
      dot.remove() // 하나만 남으면 고르기 동그라미가 필요 없다
      card.style.padding = '16px'
    }
    const ic = window.__mk(`<span style="display:grid;place-items:center;flex:none;width:${isBig ? 40 : 32}px;height:${isBig ? 40 : 32}px;border-radius:10px;background:var(--sel);color:var(--primary)">${window.__ic(icon, isBig ? 22 : 18)}</span>`)
    btn.insertBefore(ic, text)
    btn.style.alignItems = 'center'
    const [b, s] = text.children
    b.textContent = title
    if (isBig) Object.assign(b.style, { fontSize: '16px', lineHeight: '24px' })
    s.innerHTML = `${desc}<br><span style="color:var(--text-3, inherit)">약 ${icon === 'clip' ? 2 : 1}분 · AI 사용량 없음</span>`
    if (isBig) Object.assign(s.style, { fontSize: '13px', lineHeight: '20px' })
    text.dataset.mock = '1'
  }
  if (opt === 'a' || opt === 'c') {
    decorate(task, 'clip', '업무 맡기기 · 추천', '이리드에게 일 시키기 → 확인 → 결과 받기', true)
    meeting.remove()
    if (opt === 'a') {
      group.after(
        window.__mk(`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;line-height:20px;padding:0 4px">
          <span style="color:var(--muted-foreground);font-weight:600">더 해 보기</span>
          <button type="button" style="display:inline-flex;align-items:center;gap:6px;color:var(--primary);font-weight:600;min-height:32px">${window.__ic('pres', 16)}회의 열기 연습<span style="color:var(--muted-foreground);font-weight:400">· 약 1분 · AI 사용량 없음</span>${window.__ic('chev', 14)}</button>
        </div>`),
      )
    } else {
      group.after(window.__mk(`<p style="margin:0;padding:0 4px;font-size:12px;line-height:18px;color:var(--muted-foreground)">회의 연습은 도움말(?)에서 해 볼 수 있어요.</p>`))
    }
  } else {
    decorate(task, 'clip', '업무 맡기기 · 추천', '이리드에게 일 시키기 → 확인 → 결과 받기', false)
    decorate(meeting, 'pres', '회의 열기', '직원 3명과 회의하고 결정 남기기', false)
  }
  window.__LATER()
}

// ── s3 끝 화면 후(추천) ──
const S3_AFTER = ({ reward = 'coin', hintLine = false } = {}) => {
  const D = window.__D()
  window.__glass()
  D.style.maxHeight = '90vh' // 창 높이 화면 90% 안, 단추 줄은 늘 보임(틀이 flex라 바닥 줄은 그대로 고정)
  const inner = D.children[1].firstElementChild
  const [check, next, map, stats, more, cleanup] = inner.children
  // 높이를 줄인다: ✓ 줄은 가로 한 줄(동그라미 왼쪽), 칸 사이 12, 지도 칸·보상 칸 안쪽 여백 줄임
  inner.style.gap = '12px'
  const [circle, sub, flow] = check.children
  Object.assign(circle.style, { width: '40px', height: '40px', fontSize: '20px', flex: 'none' })
  Object.assign(check.style, { flexDirection: 'row', textAlign: 'left', gap: '12px', padding: '0', alignItems: 'center' })
  const txt = document.createElement('div')
  txt.style.cssText = 'display:flex;flex-direction:column;min-width:0'
  txt.append(sub, flow)
  check.append(txt)
  Object.assign(map.style, { padding: '12px 16px', gap: '6px' })
  map.querySelectorAll('button').forEach((x) => Object.assign(x.style, { height: '36px', minHeight: '36px' }))
  for (const c of stats.children) c.style.padding = '6px 12px'
  window.__set(check, '일 시키기 →', '일 시키기 → 확인하기 → 결과 받기')
  window.__set(next, '이제 진짜 회사', '이제 진짜 회사 차례예요. 직원 한 명을 고르고, 방금처럼 첫 일을 적어 보내요.')
  next.after(window.__mk(`<p style="margin:-8px 0 0;padding:0 4px;font-size:12px;line-height:18px;color:var(--muted-foreground)">시작하면 '오늘의 업무'로 가요. 사무실 지도는 '더 보기'에 있어요.</p>`))
  // 보상 표기
  const rewardCell = stats.firstElementChild
  if (reward === 'none') {
    rewardCell.remove()
    stats.style.gridTemplateColumns = '1fr'
  } else {
    window.__set(rewardCell, '+5,000,000', reward === 'funds' ? '회사 자금 +5,000,000' : '코인 +5,000,000')
  }
  // 더 해 보기: 큰 줄 2개 → 작은 글자 줄 2개
  const row = (icon, title, desc) =>
    `<button type="button" style="display:flex;align-items:center;gap:8px;min-height:32px;padding:0 4px;font-size:13px;line-height:20px;text-align:left;color:var(--primary);font-weight:600">${window.__ic(icon, 16)}<span>${title}</span><span style="color:var(--muted-foreground);font-weight:400">· ${desc}</span>${window.__ic('chev', 14)}</button>`
  more.replaceWith(
    window.__mk(`<div style="display:flex;flex-direction:column;gap:0">
      <span style="font-size:12px;line-height:18px;font-weight:600;color:var(--muted-foreground);padding:0 4px 2px">원하면 더 해 보기 (선택)</span>
      ${row('pres', '회의 열기 연습', '약 1분 · AI 사용량 없음')}
      ${row('compass', '화면 둘러보기', '11곳 · 약 3분')}
    </div>`),
  )
  if (hintLine) {
    cleanup.before(
      window.__mk(`<p style="margin:0;display:flex;gap:6px;align-items:flex-start;padding:8px 12px;border-radius:12px;background:var(--surface-2);font-size:13px;line-height:20px">${window.__ic('info', 16, 'style="flex:none;margin-top:2px;color:var(--primary)"')}<span>힌트는 진짜 직원을 데려온 뒤부터 떠요.</span></p>`),
    )
  }
}

// ── s3 둘러보기 안 나: 끝 화면을 닫은 뒤 작은 확인 창 ──
const TOUR_ASK = () => {
  window.__D().closest('.fixed').style.display = 'none'
  document.body.append(
    window.__mk(`<div style="position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;background:var(--overlay-bg, rgba(0,0,0,.36))">
      <div role="dialog" data-tour-ask style="width:320px;max-width:calc(100% - 48px);border-radius:28px;padding:24px 20px 20px;background:rgba(255,255,255,.94);backdrop-filter:blur(30px) saturate(1.6);box-shadow:var(--shadow-win);text-align:center;display:flex;flex-direction:column;gap:6px">
        <span style="margin:0 auto 4px;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--sel);color:var(--primary)">${window.__ic('compass', 22)}</span>
        <b style="font-size:17px;line-height:24px">화면 둘러보기도 볼까요?</b>
        <span style="font-size:14px;line-height:20px;color:var(--muted-foreground)">11곳 · 약 3분</span>
        <div style="display:flex;gap:8px;margin-top:14px">
          <button type="button" style="flex:1;height:44px;border-radius:999px;background:var(--fill);font-size:15px;font-weight:600">나중에</button>
          <button type="button" style="flex:1;height:44px;border-radius:999px;background:var(--primary);color:#fff;font-size:15px;font-weight:600">볼게요</button>
        </div>
      </div>
    </div>`),
  )
}

// ── s3 둘러보기 안 다: 첫 직원을 뽑은 직후 오늘의 업무 화면, 직원 추가 단추 옆 말풍선 ──
const TOUR_BUBBLE = () => {
  const target = [...document.querySelectorAll('button')].find((e) => /직원.*추가|새 업무/.test(e.innerText) && e.getBoundingClientRect().width)
  const r = target.getBoundingClientRect()
  const W = 300
  const left = Math.max(12, Math.min(innerWidth - W - 12, r.right - W))
  document.body.append(
    window.__mk(`<div data-tour-bubble role="status" style="position:fixed;z-index:200;top:${r.bottom + 12}px;left:${left}px;width:${W}px;padding:14px 16px;border-radius:18px;background:#fff;box-shadow:0 10px 30px rgba(0,0,0,.16),0 0 0 1px rgba(0,0,0,.05);display:flex;flex-direction:column;gap:10px">
      <i style="position:absolute;top:-7px;left:${Math.round(r.left + r.width / 2 - left - 7)}px;width:14px;height:14px;background:#fff;transform:rotate(45deg);box-shadow:-1px -1px 0 rgba(0,0,0,.05)"></i>
      <span style="display:flex;gap:8px;align-items:flex-start;font-size:14px;line-height:20px;font-weight:600">${window.__ic('compass', 18, 'style="flex:none;color:var(--primary);margin-top:1px"')}이제 화면 둘러보기로 메뉴를 알아볼까요?</span>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button type="button" style="height:34px;padding:0 14px;border-radius:999px;background:var(--fill);font-size:13px;font-weight:600">닫기</button>
        <button type="button" style="height:34px;padding:0 14px;border-radius:999px;background:var(--primary);color:#fff;font-size:13px;font-weight:600">보기</button>
      </div>
    </div>`),
  )
  return target.innerText
}

// ── s9 설정 ──
async function openSettings(mob) {
  const p = await open({ mob, w: mob ? 390 : 1400, h: mob ? 844 : 900, q: '&calm=1' })
  await p.evaluate(() => window.__officeStore.getState().setView('settings'))
  await p.waitForTimeout(2000)
  // 지금 보기를 '간단히'로
  await p.getByText('간단히', { exact: true }).first().click({ timeout: 3000 }).catch(() => {})
  await p.waitForTimeout(800)
  return p
}
/** 앱 정보 묶음이 화면 가운데쯤 오게 */
const scrollToGroup = (title, offset) => {
  const h = [...document.querySelectorAll('h3')].find((e) => e.textContent.trim() === title)
  h.scrollIntoView({ block: 'start' })
  let sc = h.parentElement
  while (sc && !['auto', 'scroll'].includes(getComputedStyle(sc).overflowY)) sc = sc.parentElement
  ;(sc || document.scrollingElement).scrollBy(0, -offset)
}
/** 기본 목록 '앱 정보' 묶음에 '안내 다시 보기' 한 줄 (AI 계정 줄 모양을 그대로 복제) */
const S9_ROW = ({ phoneNote }) => {
  const h = [...document.querySelectorAll('h3')].find((e) => e.textContent.trim() === '앱 정보')
  const card = h.nextElementSibling
  const src = document.querySelector('#settings-providers')
  const row = src.cloneNode(true)
  row.id = 'mock-guide'
  row.dataset.mock = '1'
  const icon = row.querySelector('span[aria-hidden]')
  icon.style.background = 'rgb(52, 120, 246)'
  icon.innerHTML = window.__ic('flag', 17)
  row.querySelector('b').textContent = '안내 다시 보기'
  row.querySelector('b').nextElementSibling.textContent = '둘러보기·연습·힌트'
  row.querySelectorAll('[data-slot=badge]').forEach((x) => x.remove())
  row.style.borderTop = '1px solid var(--line)'
  card.append(row)
  if (phoneNote) {
    // 폰은 펼친 모습: 단추 + 안내 한 줄
    row.querySelector('svg.lucide-chevron-right').style.transform = 'rotate(90deg)'
    const btn = (t) => `<button type="button" style="min-height:44px;padding:0 16px;border-radius:999px;background:var(--fill);font-size:15px;font-weight:600">${t}</button>`
    row.append(
      window.__mk(`<div style="display:flex;flex-direction:column;gap:10px;padding:0 16px 14px">
        <div style="display:flex;flex-wrap:wrap;gap:8px">${btn('나머지 화면 둘러보기 · 10곳')}${btn('처음 힌트 다시 보기')}</div>
        <p style="margin:0;font-size:14px;line-height:20px;color:var(--muted-foreground)">연습은 컴퓨터에서 할 수 있어요. 휴대폰에서는 둘러보기와 힌트만 나와요.</p>
      </div>`),
    )
  }
}
/** 모두 보기 › 앱 정보 › 처음 안내 다시 보기 칸 펼침 (폰은 안내 한 줄 추가) */
async function openAllGuide(p, phoneNote) {
  await p.getByText('모두 보기', { exact: true }).first().click({ timeout: 3000 })
  await p.waitForTimeout(1200)
  await p.locator('#settings-guide button').first().click()
  await p.waitForTimeout(800)
  if (phoneNote)
    await p.evaluate(() => {
      const fold = document.querySelector('#settings-guide')
      const foot = fold.lastElementChild
      foot.append(window.__mk(`<p style="margin:0;padding:4px 0 0;width:100%;font-size:14px;line-height:20px;color:var(--muted-foreground)">연습은 컴퓨터에서 할 수 있어요. 휴대폰에서는 둘러보기와 힌트만 나와요.</p>`))
    })
  await p.evaluate(() => document.querySelector('#settings-guide').scrollIntoView({ block: 'center' }))
  await p.waitForTimeout(500)
}
/** 두 장을 나란히 한 장으로 (안 나: 기본 화면 + 모두 보기 › 앱 정보) */
async function sideBySide(files, labels, outName, mob) {
  const p = await (await b.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 })).newPage()
  const fs = await import('node:fs')
  const imgs = files.map((f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'))
  await p.setContent(`<body style="margin:0;background:#e9ebf0;font-family:-apple-system,'Apple SD Gothic Neo',sans-serif">
    <div id="w" style="display:inline-flex;gap:32px;padding:28px">${imgs
      .map((src, i) => `<figure style="margin:0"><figcaption style="font-size:${mob ? 26 : 30}px;font-weight:700;margin:0 0 14px;color:#1c1c1e">${labels[i]}</figcaption><img src="${src}" style="display:block;border-radius:${mob ? 36 : 16}px;box-shadow:0 2px 12px rgba(0,0,0,.12)"></figure>`)
      .join('')}</div></body>`)
  await p.waitForTimeout(300)
  await p.locator('#w').screenshot({ path: `${OUT}/${outName}.png` })
  await p.close()
}
/** PC 왼쪽 메뉴 아래쪽 '시작 안내' 단추 (업무 모드 줄 위) */
const S9_SIDEBAR = () => {
  const nav = document.querySelector('nav[aria-label="주요 메뉴"]')
  const work = [...nav.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === '업무 모드')
  let rowEl = work
  while (rowEl.parentElement !== nav) rowEl = rowEl.parentElement
  rowEl.before(
    window.__mk(`<button type="button" style="display:flex;align-items:center;gap:8px;min-height:40px;margin:2px 4px 4px;padding:0 12px;border-radius:999px;background:var(--sel);color:var(--primary-press, var(--primary));font-size:13px;font-weight:600;flex:none">${window.__ic('flag', 16)}<span style="flex:1;text-align:left">시작 안내</span>${window.__ic('chev', 14)}</button>`),
  )
}
/** 폰 '더보기' 목록 안 '시작 안내' 한 줄 (도움말 줄 복제) */
const S9_PHONE_MORE = () => {
  const help = [...document.querySelectorAll('[role=dialog] button, [role=dialog] a')].find((e) => e.innerText.trim() === '도움말')
  const row = help.cloneNode(true)
  row.dataset.mock = '1'
  const svg = row.querySelector('svg')
  svg.outerHTML = window.__ic('flag', 24, `class="${svg.getAttribute('class')}"`)
  const label = [...row.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === '도움말') || row
  label.innerHTML = '시작 안내<span style="display:block;font-size:14px;line-height:20px;font-weight:400;color:var(--muted-foreground);white-space:normal">연습은 컴퓨터에서 할 수 있어요. 휴대폰에서는 둘러보기와 힌트만 나와요.</span>'
  label.style.whiteSpace = 'normal'
  row.style.height = 'auto'
  row.style.minHeight = '64px'
  row.style.alignItems = 'center'
  help.after(row)
}

// ── 실행 ──

const PC = { w: 1400, h: 900 }
const SMALL = { w: 1024, h: 768 }

for (const [suffix, size] of [['pc', PC], ['1024', SMALL]]) {
  const tag = suffix === 'pc' ? '-pc' : '-1024'
  // s1
  if (suffix === 'pc' && want('s1-before')) {
    const p = await openOnb(size)
    await shot(p, 's1-before-pc')
    await p.context().close()
  }
  if (want(suffix === 'pc' ? 's1-after-pc' : 's1-after-1024')) {
    const p = await openOnb(size)
    await p.evaluate(() => (window.__LATER = () => {}))
    await p.evaluate(S1_AFTER)
    await p.waitForTimeout(300)
    await shot(p, `s1-after${tag}`)
    await p.context().close()
  }
  // s2
  if (suffix === 'pc' && want('s2-before')) {
    const p = await openOnb(size)
    await toPick(p)
    await shot(p, 's2-before-pc')
    await p.context().close()
  }
  for (const opt of ['a', 'b', 'c']) {
    const name = `s2-opt-${opt}${tag}`
    if (!want(name)) continue
    if (suffix === '1024' && opt !== 'a') continue // 1024 확인은 추천 안만
    const p = await openOnb(size)
    await toPick(p)
    await p.evaluate(`window.__LATER = ${LATER_NOTE.toString()}`)
    await p.evaluate(S2, opt)
    await p.waitForTimeout(300)
    await shot(p, name)
    await p.context().close()
  }
  // s3
  if (suffix === 'pc' && want('s3-before')) {
    const p = await openOnb(size)
    await toFinish(p)
    await shot(p, 's3-before-pc')
    await p.context().close()
  }
  const s3 = [
    [`s3-after${tag}`, {}],
    ...(suffix === 'pc'
      ? [
          ['s3-hint-opt-b-pc', { hintLine: true }],
          ['s3-reward-opt-b-pc', { reward: 'funds' }],
          ['s3-reward-opt-c-pc', { reward: 'none' }],
        ]
      : []),
  ]
  for (const [name, o] of s3) {
    if (!want(name)) continue
    const p = await openOnb(size)
    await toFinish(p)
    await p.evaluate(S3_AFTER, o)
    await p.waitForTimeout(300)
    await shot(p, name)
    await p.context().close()
  }
  if (suffix === 'pc' && want('s3-tour-opt-b')) {
    const p = await openOnb(size)
    await toFinish(p)
    await p.evaluate(TOUR_ASK)
    await p.waitForTimeout(300)
    await shot(p, 's3-tour-opt-b-pc', ['[data-tour-ask]'])
    await p.context().close()
  }
  if (suffix === 'pc' && want('s3-tour-opt-c')) {
    // 첫 직원을 막 뽑은 상태: 직원 1명 · 업무 0건 · 안내 끝
    const p = await open({ ...size, q: '&fresh=1' })
    await p.evaluate(() => {
      const S = window.__officeStore
      S.setState({ staff: S.getState().staff.filter((x) => x.kind !== 'hired').concat(S.getState().staff.filter((x) => x.kind === 'hired').slice(0, 1)) })
      S.getState().setView('today')
    })
    await p.waitForTimeout(1500)
    const t = await p.evaluate(TOUR_BUBBLE)
    console.log('말풍선 대상:', t)
    await p.waitForTimeout(300)
    await shot(p, 's3-tour-opt-c-pc', ['[data-tour-bubble]'])
    await p.context().close()
  }
}

// s9 설정 (PC 1400 · 폰 390)
const scrollBottom = () => {
  const h = [...document.querySelectorAll('h3')].find((e) => e.textContent.trim() === '앱 정보')
  let sc = h.parentElement
  while (sc && !['auto', 'scroll'].includes(getComputedStyle(sc).overflowY)) sc = sc.parentElement
  sc = sc || document.scrollingElement
  sc.scrollTop = sc.scrollHeight
}
for (const mob of [false, true]) {
  const dev = mob ? 'phone' : 'pc'
  const off = mob ? 260 : Number(process.env.PC_OFF || 150)
  if (want(`s9-before-${dev}`) || want(`s9-opt-b-${dev}`)) {
    const p = await openSettings(mob)
    await p.evaluate(`(${scrollToGroup.toString()})('앱 정보', ${off})`)
    if (!mob) await p.evaluate(scrollBottom)
    await p.waitForTimeout(500)
    await shot(p, `s9-before-${dev}`)
    await p.context().close()
  }
  if (want(`s9-opt-a-${dev}`)) {
    const p = await openSettings(mob)
    await p.evaluate(S9_ROW, { phoneNote: mob })
    await p.evaluate(`(${scrollToGroup.toString()})('앱 정보', ${off})`)
    if (!mob) await p.evaluate(scrollBottom)
    await p.waitForTimeout(500)
    await shot(p, `s9-opt-a-${dev}`)
    await p.context().close()
  }
  if (want(`s9-opt-b-${dev}`)) {
    const p = await openSettings(mob)
    await openAllGuide(p, mob)
    await shot(p, `s9-opt-b-${dev}-all`)
    await p.context().close()
    await sideBySide([`${OUT}/s9-before-${dev}.png`, `${OUT}/s9-opt-b-${dev}-all.png`], ['기본 설정 화면 (지금 그대로)', '모두 보기 › 앱 정보 › 처음 안내 다시 보기'], `s9-opt-b-${dev}`, mob)
    const fs = await import('node:fs')
    fs.unlinkSync(`${OUT}/s9-opt-b-${dev}-all.png`)
  }
  if (want(`s9-opt-c-${dev}`)) {
    const p = await openSettings(mob)
    if (mob) {
      await p.getByRole('button', { name: /더보기/ }).first().click()
      await p.waitForTimeout(1500)
      await p.evaluate(S9_PHONE_MORE)
    } else {
      await p.evaluate(`(${scrollToGroup.toString()})('앱 정보', ${off})`)
    if (!mob) await p.evaluate(scrollBottom)
      await p.evaluate(S9_SIDEBAR)
    }
    await p.waitForTimeout(500)
    await shot(p, `s9-opt-c-${dev}`)
    await p.context().close()
  }
}

await b.close()
console.log('\n== 검사 ==\n' + report.join('\n'))
