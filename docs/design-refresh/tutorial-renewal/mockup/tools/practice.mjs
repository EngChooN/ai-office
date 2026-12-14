// 튜토리얼 개편 시안 — 업무 연습 1단계(s4)·구경 단계(s5, 업무 모드 s5work)·회의 연습 1단계(s6) 전/후
// 앱 코드는 고치지 않고 미리보기 화면 위에 덧입힌다 (문구 교체·상자 위치·스타일).
// node practice.mjs [pc|1024]   — pc: 1400×900 전·후 모두, 1024: 1024×768 후만
// 결과: ../s4-before-pc.png … (1024는 s4-after-1024.png 식). 검사 숫자(겹침·잘림)는 콘솔에 JSON으로
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..')
const size = process.argv[2] === '1024' ? '1024' : 'pc'
const [W, H] = size === '1024' ? [1024, 768] : [1400, 900]
const isBefore = size === 'pc'

// 기획서 §6-2·§6-3 문구 (b1은 PC에 '회의' 탭이 없어 바꾼 문구 — 보고 참고)
const TXT = {
  p1: "연습 직원 3명이 이미 와 있어요. 먼저 왼쪽 '대화'를 눌러 단체방을 열어요.",
  auto2: '팀원들이 일하는 모습을 구경해요.',
  auto2Work: '팀원들이 일하는 중이에요. 잠깐 기다려요.',
  b1: "여러 직원의 생각이 필요하면 회의를 열어요. 왼쪽 '대화'를 열고 맨 위 '회의실'을 눌러요.",
}

const b = await chromium.launch()
const report = []

async function openPage(work) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => console.log('pageerror', e.message))
  await p.goto(`http://localhost:5427/mobile-preview.html?iso&lang=ko&tips=0&mode=light&tut=1`, { timeout: 60000 })
  await p.waitForTimeout(3000)
  await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell')))
  await closePhoneDlg(p)
  // __officeStore는 사무실 지도를 한 번 띄워야 생긴다
  for (let i = 0; i < 3 && !(await p.evaluate(() => !!window.__officeStore)); i++) {
    await p.locator('[data-tour="nav-map"]').first().click({ force: true }).catch(() => {})
    await p.waitForTimeout(1500)
    await closePhoneDlg(p)
    await p.getByRole('button', { name: '들어가기', exact: true }).first().click().catch(() => {})
    await p.waitForTimeout(2000)
  }
  if (!(await p.evaluate(() => !!window.__officeStore))) throw new Error('store 없음')
  if (work) {
    await p.getByRole('switch').first().click()
    await p.waitForTimeout(1000)
  }
  return p
}

async function closePhoneDlg(p) {
  for (let i = 0; i < 3; i++) {
    const btn = p.getByRole('button', { name: '내 휴대폰이 맞아요' })
    if (!(await btn.count())) return
    await btn.first().click().catch(() => {})
    await p.waitForTimeout(600)
  }
}

const setTut = (p, t) =>
  p.evaluate((t) => {
    const s = window.__officeStore
    s.setState({ tutorial: { ...s.getState().tutorial, stepAt: Date.now(), note: null, waitMs: null, view: null, ...t } })
  }, t)

/** 덧입힌 것 되돌리기 */
const undo = (p) =>
  p.evaluate(() => {
    document.querySelectorAll('[data-mock]').forEach((e) => e.remove())
    const box = document.querySelector('[data-tutorial-guide]')
    if (box?.dataset.mockCss !== undefined) {
      box.style.cssText = box.dataset.mockCss
      delete box.dataset.mockCss
    }
    if (box?.dataset.mockGlass) {
      box.classList.add('glass-panel')
      delete box.dataset.mockGlass
    }
    const ov = document.querySelector('div.pointer-events-none.fixed.border-primary[aria-hidden]')
    if (ov?.dataset.mockCss !== undefined) {
      ov.style.cssText = ov.dataset.mockCss
      delete ov.dataset.mockCss
    }
  })

/**
 * 덧입히기: hint 문구 · 강조 대상(sel 함수 문자열이 돌려주는 요소)으로 강조 테두리 이동 · 상자 자리(place) · 흰 판(solid)
 * place(target, box, view) => {left, top, width}
 */
async function overlay(p, { hint, targetFn, place, solid, button }) {
  await p.evaluate(
    ({ hint, targetFn, place, solid, button }) => {
      const box = document.querySelector('[data-tutorial-guide]')
      const target = targetFn ? new Function(`return (${targetFn})()`)() : null
      if (hint) {
        const bEl = box.querySelector('b')
        bEl.firstChild.nodeValue = hint
      }
      if (button) {
        // 대상을 직접 누르는 단계 — '다음' 대신 '이 단계 건너뛰기' (다른 view 단계와 같은 단추)
        const last = [...box.querySelectorAll('button')].pop()
        const texts = [...last.childNodes].filter((n) => n.nodeType === 3)
        texts.forEach((n, i) => (n.nodeValue = i === 0 ? button : ''))
        last.className = last.className.replace(/bg-primary\b/g, 'bg-(--fill)').replace(/text-primary-foreground/g, 'text-primary')
      }
      if (box.dataset.mockCss === undefined) box.dataset.mockCss = box.style.cssText
      if (solid) {
        if (box.classList.contains('glass-panel')) {
          box.classList.remove('glass-panel')
          box.dataset.mockGlass = '1'
        }
        box.style.setProperty('background', '#fff', 'important')
        box.style.setProperty('backdrop-filter', 'none', 'important')
        box.style.setProperty('-webkit-backdrop-filter', 'none', 'important')
        box.style.setProperty('box-shadow', '0 10px 30px rgba(15,23,42,.18), 0 2px 6px rgba(15,23,42,.08)', 'important')
      }
      // 강조 테두리: 앱 것이 있으면 옮기고, 없으면 같은 모양으로 새로 그린다
      if (target) {
        const r = target.getBoundingClientRect()
        let ov = document.querySelector('div.pointer-events-none.fixed.border-primary[aria-hidden]')
        if (!ov) {
          ov = document.createElement('div')
          ov.dataset.mock = '1'
          ov.setAttribute('aria-hidden', 'true')
          ov.className = 'border-primary pointer-events-none fixed z-[84] rounded-lg border-2'
          ov.style.boxShadow = '0 0 0 9999px var(--overlay-bg)'
          document.body.appendChild(ov)
        } else if (ov.dataset.mockCss === undefined) ov.dataset.mockCss = ov.style.cssText
        ov.style.transition = 'none'
        Object.assign(ov.style, { left: r.left - 5 + 'px', top: r.top - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px' })
      }
      if (place) {
        const tr = target?.getBoundingClientRect() ?? null
        const pos = new Function('t', 'box', 'vw', 'vh', `return (${place})(t, box, vw, vh)`)(tr, box, innerWidth, innerHeight)
        box.style.setProperty('transition', 'none', 'important')
        box.style.setProperty('bottom', 'auto', 'important')
        box.style.setProperty('transform', 'none', 'important')
        box.style.setProperty('translate', 'none', 'important')
        box.style.setProperty('left', pos.left + 'px', 'important')
        box.style.setProperty('top', pos.top + 'px', 'important')
        if (pos.width) box.style.setProperty('width', pos.width + 'px', 'important')
      }
    },
    { hint, targetFn: targetFn?.toString(), place: place?.toString(), solid, button },
  )
  await p.waitForTimeout(600)
}

/** 검사: 상자 rect와 대상 rect들의 겹친 넓이 · 상자·글자 잘림 */
async function check(p, name, targetFns) {
  const r = await p.evaluate((fns) => {
    const rect = (e) => {
      const r = e.getBoundingClientRect()
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }
    }
    const inter = (a, c) => Math.max(0, Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y))
    const box = document.querySelector('[data-tutorial-guide]')
    const bx = rect(box)
    const targets = Object.entries(fns).map(([label, fn]) => {
      const e = new Function(`return (${fn})()`)()
      if (!e) return { label, missing: true }
      const t = rect(e)
      return { label, rect: t, overlapPx: inter(bx, t) }
    })
    const clipped = [box, ...box.querySelectorAll('b,p,button,span')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
      .filter((e) => e.clientWidth > 0)
      .map((e) => `${e.tagName}:${e.textContent.trim().slice(0, 20)} ${e.scrollWidth}/${e.clientWidth}×${e.scrollHeight}/${e.clientHeight}`)
    const inView = bx.x >= 0 && bx.y >= 0 && bx.x + bx.w <= innerWidth && bx.y + bx.h <= innerHeight
    return { box: bx, inView, hint: box.querySelector('b')?.textContent, targets, clipped }
  }, Object.fromEntries(Object.entries(targetFns).map(([k, f]) => [k, f.toString()])))
  report.push({ name, ...r })
}

const shot = async (p, name) => {
  await p.waitForTimeout(400)
  await p.screenshot({ path: join(OUT, `${name}-${size}.png`) })
}

// ── 대상 찾기 (페이지 안에서 돈다)
const navTalk = () => document.querySelector('[data-tour="nav-talk"]')
const meetingRow = () => {
  const rail = document.querySelector('[data-tour="nav-meeting"]')
  if (rail && rail.getBoundingClientRect().width > 0) return rail
  // 펼친 방 목록의 '회의실' 줄 (data-tour 없음)
  const leaf = [...document.querySelectorAll('aside b, aside span')].find((e) => e.children.length === 0 && e.textContent.trim() === '회의실' && e.getBoundingClientRect().width > 0)
  return leaf?.closest('button') ?? null
}
const enterBtn = () => [...document.querySelectorAll('button')].find((e) => e.innerText.trim() === '들어가기' && e.getBoundingClientRect().width > 0)
const viewBtn = () => [...document.querySelectorAll('button')].find((e) => /보기$/.test(e.innerText.trim()) && e.innerText.includes('확장') && e.getBoundingClientRect().width > 0)
const mapFooter = () => {
  const t = [...document.querySelectorAll('p,div,span')].filter((e) => e.children.length === 0 && /누른 채/.test(e.textContent) && e.getBoundingClientRect().width > 0)[0]
  return t?.parentElement ?? null
}
const practiceCard = () => {
  const s = [...document.querySelectorAll('span')].find((e) => e.textContent === '로그인 화면 만들기' && e.getBoundingClientRect().width > 0)
  let e = s
  while (e && !(e.getBoundingClientRect().height > 120 && /rounded/.test(String(e.className)))) e = e.parentElement
  return e ?? s
}

// ═════════ 지도 모드 페이지: s4 · s5 · s6
{
  const p = await openPage(false)

  // s4 업무 연습 1단계 (p1)
  await setTut(p, { scenario: 'task', step: 'p1', hint: 'tutorial.task.p1.hint', until: 'ack' })
  await p.waitForTimeout(1500)
  const hireBtn = () => document.querySelector('[data-tour="hire"]')
  if (isBefore) {
    await check(p, 's4-before', { 'hire(지금 강조)': hireBtn, '대화 메뉴': navTalk })
    await shot(p, 's4-before')
  }
  await overlay(p, {
    hint: TXT.p1,
    button: '이 단계 건너뛰기',
    solid: true,
    targetFn: navTalk,
    // 메뉴 오른쪽 빈 곳 — 사이드바 판 오른쪽 끝에서 12px, '대화' 줄 위 끝에 맞춘다
    place: (t, box) => {
      const side = document.querySelector('[data-tour="nav-talk"]').closest('aside,nav,[class*="sidebar"]') ?? document.querySelector('[data-tour="nav-talk"]').parentElement
      const left = Math.max(side.getBoundingClientRect().right, t.right + 5) + 12
      return { left, top: Math.max(12, t.top - 4), width: 340 }
    },
  })
  await check(p, 's4-after', { '대화 메뉴': navTalk })
  await shot(p, 's4-after')
  await undo(p)

  // s5 구경 단계 (a5wait) — 지도 밖(처음 회사 모습, 진단 사진 15와 같은 화면)
  await setTut(p, { scenario: 'task', step: 'a5wait', hint: 'tutorial.task.auto2.hint', note: 'tutorial.task.a5.toast', until: 'timer', waitMs: 8000 })
  await p.waitForTimeout(1500)
  await p.getByRole('button', { name: '밖으로' }).first().click().catch(() => {})
  await p.waitForTimeout(2000)
  await setTut(p, { scenario: 'task', step: 'a5wait', hint: 'tutorial.task.auto2.hint', note: 'tutorial.task.a5.toast', until: 'timer', waitMs: 8000 }) // 남은 초를 다시 8초부터
  await p.waitForTimeout(800)
  const mapTargets = { '지도 아래 글자줄': mapFooter, '확장 보기 단추': viewBtn, '들어가기 단추': enterBtn }
  if (isBefore) {
    await check(p, 's5-before', mapTargets)
    await shot(p, 's5-before')
  }
  await overlay(p, {
    solid: true,
    // 지도 판 위쪽 오른편(건물 이름 띠 오른쪽 빈 자리) — 아래 글자줄·보기·들어가기·확대 단추를 가리지 않는다
    place: (t, box, vw) => {
      const canvas = [...document.querySelectorAll('canvas')].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 200).sort((a, c) => c.width - a.width)[0]
      const width = Math.min(340, (canvas?.width ?? 400) - 32)
      const strip = [...document.querySelectorAll('div')].find((e) => e.children.length < 4 && /건물을 누르면|층 사무실|탕비실|창업/.test(e.textContent) && e.getBoundingClientRect().height < 90 && e.getBoundingClientRect().width > 300)
      const sr = strip ? strip.getBoundingClientRect() : null
      // 좁은 창(1024)은 건물 이름 띠가 짧아 상자가 이름을 가리므로, 띠 아래 지도 판 위쪽 오른편으로 내린다
      const top = sr ? (sr.width >= 700 ? sr.top + 8 : sr.bottom + 20) : canvas.top + 12
      return { left: (sr ? sr.right - 8 : canvas.right - 12) - width, top, width }
    },
  })
  await check(p, 's5-after', mapTargets)
  await shot(p, 's5-after')
  await undo(p)

  // s6 회의 연습 1단계 (b1) — 진단 사진 20처럼 대화 화면에서
  await p.evaluate(() => window.__officeStore.getState().setView('chat'))
  await setTut(p, { scenario: 'meeting', step: 'b1', hint: 'tutorial.meeting.b1.hint', until: 'view', view: 'meeting' })
  await p.waitForTimeout(1500)
  // '회의' 탭이 화면에 있는지
  const tab = await p.evaluate(() =>
    [...document.querySelectorAll('[role="tab"],button')].filter((e) => /^회의$/.test(e.innerText?.trim()) && e.getBoundingClientRect().width > 0).map((e) => e.outerHTML.slice(0, 120)),
  )
  report.push({ name: 'meeting-tab-visible', tab })
  if (isBefore) {
    await check(p, 's6-before', { '대화 메뉴(지금 강조)': navTalk, '회의실 줄(다음에 누를 곳)': meetingRow })
    await shot(p, 's6-before')
  }
  await overlay(p, {
    hint: TXT.b1,
    targetFn: meetingRow,
    solid: true,
    // 회의실 줄 오른쪽 (방 목록 판 밖) — 대화 메뉴·회의실 줄 모두 안 가림
    place: (t, box, vw) => {
      const pane = t && document.elementFromPoint(t.left + 2, t.top + 2)?.closest('aside')
      const right = Math.max(pane ? pane.getBoundingClientRect().right : 0, t.right + 5)
      const width = Math.min(340, vw - right - 24)
      return { left: right + 12, top: Math.max(12, t.top - 4), width }
    },
  })
  await check(p, 's6-after', { '대화 메뉴': navTalk, '회의실 줄': meetingRow })
  await shot(p, 's6-after')
  await p.context().close()
}

// ═════════ 업무 모드 페이지: s5work
{
  const p = await openPage(true)
  // 앞 단계에서 a5wait로 넘어올 때처럼 (단계가 바뀌어야 setView('map')이 돈다)
  await setTut(p, { scenario: 'task', step: 'a5', hint: 'tutorial.task.a5.hint', until: 'planApproved' })
  await p.waitForTimeout(800)
  await setTut(p, { scenario: 'task', step: 'a5wait', hint: 'tutorial.task.auto2.hint', note: 'tutorial.task.a5.toast', until: 'timer', waitMs: 8000 })
  await p.waitForTimeout(1500)
  report.push({ name: 's5work-view-after-setView(map)', view: await p.evaluate(() => window.__officeStore.getState().view) })
  if (isBefore) {
    await check(p, 's5work-before', {})
    await shot(p, 's5work-before')
  }
  // 후: 연습 업무 1건이 진행 중인 업무 보드 (가정: 연습 중엔 보드도 연습 업무만 — '오늘의 업무' 목록처럼)
  await p.evaluate(() => {
    const st = window.__officeStore, s = st.getState(), now = Date.now()
    const base = s.staff.find((x) => x.id === 's1')
    const mk = (id, name, role) => ({ ...base, id, name, role, isPractice: true, status: 'working' })
    const staff = [...s.staff, mk('tp1', '이리드', '리더 (기획자)'), mk('tp2', '박디자', '디자이너'), mk('tp3', '최코드', '개발자')]
    const task = {
      id: 'tpk', title: '로그인 화면 만들기', detail: '', status: 'doing', assigneeId: 'tp1', teamId: null, labId: null, result: '', createdAt: now - 60000, updatedAt: now - 5000, isPractice: true,
      plan: { spec: '', subtasks: [{ title: '로그인 화면 시안', detail: '', assigneeId: 'tp2', assigneeName: '박디자' }, { title: '로그인 화면 코드', detail: '', assigneeId: 'tp3', assigneeName: '최코드' }], status: 'approved', feedback: '', isAggregating: false, proposedAt: now - 30000 },
    }
    st.setState({ staff, tasks: [task], tutorial: { ...s.tutorial, stepAt: Date.now(), taskId: 'tpk', cast: { leadId: 'tp1', designerId: 'tp2', devId: 'tp3' } } })
    s.setView('board')
  })
  await p.waitForTimeout(1500)
  await p.evaluate(() => {
    const s = [...document.querySelectorAll('span')].find((e) => e.textContent === '로그인 화면 만들기')
    s?.scrollIntoView({ block: 'center' })
  })
  await p.waitForTimeout(600)
    await overlay(p, {
    hint: TXT.auto2Work,
    solid: true,
    targetFn: practiceCard,
    // 카드 오른쪽, 자리가 없으면 카드 위
    place: (t, box, vw) => {
      const width = 340
      if (t.right + 17 + width <= vw - 16) return { left: t.right + 17, top: t.top, width }
      return { left: Math.max(16, t.left), top: Math.max(12, t.top - 17 - box.offsetHeight), width }
    },
  })
  await p.evaluate(() => {
    const n = document.querySelector('[data-tutorial-guide] p')
    if (n) n.firstChild.nodeValue = '승인했어요. 팀원들이 일을 시작해요.'
  })
  await check(p, 's5work-after', { '연습 업무 카드': practiceCard })
  await shot(p, 's5work-after')
  await p.context().close()
}

await b.close()
console.log(JSON.stringify(report, null, 1))
