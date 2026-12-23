// AI Office 2.0 예고 게시물의 원본 화면 촬영 (plan.md 3장). 카드 조립은 하지 않는다.
// 사용: node shoot.mjs [서버 주소=http://localhost:5488] [이름 일부 — 그것만 다시 찍기]
// 서버에는 /v1-phone /v1-pc (1.10.1) · /v2-phone /v2-pc (2.0) 미리보기 빌드가 있어야 한다.
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pw from '/Users/joonyoung/gwanak-hiking/node_modules/@playwright/test/index.js'

const BASE = (process.argv[2] ?? 'http://localhost:5488').replace(/\/$/, '')
const ONLY = process.argv[3] ?? ''
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'shots')
mkdirSync(OUT, { recursive: true })

const COMMON = 'lang=ko&demo=ko&tips=0&calm=1'
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'light' }
const PC = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' }

const wait = (p, ms) => p.waitForTimeout(ms)
const press = async (p, target, ms = 1000) => {
  const el = (typeof target === 'string' ? p.locator(target) : target).first()
  await el.click()
  await wait(p, ms)
}
/** 있으면 누르고 없으면 넘어간다 (안내 창 닫기용) */
const pressIf = async (p, target) => {
  const el = (typeof target === 'string' ? p.locator(target) : target).first()
  if (await el.isVisible().catch(() => false)) await press(p, el, 600)
}
/** 위에 뜬 알림 알약 닫기 (2.0) */
const closeIsland = (p) => pressIf(p, '.isl-xb')
/**
 * 1.10.1 안내 치우기: '휴대폰 연결이 바뀌었어요' 창 · 처음 한 번 힌트 · 위쪽 GPT 연결 띠.
 * 1.10.1 미리보기는 설정을 저장하지 않아 닫아도 다시 뜬다 → 앱에서 [힌트 모두 끄기]·띠의 [닫기]를 눌렀을 때와 같은 설정을 넣는다
 */
const closeV1Notices = async (p) => {
  await p.evaluate(async () => {
    const s = await window.office.snapshot()
    window.OfficeBridge.onmessage({ data: JSON.stringify({ type: 'event', name: 'snapshot', data: { ...s, settings: { ...s.settings, isHintsOff: true, isProviderBannerSeen: true } } }) })
  })
  await wait(p, 300)
  await pressIf(p, p.getByRole('dialog').getByRole('button', { name: '확인', exact: true }))
  await pressIf(p, p.getByRole('button', { name: '알겠어요', exact: true }))
}
/** '이런 일 시켜 보세요' 전체 보기 — examples=all로 열면 위 알림을 닫을 때 시트까지 닫히므로, 알림을 먼저 닫고 새 업무 › 전체 보기로 연다 */
const openExamples = async (p) => {
  await closeIsland(p)
  await press(p, p.getByRole('button', { name: '새 업무', exact: true }))
  await press(p, p.getByRole('button', { name: '전체 보기', exact: true }), 1500)
}
/** PC 배치: 미리보기는 늘 폰 셸 표시(data-shell)를 달아 메뉴 높이가 줄어든다. 실제 PC 앱엔 없는 표시라 뗀다 */
const asPcShell = async (p) => {
  await p.evaluate(() => delete document.documentElement.dataset.shell)
  await wait(p, 800)
}
/** 1.10.1 미리보기의 가짜 galleryList는 비동기라 빈 객체로 넘어와 화면이 깨진다 → 1.10.1 예시 데이터의 끝난 업무로 목록을 돌려준다 */
const fixV1Gallery = (p, isEmpty) =>
  p.evaluate((isEmpty) => {
    const at = Date.now()
    const e = (id, title, staffId, staffName, summary, ago) => ({ id, title, staffId, staffName, teamId: 'dt2', labId: 'dl1', summary, body: summary, links: [], images: [], files: [], finishedAt: at - ago * 60_000, origin: 'owner' })
    const list = isEmpty ? [] : [e('dk7', '지난달 가입 전환율 분석', 'd7', '류데이터', '전환율 4.2%', 8), e('dk4', '결제 API 연동', 'd6', '백서버', 'PR 올림', 15), e('dk8', '경쟁 습관 앱 요금제 비교', 'd9', '유리서치', '비교표 정리', 22)]
    window.office.galleryList = async () => list
  }, isEmpty)

const today = (p) => closeIsland(p)
const v1Gallery = (isEmpty) => async (p) => {
  await fixV1Gallery(p, isEmpty)
  await press(p, p.getByRole('button', { name: /업무 보드/ }))
  await press(p, p.getByRole('tab', { name: '결과물', exact: true }), 1500)
  await closeV1Notices(p)
}

/** [파일 이름, 빌드, 주소 옵션, 찍기 전 동작] */
const SHOTS = [
  ['01-v2-today-phone', 'v2-phone', 'view=today&mode=light', today],
  ['02-v1-home-pc', 'v1-pc', '', async (p) => { await closeV1Notices(p); await asPcShell(p); await wait(p, 2500) }],
  ['02-v2-today-pc', 'v2-pc', 'view=today&mode=light', async (p) => { await closeIsland(p); await asPcShell(p) }],
  ['03-v1-chat-phone', 'v1-phone', 'view=chat', closeV1Notices],
  ['03-v2-memo-phone', 'v2-phone', 'view=memo&story=doing&mode=light', async (p) => { await closeIsland(p); await press(p, p.getByText('12월 할 일')) }],
  ['04-v1-chat-phone', 'v1-phone', 'view=chat', async (p) => {
    await closeV1Notices(p)
    // 여러 일이 섞인 앞부분으로 올린다
    await p.getByText('결제 API 연동 이번 주 안에').first().evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await wait(p, 1000)
  }],
  // openthread=ds1만 주면 예시 업무가 들어오기 전에 열려 실패한다 → 운영팀 방에서 업무 대화를 누른다
  ['04-v2-thread-phone', 'v2-phone', 'view=chat&room=dt1&story=doing&mode=light', async (p) => {
    await closeIsland(p)
    await press(p, p.locator(`[aria-label="'이번 달 지출 정리' 업무 대화방 열기"]`), 1800)
    await closeIsland(p)
  }],
  ['05-v1-results-phone', 'v1-phone', '', v1Gallery(false)],
  ['05-v1-results-empty-phone', 'v1-phone', '', v1Gallery(true)],
  ['05-v2-excel-phone', 'v2-phone', 'view=gallery&story=done&mode=light', async (p) => { await closeIsland(p); await press(p, '[aria-label^="크게 보기"]', 1800) }],
  ['06-v1-examples-phone', 'v1-phone', 'view=dashboard', async (p) => {
    await closeV1Notices(p)
    await p.getByText('이런 일을 시킬 수 있어요').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await wait(p, 1000)
  }],
  ['06-v2-examples-phone', 'v2-phone', 'view=today&mode=light', openExamples],
  ['07-v2-dark-today-phone', 'v2-phone', 'view=today&mode=dark', today],
  ['07-v2-errand-phone', 'v2-phone', 'view=today&mode=light', async (p) => { await openExamples(p); await press(p, p.getByText('항공권 3곳 비교표'), 1500) }],
  ['07-v2-watch-phone', 'v2-phone', 'view=schedule&mode=light', async (p) => {
    await closeIsland(p)
    await press(p, p.getByRole('button', { name: '새 예약' }), 1200)
    await press(p, p.getByText('페이지 지켜보기'), 1200)
    // 담당 직원을 골라야 [저장]이 켜진다 (안 고르면 회색 글자로 흐리다)
    const pick = p.locator('select', { has: p.locator('option', { hasText: '유리서치' }) })
    if (await pick.count()) {
      const value = await pick.first().locator('option', { hasText: '유리서치' }).first().getAttribute('value')
      await pick.first().selectOption(value)
    } else {
      await press(p, p.getByText('직원 고르기'), 800)
      await press(p, p.getByText('유리서치', { exact: false }).last(), 800)
    }
    // 지시문이 [저장] 버튼에 가리지 않게 끝까지 내린다
    await p.locator('textarea').last().evaluate((el) => {
      for (let n = el.parentElement; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(n).overflowY)) n.scrollTop = n.scrollHeight
    })
    await wait(p, 1500)
  }],
]

// 엑셀 표는 sandbox 액자(iframe) 안에 있다. 크롬이 액자를 다른 프로세스로 그리면 3배 캡처에서 1/3만 찍혀서, 한 프로세스로 그리게 한다
const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-features=IsolateSandboxedIframes', '--disable-site-isolation-trials'] })
let failed = 0
for (const [name, site, query, act] of SHOTS) {
  if (!name.includes(ONLY)) continue
  const context = await browser.newContext(site.endsWith('-pc') ? PC : PHONE)
  context.setDefaultTimeout(8000)
  const p = await context.newPage()
  const url = `${BASE}/${site}/mobile-preview.html?${COMMON}${query ? `&${query}` : ''}`
  try {
    await p.goto(url)
    if (site.startsWith('v2')) await p.waitForSelector('html[data-preview-ready="1"]')
    await wait(p, 3000) // 지도 그림·알림이 자리 잡을 때까지
    await act(p)
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({ path: join(OUT, `${name}.png`) })
    // 보이면 안 되는 글자: 실제 홈 경로 · example.com이 아닌 메일
    const text = await p.evaluate(() => document.body.innerText)
    const bad = text.match(/\/Users\/\S*|[\w.+-]+@(?!example\.com)[\w-]+\.\w+|joonyoung/gi)
    console.log(`찍음 ${name} ${url}${bad ? `  !! ${[...new Set(bad)].join(' ')}` : ''}`)
  } catch (e) {
    failed++
    console.log(`실패 ${name} ${url}\n  ${String(e.message).split('\n').slice(0, 4).join(' ')}`)
  }
  await context.close()
}
await browser.close()
process.exit(failed ? 1 : 0)
