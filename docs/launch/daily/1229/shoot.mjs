// 12-29 캐러셀 원본 화면 촬영 (AI Office 2.0.0 미리보기, 예시 회사). 앱 소스는 그대로 두고, 가짜 셸이 보내는 snapshot 이벤트에 상황만 얹어 앱의 진짜 화면이 그리게 한다.
// 준비: cd app && npx vite build -c vite.mobile.config.mts --mode preview --outDir /tmp/daily/v2 → /tmp/daily를 localhost:5491로 띄우기 (python -m http.server는 동시 연결이 적어 화면이 비기도 한다 — request_queue_size를 늘려 띄울 것)
// 사용(Node 24 — 앱의 .ts를 바로 읽는다): node shoot.mjs [주소=http://localhost:5491/v2/mobile-preview.html] [이름 일부 — 그것만 다시 찍기]
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
const { default: pw } = await import(`${homedir()}/gwanak-hiking/node_modules/@playwright/test/index.js`)
// 카드 내용은 손으로 짓지 않고, 앱이 카드를 만들 때 쓰는 함수(main/hired.ts askApproval·error 처리)로 만든다
import { approvalDetailOf } from '../../../../app/src/shared/approvalDetail.ts'
import { approvalImpactOf } from '../../../../app/src/shared/approvalImpact.ts'
import { effectOf } from '../../../../app/src/shared/approvalEffect.ts'
import { faultInfoOf } from '../../../../app/src/shared/faultTriage.ts'

const URL_BASE = process.argv[2] ?? 'http://localhost:5491/v2/mobile-preview.html'
const ONLY = process.argv[3] ?? ''
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'shots')
mkdirSync(OUT, { recursive: true })

const min = 60_000
const now = Date.now()

// ── 결재: 조사무(d8)가 거래처에 보낼 메일 ──
const TOOL = 'mcp__gmail__send_email'
const MAIL = {
  to: ['포장재 담당 <box@example.com>', '택배 담당 <parcel@example.com>'],
  subject: '새해 첫 주 발주 일정 안내',
  body: '안녕하세요. 온라인 가게 운영팀입니다.\n1월 1일은 쉬고, 발주서는 1월 4일 월요일 오전에 보내 드리겠습니다.\n급한 물건은 12월 30일까지 답장으로 알려 주세요.\n새해 복 많이 받으세요.',
}
const mailApproval = { id: 'd8:mail', staffId: 'd8', toolName: TOOL, summary: JSON.stringify(MAIL).slice(0, 80), effectI18n: effectOf(TOOL, MAIL) ?? undefined, detail: approvalDetailOf(TOOL, MAIL) ?? undefined, impact: approvalImpactOf(TOOL, MAIL), createdAt: now - 3 * min }
const REASON = '월요일 오전 10시라고 시간까지 적어 주세요.'
const MAIL_CASE = { staff: { d8: { status: 'waiting', activity: '', approvals: [mailApproval] } } }

// ── 멈춤: 나회계(d5)가 '이번 달 지출 정리'를 하다 오류로 멈춤 (main/office.ts returnToTodo처럼 할 일 + failure) ──
const stopped = (message) => ({
  staff: { d5: { status: 'error', activity: message, approvals: [], fault: { ...faultInfoOf({ message }), at: now - 2 * min, count: 1 } } },
  tasks: { ds1: { status: 'todo', failure: { at: now - 2 * min, reason: message } } },
})

/** 미리보기의 지금 snapshot에 상황을 얹어 앱에 보낸다 */
const push = async (p, patch) => {
  await p.evaluate(async (patch) => {
    const s = await window.office.snapshot()
    const merge = (list, by) => list.map((x) => (by?.[x.id] ? { ...x, ...by[x.id] } : x))
    const data = { ...s, staff: merge(s.staff, patch.staff), tasks: merge(s.tasks, patch.tasks) }
    window.OfficeBridge.onmessage({ data: JSON.stringify({ type: 'event', name: 'snapshot', data }) })
  }, patch)
  await p.waitForTimeout(1200)
}
/** 위에 뜬 알림 알약 닫기 — 닫으면 다음 알림이 이어 뜨기도 해서 몇 번 되풀이한다 */
const closeIsland = async (p) => {
  const x = p.locator('.isl-xb').first()
  for (let i = 0; i < 5; i++) {
    if (await x.isVisible().catch(() => false)) await x.click()
    else if (i > 1) return
    await p.waitForTimeout(800)
  }
}
const press = async (p, target, ms = 1200) => { await target.first().click(); await p.waitForTimeout(ms) }
const openMail = async (p) => {
  await push(p, MAIL_CASE)
  await closeIsland(p)
  await press(p, p.getByText('새해 첫 주 발주 일정 안내'))
  await closeIsland(p)
}
const openStopped = (message) => async (p) => {
  await push(p, stopped(message))
  await closeIsland(p)
  await press(p, p.getByRole('button', { name: /이번 달 지출 정리.*실패/s }))
  await closeIsland(p)
}

/** [파일 이름, 주소 옵션, 찍기 전 동작] */
const SHOTS = [
  ['02-approval-phone', 'view=today', openMail],
  ['03-revise-phone', 'view=today', async (p) => {
    await openMail(p)
    await press(p, p.getByRole('button', { name: '고쳐 달라', exact: true }).filter({ visible: true }))
    await p.locator('textarea').last().fill(REASON)
    await p.waitForTimeout(1200)
  }],
  // 본문 끝: [그냥 반려]·[이 일 멈추기]와 아래 고정 줄 [고쳐 달라]·[보내기 허락]이 한 화면에
  ['03-buttons-phone', 'view=today', async (p) => {
    await openMail(p)
    await p.getByRole('button', { name: '그냥 반려', exact: true }).last().evaluate((el) => {
      for (let n = el.parentElement; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(n).overflowY)) n.scrollTop = n.scrollHeight
    })
    await p.waitForTimeout(1000)
  }],
  ['04-stopped-phone', 'view=today', openStopped('API Error: 401 authentication failed: token has expired')],
  ['04-stopped-net-phone', 'view=today', openStopped('API Error: Connection error (ECONNRESET)')],
  ['04-stop-button-phone', 'room=dt1', async (p) => {
    await push(p, { staff: { d5: { status: 'working', activity: '엑셀 표 만드는 중', approvals: [], progress: { state: 'working', text: '이번 달 지출을 엑셀로 정리해 줘', room: 'dt1', queued: 0 } } } })
    await closeIsland(p)
  }],
]

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true })
let failed = 0
for (const [name, query, act] of SHOTS) {
  if (!name.includes(ONLY)) continue
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'light' })
  context.setDefaultTimeout(8000)
  const p = await context.newPage()
  p.on('pageerror', (e) => console.log(`  화면 오류: ${String(e.stack).slice(0, 500)}`))
  try {
    await p.goto(`${URL_BASE}?lang=ko&demo=ko&tips=0&calm=1&mode=light&${query}`)
    await p.waitForSelector('html[data-preview-ready="1"]')
    await p.waitForTimeout(3000)
    await act(p)
    await p.evaluate(() => document.fonts.ready)
    // 잘라 쓸 자리: 화면에 보이는 요소의 3배 픽셀 좌표
    const boxes = await p.evaluate(() => {
      const out = []
      for (const e of document.querySelectorAll('button, dl, textarea, section[role=alert], [role=status], h1, h2, h3')) {
        const r = e.getBoundingClientRect()
        if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || !e.checkVisibility()) continue
        out.push(`${e.tagName.toLowerCase()} [${[r.x, r.y, r.width, r.height].map((v) => Math.round(v * 3)).join(',')}] ${(e.innerText || e.value || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 60)}`)
      }
      return out
    })
    await p.screenshot({ path: join(OUT, `${name}.png`) })
    const text = await p.evaluate(() => document.body.innerText)
    const bad = text.match(/\/Users\/\S*|[\w.+-]+@(?!example\.com)[\w-]+\.\w+/gi)
    console.log(`찍음 ${name}${bad ? `  !! ${[...new Set(bad)].join(' ')}` : ''}\n  ${boxes.join('\n  ')}`)
  } catch (e) {
    failed++
    await p.screenshot({ path: `/tmp/daily/fail-${name}.png` }).catch(() => {})
    console.log(`실패 ${name}\n  ${String(e.message).split('\n').slice(0, 6).join(' ')}`)
  }
  await context.close()
}
await browser.close()
process.exit(failed ? 1 : 0)
