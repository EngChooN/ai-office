// 매일 릴스에 쓸 폰 장면을 실제로 눌러 녹화한다 (예시 회사 demo=ko). ../v2-teaser/video/record.mjs의 녹화 방식을 그대로 쓴다.
//   준비: cd app && npx vite build -c vite.mobile.config.mts --mode preview --outDir /tmp/daily/v2 → /tmp/daily를 localhost로 띄우기
//   사용: node record.mjs [--url http://localhost:5492/v2/mobile-preview.html] [--out /tmp/daily/rec] [use|excel|pick]
// 결과: <out>/<장면>.mp4 (30fps) + <장면>.json (누른 시각 events·taps)
import { homedir } from 'node:os'
const { chromium } = await import(`${homedir()}/gwanak-hiking/node_modules/@playwright/test/index.mjs`)
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const argv = process.argv.slice(2)
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d)
const URL_ = opt('--url', 'http://localhost:5492/v2/mobile-preview.html')
const OUT = opt('--out', '/tmp/daily/rec')
const only = argv.find((a) => ['use', 'excel', 'pick'].includes(a))
const VIEW = { width: 360, height: 640 }
const COMMON = 'lang=ko&demo=ko&tips=0&calm=1&mode=light&'

// 화면 녹화는 창 배율을 따라간다 — 3배로 띄워야 1080폭으로 또렷하다
// 손가락 표시: 움직이다가 누르면 눌리는 모양 + 퍼지는 고리. 누른 뒤 PRESS 안에 다 사라져, 바뀐 화면 위에 남지 않는다
const PRESS = 220
const FINGER = () => {
  const el = document.createElement('div')
  el.id = 'finger'
  el.style.cssText = 'position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(20,24,32,.34);border:2.5px solid #fff;box-shadow:0 3px 12px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;opacity:0;transform:translate(180px,560px)'
  document.documentElement.append(el)
  let at = [180, 560]
  window.__finger = {
    move: (x, y, ms) => {
      const a = el.animate([{ transform: `translate(${at[0]}px,${at[1]}px)`, opacity: getComputedStyle(el).opacity }, { opacity: 1, offset: 0.35 }, { transform: `translate(${x}px,${y}px)`, opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })
      at = [x, y]
      return a.finished.then(() => {})
    },
    press: (ms) => {
      const [x, y] = at
      const place = `translate(${x}px,${y}px)`
      el.animate([{ transform: `${place} scale(1)`, opacity: 1 }, { transform: `${place} scale(.72)`, opacity: 1, offset: 0.55 }, { transform: `${place} scale(.8)`, opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' })
      const r = document.createElement('div')
      r.style.cssText = `position:fixed;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;border:3px solid #0a66d8;z-index:2147483646;pointer-events:none`
      document.documentElement.append(r)
      r.animate([{ transform: 'scale(.7)', opacity: 1 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.then(() => r.remove())
    },
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-device-scale-factor=3', '--hide-scrollbars'] })
async function scene(name, query, before, act) {
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${URL_}?${COMMON}${query}`)
  await page.waitForSelector('html[data-preview-ready="1"]')
  await page.waitForTimeout(900)
  await page.evaluate(FINGER)
  await before(page)
  const dir = `${OUT}/${name}`
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  cdp.on('Page.screencastFrame', (f) => {
    const file = `${dir}/${String(frames.length).padStart(5, '0')}.jpg`
    writeFileSync(file, Buffer.from(f.data, 'base64'))
    frames.push({ file, t: f.metadata.timestamp })
    void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: VIEW.width * 3, maxHeight: VIEW.height * 3 })
  while (!frames.length) await page.waitForTimeout(20)
  const t0 = frames[0].t
  const clock = () => +(Date.now() / 1000 - t0).toFixed(3)
  const events = {}
  const taps = []
  const h = {
    page,
    mark: (k) => (events[k] = clock()),
    wait: (ms) => page.waitForTimeout(ms),
    tap: async (loc, k, { move = 520, rest = 130 } = {}) => {
      const box = await loc.first().boundingBox({ timeout: 4000 })
      if (!box) throw new Error(`${name}: ${k} 누를 자리를 못 찾음`)
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      await page.evaluate(([a, b, c]) => window.__finger.move(a, b, c), [x, y, move])
      await page.waitForTimeout(rest)
      taps.push({ k, t: h.mark(k), x: Math.round(x), y: Math.round(y) })
      await page.evaluate((ms) => window.__finger.press(ms), PRESS)
      await page.waitForTimeout(PRESS)
      h.mark(`${k}Done`)
      await page.touchscreen.tap(x, y)
    },
  }
  await act(h).catch(async (e) => {
    await page.screenshot({ path: `${OUT}/${name}-fail.png` })
    throw e
  })
  const end = clock()
  await cdp.send('Page.stopScreencast')
  // 바뀔 때만 오는 장면이라, 받은 시각 그대로 이어 30fps로 편다
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? t0 + end) - f.t).toFixed(4)}`).join('\n')
  writeFileSync(`${dir}/list.txt`, `${list}\nfile '${frames.at(-1).file}'\n`)
  const r = spawnSync('/opt/homebrew/bin/ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '10', '-preset', 'fast', `${OUT}/${name}.mp4`], { stdio: 'inherit' })
  if (r.status) throw new Error(`${name}: 영상 만들기 실패`)
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ seconds: end, frames: frames.length, errors, events, taps }, null, 1))
  console.log(name, end, '초', frames.length, '장', JSON.stringify(events), errors.length ? errors : '')
  await page.close()
}

// 녹화 전에 맨 위 알림 알약만 닫는다 (열린 창의 닫기 버튼은 건드리지 않게 자리로 가린다)
const closeNotice = async (p) => {
  for (let i = 0; i < 4; i++) {
    const isClosed = await p.evaluate(() => {
      const x = [...document.querySelectorAll('button[aria-label="닫기"]')].find((b) => b.getBoundingClientRect().bottom < 62)
      x?.click()
      return Boolean(x)
    })
    if (!isClosed) return
    await p.waitForTimeout(400)
  }
}
// 화면 목록을 끝까지 내린다 — 끝에서는 아래 메뉴 뒤에 글자가 비치지 않는다
const scrollToEnd = (p, behavior) =>
  p.evaluate((b) => [...document.querySelectorAll('div')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 8).forEach((e) => e.scrollTo({ top: 1e5, behavior: b })), behavior)
const jobs = {
  use: () =>
    scene('use', 'view=today&story=live&storyfirst=7800&storygap=1900', closeNotice, async (h) => {
      const { page: p, tap, wait, mark } = h
      const dlg = p.locator('[role=dialog]')
      mark('today')
      await wait(1500)
      // 목록을 끝까지 내린다. 끝에서는 아래 메뉴 뒤에 겹치는 글자가 없다
      mark('list')
      await scrollToEnd(p, 'smooth')
      await wait(900)
      mark('listEnd')
      await wait(150)
      await tap(p.getByRole('button', { name: '메모' }), 'memo')
      await wait(600)
      await tap(p.getByText('12월 할 일'), 'note')
      await wait(900)
      await tap(p.getByRole('button', { name: '시키기', exact: true }), 'assign')
      await wait(800)
      // 받을 직원이 보이게 창을 아래로 내린다
      mark('scroll')
      await dlg.getByText('나회계').first().evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      await wait(750)
      await tap(dlg.getByText('나회계'), 'staff')
      await wait(450)
      await tap(dlg.getByRole('button', { name: '시키기', exact: true }).last(), 'send')
      await wait(700)
      // '진행 중'이 붙은 메모까지 보인다. 여기서 업무 대화까지 가는 길(뒤로 → 대화 탭 → 운영팀 방)은 편집에서 잘라 낸다
      await wait(1700)
      mark('sent')
      await closeNotice(p)
      await p.getByRole('button', { name: '메모 목록으로' }).first().tap()
      await wait(400)
      await p.locator('button').filter({ hasText: /^\s*\d*\s*대화\s*\d*\s*$/ }).last().tap()
      await wait(400)
      await p.getByText('운영팀', { exact: true }).first().tap()
      await wait(500)
      await closeNotice(p)
      await p.getByRole('button', { name: "'이번 달 지출 엑셀로 정리하기' 업무 대화방 열기" }).last().tap()
      await wait(700)
      mark('thread')
      await p.getByText(/2,215,500원이에요/).filter({ visible: true }).first().waitFor({ timeout: 15000 })
      mark('final')
      await wait(2200)
    }),
  excel: () =>
    scene('excel', 'view=gallery&story=done', async (p) => {
      await closeNotice(p)
      await scrollToEnd(p, 'instant')
      await p.waitForTimeout(400)
    }, async (h) => {
      const { page: p, tap, wait, mark } = h
      mark('in')
      await wait(500)
      await tap(p.locator('button[aria-label^="크게 보기"]'), 'open')
      await wait(500)
      await wait(3500)
    }),
  // 빈 '새 업무' 창 → 예시 전체 보기 → '일정표 만들기' → 빈칸 채우기 → 맡기기
  pick: () =>
    scene('pick', 'view=today&story=live', async (p) => {
      await closeNotice(p)
      await p.getByRole('button', { name: '새 업무', exact: true }).first().tap()
      await p.waitForTimeout(900)
      await p.getByPlaceholder('예: 이번 주 매출을 표로 정리해 줘').tap()
      await p.waitForTimeout(300)
    }, async (h) => {
      const { page: p, tap, wait, mark } = h
      const type = async (loc, text) => {
        for (const c of text) { await loc.pressSequentially(c); await wait(75) }
      }
      mark('blank')
      await wait(3000)
      // '전체 보기'는 예시 줄의 오른쪽 끝에 있다 → 손으로 넘기듯 옆으로 민다
      const all = p.getByRole('button', { name: '전체 보기', exact: true }).first()
      mark('swipe')
      await all.evaluate((e) => e.scrollIntoView({ block: 'nearest', inline: 'end', behavior: 'smooth' }))
      await wait(900)
      await tap(all, 'all')
      await wait(1100)
      mark('list')
      await wait(500)
      await p.getByText('일정표 만들기').last().evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      await wait(1000)
      await tap(p.getByText('일정표 만들기').last(), 'card')
      await wait(900)
      mark('form')
      const todos = p.getByPlaceholder('예: 시안 만들기, 검토, 인쇄 맡기기')
      await tap(todos, 'todos')
      await type(todos, '상품 사진, 소개 글, 가격 정하기')
      const day = p.getByPlaceholder('예: 12월 24일')
      await tap(day, 'day')
      await type(day, '1월 8일')
      mark('typed')
      await wait(900)
      await tap(p.getByRole('button', { name: '맡기기', exact: true }).last(), 'send')
      await wait(600)
    }),
}
await Promise.all(Object.keys(jobs).filter((k) => !only || k === only).map((k) => jobs[k]()))
await browser.close()
