// 바깥 크롬 창에서 주소·탭이 바뀐 것을 대표가 했는지 직원이 했는지 가리기 (실행: npm test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const g = globalThis as unknown as { __electron: unknown }
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'outside-watch-'))
g.__electron = { app: { getPath: () => userData, getAppPath: () => userData, isPackaged: false } }
process.on('exit', () => fs.rmSync(userData, { recursive: true, force: true }))

const { OutsideWatch } = await import('../src/main/browserLive/outsideWatch.ts')
const { BrowserLive } = await import('../src/main/browserLive/live.ts')
const { findChrome } = await import('../src/main/browserLive/chrome.ts')

function setup() {
  const s = { now: 1000, input: '', changed: 0 }
  const w = new OutsideWatch({ isStaffInput: (id) => s.input === id, changed: () => void s.changed++ }, () => s.now)
  let n = 0
  /** 이 일로 대표가 바꾼 것으로 센 횟수 */
  const count = (f: () => void) => {
    const was = s.changed
    f()
    return s.changed - was
  }
  const ask = (url: string, tab = 'A') => w.page(tab, 'Page.frameRequestedNavigation', { frameId: tab, url, disposition: 'currentTab' })
  const start = (url: string, navigationType = 'differentDocument', tab = 'A') => (w.page(tab, 'Page.frameStartedNavigating', { frameId: tab, url, loaderId: `L${++n}`, navigationType }), `L${n}`)
  const commit = (url: string, loaderId: string, tab = 'A') => w.page(tab, 'Page.frameNavigated', { frame: { id: tab, url, loaderId } })
  const within = (url: string, navigationType = 'fragment') => w.page('A', 'Page.navigatedWithinDocument', { frameId: 'A', url, navigationType })
  w.shown('A')
  return { s, w, count, ask, start, commit, within }
}

test('주소 이동: 주소칸·뒤로·새로고침은 대표, 링크·스크립트와 직원 도구의 이동은 아니다', () => {
  const { s, w, count, ask, start, commit, within } = setup()
  assert.equal(count(() => commit('/a', start('/a'))), 1)
  assert.equal(count(() => commit('/a', start('/a', 'reload'))), 1)
  assert.equal(count(() => commit('/b', start('/b', 'historyDifferentDocument'))), 1)
  // 누른 뒤 한참 있다 페이지가 옮겨도
  assert.equal(count(() => (ask('/late'), (s.now += 60_000), commit('/late', start('/late')))), 0)
  // 직원 도구: 시작이 답보다 먼저 오고, 다 여는 것은 한참 뒤일 수 있다
  assert.equal(count(() => {
    const done = w.staffCall('Page.navigate', 'A')!
    const id = start('/slow')
    s.now += 20_000
    commit('/slow', id)
    done(false)
  }), 0)
  // 한 번의 명령은 이동 한 번만 봐준다
  assert.equal(count(() => commit('/c', start('/c'))), 1)
  // 실패한 명령, 다른 탭에 한 명령은 봐주지 않는다
  assert.equal(count(() => (w.staffCall('Page.navigate', 'A')!(true), commit('/d', start('/d')))), 1)
  assert.equal(count(() => (w.staffCall('Page.navigate', 'B')!(false), commit('/d', start('/d')))), 1)
  // 페이지가 옮기려던 사이 대표가 다른 주소로 가면 대표가 바꾼 것이다
  assert.equal(count(() => (ask('/x'), commit('/y', start('/y')))), 1)
  // 시작만 하고 화면이 안 바뀌었으면(내려받기) 아직 아니다. 안쪽 틀의 이동도 아니다
  assert.equal(count(() => void start('/file.zip')), 0)
  assert.equal(count(() => w.page('A', 'Page.frameNavigated', { frame: { id: 'F', parentId: 'A', url: '/ad', loaderId: 'z' } })), 0)
  // 같은 문서 안: 페이지가 바꾼 것과 링크는 아니고, 주소칸·뒤로는 맞다
  assert.equal(count(() => within('/p', 'historyApi')), 0)
  assert.equal(count(() => within('/d#x')), 0)
  assert.equal(count(() => (start('/d#y', 'sameDocument'), within('/d#y'))), 1)
  assert.equal(count(() => (start('/d', 'historySameDocument'), within('/d'))), 1)
  // 페이지의 '뒤로' 단추를 직원이 방금 눌렀다
  s.input = 'A'
  assert.equal(count(() => commit('/b', start('/b', 'historyDifferentDocument'))), 0)
  assert.equal(count(() => commit('/e', start('/e'))), 1, '직원이 방금 눌렀어도 주소칸 이동은 가려낸다')
})

test('탭: 대표의 새 탭·바꾸기·닫기는 잡고, 직원과 페이지가 연 탭·닫은 탭은 아니다', () => {
  const { s, w, count, start, commit } = setup()
  assert.equal(count(() => w.shown('A')), 0, '창을 줄였다 편 것')
  // 직원이 누른 링크가 연 탭과 그 첫 이동
  assert.equal(count(() => (w.created('B', 'A'), commit('/pop', start('/pop', 'differentDocument', 'B'), 'B'), w.shown('B'))), 0)
  assert.equal(count(() => w.shown('A')), 1, '대표가 탭을 바꿨다')
  assert.equal(count(() => (w.staffCall('Page.bringToFront', 'B')!(false), w.shown('B'))), 0)
  assert.equal(count(() => (w.staffCall('Target.activateTarget', undefined, { targetId: 'A' })!(false), w.shown('B'), w.shown('A'))), 0)
  assert.equal(count(() => {
    const done = w.staffCall('Target.createTarget', undefined, { url: 'about:blank' })!
    w.created('C')
    done(false)
    w.shown('C')
  }), 0)
  // 직원이 닫으면 옆 탭이 보인다. 어느 소식이 먼저 와도 된다
  assert.equal(count(() => (w.staffCall('Target.closeTarget', undefined, { targetId: 'C' })!(false), w.closed('C'), w.shown('B'))), 0)
  assert.equal(count(() => (w.staffCall('Page.close', 'B')!(false), w.shown('A'), w.closed('B'))), 0)
  assert.ok(count(() => (w.created('D'), w.shown('D'))) >= 1)
  assert.ok(count(() => (w.closed('D'), w.shown('A'))) >= 1)
  // 직원이 누른 닫기 단추로 닫힌 탭
  w.created('E', 'A')
  w.shown('E')
  s.input = 'E'
  assert.equal(count(() => (w.closed('E'), w.shown('A'))), 0)
  // 봐주는 시간이 지나면 남지 않는다
  w.staffCall('Target.createTarget', undefined, {})!(false)
  s.now += 60_000
  assert.equal(count(() => w.created('F')), 1)
})

const REAL = findChrome()
const PAGE = (frame: string) => `<!doctype html><style>*{margin:0}a,button,iframe{display:block;width:200px;height:30px;border:0}</style>
<a id="link" href="/linked">a</a><a id="hash" href="#h">a</a><a id="blank" href="/popup" target="_blank" rel="noopener">a</a>
<button id="late" onclick="setTimeout(() => (location.href = '/late'), 1200)">b</button><button id="back" onclick="history.back()">b</button><button id="close" onclick="window.close()">b</button><iframe id="frame" src="${frame}"></iframe>`

test('바깥 창(진짜 크롬): 대표가 주소·탭을 바꾸면 새 화면을 볼 때까지 직원의 조작이 거절되고, 직원이 일으킨 변화에는 거절이 없다', { skip: (!REAL && '크롬 없음') || process.platform === 'win32', timeout: 90_000 }, async (ctx) => {
  const server = http.createServer((q, r) => void r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(q.url === '/frame' ? '<style>*{margin:0}a{display:block;height:30px}</style><a target="_top" href="/top">a</a>' : PAGE(`http://localhost:${(server.address() as { port: number }).port}/frame`))).listen(0)
  await new Promise((r) => server.once('listening', r))
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  const exe = path.join(userData, 'hidden-chrome.sh')
  fs.writeFileSync(exe, `#!/bin/sh\nexec "${REAL}" --headless=new "$@"\n`, { mode: 0o755 })
  const profile = path.join(userData, 'p')
  const live = new BrowserLive({ changed() {}, frame() {}, select() {}, mask: () => null, claimProfile: () => profile, given: () => true, pickFiles: async () => [], lockedMessage: () => '대표 조작 중', changedMessage: () => '새 화면을 먼저 보세요', roomOf: () => null, roomClosed() {}, askOf: () => null }, () => exe, 200)
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const until = async (ok: () => unknown, why = '기다려도 되지 않음') => {
    for (let i = 0; i < 400; i++) {
      if (await ok()) return
      await wait(20)
    }
    assert.fail(why)
  }
  type Answer = { result?: Record<string, any>; error?: { message: string } } // eslint-disable-line @typescript-eslint/no-explicit-any
  type Inner = { isStarting: boolean; mux: { call(method: string, params?: object, sessionId?: string): Promise<Record<string, any>> }; watched: Map<string, { tabId: string; isReady: boolean }>; tabs: { id: string; url: string }[]; activeId: string } // eslint-disable-line @typescript-eslint/no-explicit-any
  const b = () => (live as unknown as { browsers: Map<string, Inner> }).browsers.get('a')!
  const sessionOf = (tabId: string) => [...b().watched].find(([, w]) => w.tabId === tabId)![0]
  /** 직원 도구를 거치지 않은 것 — 주소칸·탭 줄에서 한 것과 크롬 안에서 같은 길을 탄다 */
  const owner = (method: string, params: object = {}, tabId?: string) => b().mux.call(method, params, tabId && sessionOf(tabId))
  const urlOf = (tabId: string) => b().tabs.find((t) => t.id === tabId)?.url ?? ''
  try {
    await live.start('a')
    await live.move('a', 'window')
    await until(() => !b().isStarting && b().tabs.length === 1)
    const first = b().activeId
    const tool = new WebSocket(live.endpoint('a', profile)!)
    await new Promise((r) => (tool.onopen = r))
    let n = 0
    const answers = new Map<number, Answer>()
    tool.onmessage = (e) => {
      const m = JSON.parse(String(e.data))
      if (m.id) answers.set(m.id, m)
    }
    const ask = async (method: string, params: object = {}, sessionId?: string) => {
      const id = ++n
      tool.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
      await until(() => answers.has(id), method)
      return answers.get(id)!
    }
    const attach = async (targetId: string) => (await ask('Target.attachToTarget', { targetId, flatten: true })).result!.sessionId as string
    const js = async (session: string, expression: string) => (await ask('Runtime.evaluate', { expression, returnByValue: true }, session)).result?.result?.value
    const ready = (session: string, pathname: string) => until(async () => (await js(session, `location.pathname + location.hash + document.readyState`)) === `${pathname}complete`, pathname)
    const click = async (session: string, id: string) => {
      const [x, y] = (await js(session, `(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return [r.x + 20, r.y + 15] })()`)) as [number, number]
      for (const type of ['mousePressed', 'mouseReleased']) assert.equal((await ask('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, session)).error, undefined)
    }
    await until(() => live.states()[0].owner === 'staff')
    live.glance('a')!.saw()
    const main = await attach(first)
    const free = async (why: string) => {
      await wait(250)
      assert.equal(live.needsTurn('a'), false, why)
    }
    /** 대표가 바꿨다: 조작은 거절, 보기는 된다, 보고 나면 다시 된다. 직원을 세워 두지는 않는다 */
    const stale = async (why: string, session = main) => {
      await until(() => live.needsTurn('a'), why)
      await wait(250)
      assert.equal(live.states()[0].owner, 'staff', why)
      assert.equal(await live.waitTurn('a', new AbortController().signal), 'waited', why)
      assert.equal((await ask('Input.insertText', { text: 'x' }, session)).error?.message, '새 화면을 먼저 보세요', why)
      const glance = live.glance('a')!
      assert.equal((await ask('Page.captureScreenshot', {}, session)).error, undefined, why)
      glance.saw()
      assert.equal(live.needsTurn('a'), false, why)
      assert.equal((await ask('Input.insertText', { text: 'x' }, session)).error, undefined, why)
      await wait(550)
    }

    // 직원이 한 것
    await ask('Page.navigate', { url: `${base}/` }, main)
    await ready(main, '/')
    await free('직원의 주소 이동')
    for (const [id, to] of [['hash', '/#h'], ['link', '/linked'], ['late', '/late'], ['back', '/linked']] as const) {
      await click(main, id)
      await ready(main, to)
      await free(`직원이 누른 ${id}`)
    }
    await ask('Page.reload', {}, main)
    await wait(300)
    await ready(main, '/linked')
    await free('직원의 새로고침')
    // 다른 사이트의 틀 안 링크가 페이지 전체를 옮긴다
    await until(() => [...b().watched.values()].filter((w) => w.tabId === first && w.isReady).length > 1)
    await wait(300)
    await click(main, 'frame')
    await ready(main, '/top')
    await free('직원이 누른 틀 안 링크')
    await click(main, 'blank')
    await until(() => b().tabs.length === 2)
    const popup = b().tabs[1].id
    await until(() => urlOf(popup).endsWith('/popup'))
    await free('직원이 누른 링크가 연 탭')
    await ask('Page.bringToFront', {}, main)
    await free('직원의 탭 바꾸기')
    const mine = (await ask('Target.createTarget', { url: `${base}/mine` })).result!.targetId as string
    await until(() => urlOf(mine).endsWith('/mine'))
    await free('직원의 새 탭')
    await ask('Target.closeTarget', { targetId: mine })
    await until(() => b().tabs.length === 2)
    await free('직원의 탭 닫기')
    ctx.diagnostic('직원이 일으킨 변화: 거절 없음')

    // 대표가 한 것
    await owner('Target.activateTarget', { targetId: first })
    await owner('Target.activateTarget', { targetId: popup })
    await until(() => b().activeId === popup, '대표가 고른 탭을 따라간다')
    await stale('탭 바꾸기')
    await owner('Page.navigate', { url: `${base}/typed` }, first)
    await stale('주소칸')
    await owner('Page.navigate', { url: `${base}/typed#part` }, first)
    await stale('같은 페이지 안 주소')
    await owner('Page.reload', {}, first)
    await stale('새로고침')
    const h = await owner('Page.getNavigationHistory', {}, first)
    await owner('Page.navigateToHistoryEntry', { entryId: h.entries[h.currentIndex - 2].id }, first)
    await stale('뒤로')
    const { targetId: extra } = await owner('Target.createTarget', { url: 'chrome://newtab/' })
    await wait(1000)
    await stale('새 탭')
    await owner('Target.closeTarget', { targetId: extra })
    await stale('탭 닫기')
    ctx.diagnostic('대표의 주소·탭 변경: 볼 때까지 거절')
    tool.close()
  } finally {
    await live.remove('a')
    live.dispose()
    server.closeAllConnections()
    server.close()
  }
})
