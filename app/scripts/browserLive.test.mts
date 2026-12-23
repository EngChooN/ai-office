// 앱 안 브라우저: 크롬 통로 나누기(mux) · 직접 조작 중 직원 도구 잠금 · 비밀 열쇠 문 · 연결 파일 · 주소·키 바꾸기
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { test } from 'node:test'
const g = globalThis as unknown as { __electron: unknown }
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-live-'))
process.on('exit', () => fs.rmSync(userData, { recursive: true, force: true }))
g.__electron = { app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} } }
register('./officeLoaderHooks.mjs', import.meta.url)
const { CdpMux, isAllowedWhileUser } = await import('../src/main/browserLive/mux.ts')
const { createWsGate } = await import('../src/main/browserLive/wsGate.ts')
const { chromeArgs, findChrome } = await import('../src/main/browserLive/chrome.ts')
const { keepCookieCopy } = await import('../src/main/browserLive/cookieCopy.ts')
const { pageFit } = await import('../src/main/browserLive/pageFit.ts')
const { BrowserLive } = await import('../src/main/browserLive/live.ts')
const { browserMcpConfig, findNpx } = await import('../src/main/browser.ts')
const { codexMcpConfig } = await import('../src/main/ai/codexMcp.ts')
const { nextZoom, toWebUrl } = await import('../src/shared/browserView.ts')
const { keyInput, zoomKey } = await import('../src/renderer/features/browserPane/keys.ts')
type Msg = import('../src/main/browserLive/mux.ts').CdpMsg

/** 가짜 크롬: 브라우저 세션 붙이기에만 답하고 나머지는 적어 둔다 */
async function setup() {
  const sent: Msg[] = []
  let roots = 0
  const mux = new CdpMux(
    (msg) => {
      sent.push(msg)
      if (msg.method === 'Target.attachToBrowserTarget') queueMicrotask(() => mux.receive({ id: msg.id, result: { sessionId: `root${++roots}` } }))
    },
    () => '대표 조작 중',
  )
  const staffGot: Msg[] = []
  const viewGot: Msg[] = []
  const staff = await mux.attach('staff', (m) => staffGot.push(m))
  const view = await mux.attach('view', (m) => viewGot.push(m))
  const attach = (root: string, sessionId: string, targetId = 'T1', type = 'page') => mux.receive({ method: 'Target.attachedToTarget', sessionId: root, params: { sessionId, targetInfo: { type, targetId } } })
  return { mux, sent, staffGot, viewGot, staff, view, attach }
}

test('나누기: 같은 번호를 써도 답은 부른 쪽에만, 세션 번호는 손님에게 보이지 않는다', async () => {
  const { mux, sent, staffGot, viewGot, staff, view } = await setup()
  staff.send({ id: 7, method: 'Browser.getVersion' })
  view.send({ id: 7, method: 'Target.getTargets' })
  const [a, b] = sent.slice(-2)
  assert.notEqual(a.id, b.id)
  assert.deepEqual([a.sessionId, b.sessionId], ['root1', 'root2'])
  mux.receive({ id: b.id, sessionId: 'root2', result: { v: 'view' } })
  mux.receive({ id: a.id, sessionId: 'root1', result: { v: 'staff' } })
  assert.deepEqual(staffGot, [{ id: 7, result: { v: 'staff' } }])
  assert.deepEqual(viewGot, [{ id: 7, result: { v: 'view' } }])
  mux.receive({ method: 'Target.targetCreated', sessionId: 'root2', params: {} })
  assert.equal(viewGot.at(-1)?.sessionId, undefined)
  assert.equal(staffGot.length, 1)
})

test('나누기: 남의 탭 세션으로는 부르지 못하고, 직원 도구는 크롬을 끄지 못한다', async () => {
  const { sent, staffGot, staff, attach } = await setup()
  attach('root2', 'viewPage')
  const n = sent.length
  staff.send({ id: 1, method: 'Page.navigate', sessionId: 'viewPage' })
  staff.send({ id: 2, method: 'Browser.close' })
  assert.equal(sent.length, n)
  assert.ok(staffGot[0].error)
  assert.deepEqual(staffGot[1], { id: 2, result: {} })
})

test('직접 조작 중: 직원 도구의 누르기·읽기·캡처를 막고, 기다리던 답은 바로 실패로 돌려주고 늦은 답은 버린다', async () => {
  const { mux, sent, staffGot, viewGot, staff, view, attach } = await setup()
  attach('root1', 's')
  attach('root2', 'v')
  staffGot.length = 0
  staff.send({ id: 1, method: 'Runtime.callFunctionOn', sessionId: 's' })
  const pending = sent.at(-1)!
  mux.setLocked(true)
  assert.equal(staffGot[0].error?.message, '대표 조작 중')
  mux.receive({ id: pending.id, sessionId: 's', result: { secret: 1 } })
  assert.equal(staffGot.length, 1)
  const n = sent.length
  const blocked = ['Input.dispatchMouseEvent', 'Input.insertText', 'Page.captureScreenshot', 'Page.navigate', 'Runtime.evaluate', 'DOM.getDocument', 'Accessibility.getFullAXTree', 'Storage.getCookies', 'Network.getResponseBody', 'Page.startScreencast', 'Target.createTarget', '모르는.명령']
  for (const [i, method] of blocked.entries()) staff.send({ id: 10 + i, method, sessionId: 's' })
  assert.equal(sent.length, n)
  assert.equal(staffGot.filter((m) => m.error).length, 1 + blocked.length)
  // 새 탭 뒷정리와 앱 화면 쪽은 된다
  assert.ok(isAllowedWhileUser('Runtime.runIfWaitingForDebugger'))
  view.send({ id: 1, method: 'Input.insertText', sessionId: 'v' })
  assert.equal(sent.length, n + 1)
  assert.equal(viewGot.some((m) => m.error), false)
  mux.setLocked(false)
  staff.send({ id: 99, method: 'Page.captureScreenshot', sessionId: 's' })
  assert.equal(sent.at(-1)?.method, 'Page.captureScreenshot')
})

test('직접 조작 중: 넣은 값(비밀번호)이 직원 도구의 네트워크 기록에 가지 않고, 열린 알림 창은 돌려준 뒤에 알린다', async () => {
  const { mux, staffGot, attach } = await setup()
  attach('root1', 's')
  mux.setLocked(true)
  staffGot.length = 0
  mux.receive({ method: 'Network.requestWillBeSent', sessionId: 's', params: { requestId: '1', request: { url: 'u', method: 'POST', hasPostData: true, postData: 'pw=secret9', postDataEntries: [{ bytes: 'c2VjcmV0OQ' }] } } })
  assert.doesNotMatch(JSON.stringify(staffGot), /secret9|c2VjcmV0OQ/)
  assert.equal(staffGot[0].params?.request.url, 'u')
  mux.receive({ method: 'Page.javascriptDialogOpening', sessionId: 's', params: { message: '닫힘' } })
  mux.receive({ method: 'Page.javascriptDialogClosed', sessionId: 's', params: {} })
  mux.receive({ method: 'Page.fileChooserOpened', sessionId: 's', params: {} })
  mux.receive({ method: 'Page.javascriptDialogOpening', sessionId: 's', params: { message: '열림' } })
  assert.equal(staffGot.length, 1)
  mux.setLocked(false)
  assert.deepEqual(staffGot.slice(1).map((m) => m.params?.message), ['열림'])
})

test('돌려준 뒤: 거절된 페이지만 실행 자리를 새로 알려 직원 도구가 다시 읽게 한다', async () => {
  const { mux, staffGot, staff, attach } = await setup()
  for (const s of ['s', 'other']) {
    attach('root1', s, s)
    for (const id of [1, 2]) mux.receive({ method: 'Runtime.executionContextCreated', sessionId: s, params: { context: { id } } })
  }
  mux.receive({ method: 'Runtime.executionContextDestroyed', sessionId: 's', params: { executionContextId: 1 } })
  mux.setLocked(true)
  staff.send({ id: 1, method: 'Runtime.evaluate', sessionId: 's' })
  staffGot.length = 0
  mux.setLocked(false)
  assert.deepEqual(staffGot.map((m) => [m.sessionId, m.method, m.params?.context?.id]), [['s', 'Runtime.executionContextsCleared', undefined], ['s', 'Runtime.executionContextCreated', 2]])
  staffGot.length = 0
  mux.setLocked(true)
  mux.setLocked(false)
  assert.equal(staffGot.length, 0)
})

test('직원이 움직인 탭을 알려 준다 (읽기만 한 탭은 아니다)', async () => {
  const { mux, staff, attach } = await setup()
  const tabs: string[] = []
  mux.onStaffTab = (id) => tabs.push(id)
  attach('root1', 's1', 'T1')
  attach('root1', 's2', 'T2')
  attach('s2', 'frame', 'F', 'iframe')
  staff.send({ id: 1, method: 'Runtime.callFunctionOn', sessionId: 's1' })
  staff.send({ id: 2, method: 'Page.navigate', sessionId: 's1' })
  staff.send({ id: 3, method: 'Input.dispatchMouseEvent', sessionId: 'frame' })
  assert.deepEqual(tabs, ['T1', 'T2'])
})

test('문: 이 PC에서만, 맞는 열쇠만, 웹 페이지는 거절 — 긴 글도 주고받는다', async () => {
  const gate = createWsGate(async (token) => (token === 'good' ? (peer) => ({ onText: (s) => peer.send(`받음:${s.length}:${s.slice(0, 3)}`), onClose() {} }) : null))
  while (!gate.url('good')) await new Promise((r) => setTimeout(r, 5))
  const url = gate.url('good')!
  assert.match(url, /^ws:\/\/127\.0\.0\.1:\d+\/good$/)
  const port = Number(new URL(url).port)
  const status = (p: string, headers: Record<string, string>) =>
    new Promise<number>((resolve) => {
      const req = http.get({ host: '127.0.0.1', port, path: p, headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==', ...headers } }, (res) => (res.resume(), resolve(res.statusCode!)))
      req.on('upgrade', (res, socket) => (socket.destroy(), resolve(res.statusCode!)))
    })
  assert.equal(await status('/good', {}), 101)
  assert.equal(await status('/bad', {}), 403)
  assert.equal(await status('/', {}), 403)
  assert.equal(await status('/good', { origin: 'https://evil.example' }), 403)
  assert.equal(await status('/good', { host: 'evil.example' }), 403)
  const ws = new WebSocket(url)
  const got: string[] = []
  await new Promise<void>((resolve, reject) => {
    const long = '가'.repeat(70_000)
    ws.onerror = reject
    ws.onopen = () => (ws.send('짧은 글'), ws.send(long))
    ws.onmessage = (e) => (got.push(String(e.data)), got.length === 2 && resolve())
  })
  ws.close()
  gate.close()
  assert.deepEqual(got, ['받음:4:짧은 ', '받음:70000:가가가'])
})

test('크롬: 포트를 열지 않고, 예전과 같은 로그인 저장 방식을 쓴다', () => {
  for (const isHeadless of [true, false]) {
    const args = chromeArgs('/p', isHeadless)
    assert.ok(args.includes('--remote-debugging-pipe'))
    assert.equal(args.some((a) => a.startsWith('--remote-debugging-port')), false)
    assert.ok(args.includes('--use-mock-keychain') && args.includes('--password-store=basic') && args.includes('--user-data-dir=/p'))
    assert.equal(args.includes('--headless=new'), isHeadless)
  }
  assert.equal(findChrome('win32', { PROGRAMFILES: 'C:\\P' }, (p) => p === 'C:\\P\\Google\\Chrome\\Application\\chrome.exe'), 'C:\\P\\Google\\Chrome\\Application\\chrome.exe')
  assert.equal(findChrome('darwin', {}, () => false), null)
})

test('로그인 정보 파일은 처음 한 번만 복사해 둔다', () => {
  const profile = path.join(userData, 'p')
  const file = path.join(profile, 'Default', 'Cookies')
  keepCookieCopy(profile) // 아직 없으면 조용히 지나간다
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, '원래')
  keepCookieCopy(profile)
  fs.writeFileSync(file, '비워짐')
  keepCookieCopy(profile)
  assert.equal(fs.readFileSync(`${file}.before-inside`, 'utf8'), '원래')
})

test('직원 도구 설정: 열쇠는 나만 읽는 파일에만 있고 실행 인자·환경에는 없다 (Claude·GPT 같음)', { skip: !findNpx() && 'npx 없음' }, () => {
  const secret = 'ws://127.0.0.1:1/SECRETKEY'
  const config = browserMcpConfig('s1', false, () => secret)!
  assert.doesNotMatch(JSON.stringify(config), /SECRETKEY|user-data-dir/)
  assert.ok('args' in config && config.args)
  const file = config.args[config.args.indexOf('--config') + 1]
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).browser.cdpEndpoint, secret)
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  const codex = codexMcpConfig({ 'office-browser': config })
  assert.doesNotMatch(JSON.stringify(codex), /SECRETKEY/)
  assert.ok(codex.args.includes('mcp_servers.office-browser.default_tools_approval_mode="prompt"'))
  // 앱이 크롬을 못 띄우는 PC는 예전 그대로
  const old = browserMcpConfig('s1')!
  assert.ok('args' in old && old.args?.includes('--user-data-dir'))
})

test('차례 기다리기: 조작 중이 아니면 바로, 크롬이 없는 PC면 주소를 주지 않는다', async () => {
  const live = new BrowserLive({ changed() {}, frame() {}, select() {}, claimProfile: () => '/p', given() {}, pickFiles: async () => [], lockedMessage: () => '', roomOf: () => null, roomClosed() {}, askOf: () => null }, () => null)
  assert.equal(await live.waitTurn('a', new AbortController().signal), 'free')
  assert.equal(live.endpoint('a', '/p'), null)
  assert.equal(await live.start('a'), 'noChrome')
  assert.equal(live.isUserControlling(), false)
  live.dispose()
})

test('주소칸: 웹 주소만 연다', () => {
  const cases: [string, string | null][] = [
    ['picnic.example', 'https://picnic.example/'],
    [' https://a.com/x?y=1 ', 'https://a.com/x?y=1'],
    ['localhost:3000/a', 'http://localhost:3000/a'],
    ['127.0.0.1:8791', 'http://127.0.0.1:8791/'],
    ['a.com:8080', 'https://a.com:8080/'],
    ['솔빛 수목원', 'https://www.google.com/search?q=%EC%86%94%EB%B9%9B%20%EC%88%98%EB%AA%A9%EC%9B%90'],
    ['file:///etc/passwd', null],
    ['javascript:alert(1)', null],
    ['chrome://settings', null],
    ['', null],
  ]
  for (const [typed, want] of cases) assert.equal(toWebUrl(typed), want, typed)
})

test('키: 글자는 글로, 단축키는 글 없이, 맥은 편집 명령을 함께', () => {
  const key = (o: object) => ({ key: '', code: '', keyCode: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...o })
  const down = (o: object, isMac = true) => keyInput(key(o), 'down', isMac) as Extract<ReturnType<typeof keyInput>, { kind: 'key' }>
  assert.equal(down({ key: 'a' }).text, 'a')
  assert.equal(down({ key: 'Enter' }).text, '\r')
  assert.deepEqual([down({ key: 'a', metaKey: true }).text, down({ key: 'a', metaKey: true }).commands], ['', ['selectAll']])
  assert.deepEqual(down({ key: 'ArrowLeft', shiftKey: true }).commands, ['moveLeftAndModifySelection'])
  assert.deepEqual(down({ key: 'Z', metaKey: true, shiftKey: true }).commands, ['redo'])
  assert.deepEqual(down({ key: 'Backspace' }, false).commands, [])
})

test('화면 크기·배율: 기본은 예전 크기 그대로, 배율을 키우면 좁게 배치하고 그림 크기는 그대로', () => {
  const pane = { width: 600, height: 500, scale: 2 }
  const auto = { device: null, zoom: 1 }
  // 앞서 빨라진 화면 갱신이 느려지지 않게: 아무것도 안 고르면 전과 같은 값
  assert.deepEqual(pageFit(pane, auto, false, false), { metrics: { width: 960, height: 800, deviceScaleFactor: 0, mobile: false }, castWidth: 1920, castHeight: 1600 })
  const big = pageFit(pane, { device: null, zoom: 1.5 }, false, false)
  assert.deepEqual([big.metrics.width, big.metrics.height, big.metrics.deviceScaleFactor, big.castWidth, big.castHeight], [640, 533, 3, 1920, 1600])
  const mobile = pageFit(pane, { device: 'mobile', zoom: 1 }, false, false)
  assert.deepEqual([mobile.metrics.width, mobile.metrics.height, mobile.castHeight], [390, 844, 1000])
  const tablet = pageFit(pane, { device: 'tablet', zoom: 1 }, false, false)
  assert.deepEqual([tablet.metrics.width, tablet.metrics.height], [820, 1180])
  // 휴대폰: 보기만 하면 넓게, 직접 조작하면 휴대폰 너비, 데스크톱을 고르면 조작해도 넓게
  const phone = { width: 380, height: 600, scale: 3 }
  assert.equal(pageFit(phone, auto, true, false).metrics.width, 960)
  assert.deepEqual([pageFit(phone, auto, true, true).metrics.width, pageFit(phone, auto, true, true).castWidth], [380, 760])
  assert.equal(pageFit(phone, { device: 'desktop', zoom: 1 }, true, true).metrics.width, 960)
})

test('배율 키: 맥 ⌘·윈도우 Ctrl과 + − 0, 끝에서는 멈춘다', () => {
  const key = (k: string, o: object = {}) => ({ key: k, altKey: false, ctrlKey: false, metaKey: false, ...o })
  assert.deepEqual(['+', '=', '-', '0', 'a'].map((k) => zoomKey(key(k, { metaKey: true }), true)), ['in', 'in', 'out', 'reset', null])
  assert.equal(zoomKey(key('='), true), null)
  assert.equal(zoomKey(key('=', { ctrlKey: true }), true), null)
  assert.equal(zoomKey(key('=', { ctrlKey: true }), false), 'in')
  assert.deepEqual([nextZoom(1, 'in'), nextZoom(1, 'out'), nextZoom(1.75, 'reset'), nextZoom(3, 'in'), nextZoom(0.25, 'out')], [1.1, 0.9, 1, 3, 0.25])
})

/** 가짜 크롬 프로그램: 탭 하나가 있는 것처럼 답하고 받은 명령을 파일에 적는다 */
function fakeChrome() {
  const exe = path.join(userData, 'fake-chrome.mjs')
  const log = path.join(userData, 'fake-chrome.log')
  fs.writeFileSync(log, '')
  fs.writeFileSync(
    exe,
    `#!${process.execPath}
import fs from 'node:fs'
const out = fs.createWriteStream('', { fd: 4 })
const send = (m) => out.write(JSON.stringify(m) + '\\0')
let n = 0, rest = ''
fs.createReadStream('', { fd: 3 }).on('data', (d) => {
  const parts = (rest + d).split('\\0')
  rest = parts.pop()
  for (const p of parts) {
    const m = JSON.parse(p)
    fs.appendFileSync(${JSON.stringify(log)}, p + '\\n')
    if (m.method === 'Browser.close') process.exit(0)
    if (/^Target.attach/.test(m.method)) n++
    if (m.method === 'Target.attachToTarget') send({ method: 'Target.attachedToTarget', sessionId: m.sessionId, params: { sessionId: 's' + n, targetInfo: { type: 'page', targetId: 'T1' } } })
    if (m.method === 'Target.setDiscoverTargets') send({ method: 'Target.targetCreated', sessionId: m.sessionId, params: { targetInfo: { targetId: 'T1', type: 'page', title: '', url: 'about:blank' } } })
    // 진짜 크롬처럼 소식을 먼저, 답을 나중에
    send({ id: m.id, sessionId: m.sessionId, result: { sessionId: 's' + n, cookies: [] } })
  }
})
`,
    { mode: 0o755 },
  )
  return { exe, sent: () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Msg) }
}

test('직접 열기: 꺼져 있으면 켜서 대표가 먼저 쓰고, 켜져 있으면 직원이 하던 일을 끊지 않고, 공용 로그인을 쓰는 중이면 알린다', { skip: process.platform === 'win32' }, async () => {
  const { exe, sent } = fakeChrome()
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 20))
    assert.ok(ok())
  }
  let profile: string | null = null
  const live = new BrowserLive({ changed() {}, frame() {}, select() {}, claimProfile: () => profile, given() {}, pickFiles: async () => [], lockedMessage: () => '', roomOf: () => null, roomClosed() {}, askOf: () => null }, () => exe)
  const sizes = () => sent().filter((m) => m.method === 'Emulation.setDeviceMetricsOverride').map((m) => m.params?.width)
  try {
    assert.equal(await live.start('a'), 'busy')
    profile = path.join(userData, 'shared')
    live.watch('a', { width: 1000, height: 800, scale: 1 })
    // 두 번 눌러도 하나만 켠다
    assert.deepEqual(await Promise.all([live.start('a'), live.start('a')]), ['ok', 'ok'])
    await until(() => sizes().at(-1) === 1000)
    const [state] = live.states()
    assert.deepEqual([state.owner, state.controller, state.status, state.tabs.length], ['user', 'pc', 'live', 1])
    // 같은 로그인 폴더를 대표가 쓰는 중이면 다른 직원 것은 못 연다
    assert.equal(await live.start('b'), 'busy')

    live.look('a', { set: 'zoom', to: 'in' })
    live.look('a', { set: 'device', to: 'mobile' })
    assert.deepEqual([live.states()[0].zoom, live.states()[0].device], [1.1, 'mobile'])
    // 칸을 닫아도 탭·차례·고른 크기는 그대로
    live.watch(null)
    assert.deepEqual([live.states()[0].tabs.length, live.states()[0].owner, live.states()[0].device], [1, 'user', 'mobile'])
    await until(() => sizes().at(-1) === 355)
    assert.deepEqual([...new Set(sizes())], [1000, 909, 355])

    live.give('a')
    // 켜져 있으면 직원 차례 그대로
    assert.equal(await live.start('a'), 'ok')
    assert.equal(live.states()[0].owner, 'staff')
  } finally {
    await live.remove('a')
    live.dispose()
  }
})

test('방 브라우저: 차례인 직원의 도구만 방 크롬에 붙고, 넘기면 앞 도구는 떨어지며, 닫으면 자기 브라우저로 돌아간다', { skip: process.platform === 'win32', timeout: 20_000 }, async () => {
  const { exe, sent } = fakeChrome()
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 10))
    assert.ok(ok())
  }
  const ROOM = 'room:t'
  const inRoom = new Set(['a', 'b'])
  const notes: string[] = []
  const live = new BrowserLive({ changed() {}, frame() {}, select() {}, mask: () => null, claimProfile: (id) => path.join(userData, `turn-${id.replace(':', '_')}`), roomOf: (id) => (inRoom.has(id) ? ROOM : null), roomClosed: (id) => void notes.push(`closed ${id}`), askOf: () => null, given: (id) => void notes.push(`given ${id}`), pickFiles: async () => [], lockedMessage: () => '대표 조작 중' }, () => exe)
  const signal = new AbortController().signal
  const url = (id: string) => live.endpoint(id, path.join(userData, `turn-${id}`))!
  /** 직원 도구가 붙어 본다. 거절되면 null */
  const join = (id: string) =>
    new Promise<{ ws: WebSocket; isOpen: () => boolean } | null>((resolve) => {
      const ws = new WebSocket(url(id))
      ws.onerror = () => resolve(null)
      ws.onopen = () => resolve({ ws, isOpen: () => ws.readyState === WebSocket.OPEN })
    })
  const room = () => live.states().find((s) => s.staffId === ROOM)!
  try {
    await until(() => live.endpoint('a', '/x') !== null)
    // 방 브라우저가 열려 있지 않으면 자기 브라우저
    assert.equal(live.needsTurn('a'), false)
    const own = (await join('a'))!
    assert.ok(own)
    assert.equal(await live.start(ROOM), 'ok')
    assert.deepEqual([room().owner, room().isOpen, live.needsTurn('a'), live.blockedBy('a')], ['user', true, true, 'user'])
    const [a, b] = [live.waitTurn('a', signal), live.waitTurn('b', signal)]
    assert.deepEqual(room().waiting, ['a', 'b'])
    assert.equal(await join('b'), null)
    live.give(ROOM)
    assert.equal(await a, 'turn')
    // 자기 브라우저에 붙어 있던 도구는 떼어 방으로 다시 오게 한다
    await until(() => !own.isOpen())
    assert.deepEqual([room().turn, room().waiting, live.blockedBy('b')], ['a', ['b'], { staffId: 'a' }])
    const first = (await join('a'))!
    assert.ok(first)
    assert.equal(await join('b'), null)
    assert.equal(live.needsTurn('a'), false)
    // 대표가 쥐면 막히고, 다 했다고 하면 이어서 한다
    live.take(ROOM)
    assert.equal(live.needsTurn('a'), true)
    live.give(ROOM)
    assert.equal(await live.waitTurn('a', signal), 'turn')
    assert.ok(first.isOpen())
    // 답변이 끝나면 다음 직원에게. 앞 도구는 바로 떨어지고, 늦게 보낸 명령은 크롬에 가지 않는다
    live.leaveRooms('a')
    first.ws.send(JSON.stringify({ id: 1, method: 'Page.늦은명령' }))
    assert.equal(await b, 'turn')
    assert.ok(await join('b'))
    await until(() => !first.isOpen())
    assert.equal(sent().some((m) => m.method === 'Page.늦은명령'), false)
    live.close(ROOM)
    assert.deepEqual([room().isOpen, live.needsTurn('b'), await live.waitTurn('b', signal), live.needsTurn('b')], [false, true, 'closed', false])
    assert.ok(await join('b'))
    assert.deepEqual(notes, ['given a', `closed ${ROOM}`])
  } finally {
    for (const id of ['a', 'b', ROOM]) await live.remove(id)
    live.dispose()
  }
})

test('버튼 없이 이어 쓰기: 만지면 직원이 저절로 기다리고, 손을 떼면 이어진다. 지나가는 마우스는 끼어들지 않는다', { skip: process.platform === 'win32', timeout: 20_000 }, async () => {
  const { exe, sent } = fakeChrome()
  const HOLD = 150
  const asks = new Map<string, 'secret' | 'ask'>()
  const given: string[] = []
  const live = new BrowserLive({ changed() {}, frame() {}, select() {}, mask: () => null, claimProfile: (id) => path.join(userData, `auto-${id}`), roomOf: () => null, roomClosed() {}, askOf: (id) => asks.get(id) ?? null, given: (id) => void given.push(id), pickFiles: async () => [], lockedMessage: () => '대표 조작 중' }, () => exe, HOLD)
  const signal = new AbortController().signal
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const until = async (ok: () => unknown) => {
    for (let i = 0; i < 200 && !ok(); i++) await wait(10)
    assert.ok(ok())
  }
  const state = () => live.states()[0]
  const mouse = (type: 'move' | 'down' | 'up', viewer?: string) => live.input('a', { kind: 'mouse', type, x: 0.5, y: 0.5, button: 'left', buttons: type === 'down' ? 1 : 0, clicks: 1, modifiers: 0 }, viewer)
  const wheel = () => live.input('a', { kind: 'wheel', x: 0.5, y: 0.5, dx: 0, dy: 10, modifiers: 0 })
  try {
    assert.equal(await live.start('a'), 'ok')
    // 새로 연 뒤 가만히 두면 저절로 풀린다. 직원 도구가 붙은 적이 없으면 다시 보라고 하지 않는다
    await until(() => state().owner === 'staff')
    assert.equal(live.needsTurn('a'), false)
    const ws = new WebSocket(live.endpoint('a', path.join(userData, 'auto-a'))!)
    await new Promise((r) => (ws.onopen = r))
    const moves = () => sent().filter((m) => m.method === 'Input.dispatchMouseEvent').length

    mouse('move')
    await wait(30)
    assert.deepEqual([state().owner, moves()], ['staff', 0])
    // 누르면 바로 내 것. 직원은 기다리고, 만지는 동안은 계속 기다린다
    mouse('down')
    mouse('up')
    assert.deepEqual([state().owner, state().controller, live.needsTurn('a')], ['user', 'pc', true])
    let turn = ''
    const pending = live.waitTurn('a', signal).then((r) => (turn = r))
    assert.deepEqual(state().waiting, ['a'])
    for (let i = 0; i < 4; i++) {
      await wait(HOLD * 0.6)
      mouse('move')
    }
    assert.equal(turn, '')
    assert.equal(await pending, 'waited')
    assert.deepEqual([state().owner, state().waiting, live.needsTurn('a')], ['staff', [], false])

    // 내려 보기만 했으면 하던 일을 그대로 잇는다. 기다리지 않던 직원도 화면이 바뀐 것은 다음 도구 때 듣는다
    wheel()
    assert.equal(await live.waitTurn('a', signal), 'free')
    await live.nav('a', { to: 'reload' })
    await until(() => state().owner === 'staff')
    assert.equal(live.needsTurn('a'), true)
    assert.equal(await live.waitTurn('a', signal), 'waited')
    assert.equal(live.needsTurn('a'), false)

    // 로그인·결제 칸을 채우는 중에는 멈춰 있어도 기다린다. '다 했어요'로 풀린다
    asks.set('a', 'secret')
    live.input('a', { kind: 'text', text: 'pw' })
    await wait(HOLD * 3)
    assert.equal(state().owner, 'user')
    assert.deepEqual(given, [])
    live.give('a')
    assert.deepEqual([state().owner, given], ['staff', ['a']])
    // 손대지 않고 눌러도 기다리던 결재를 거둔다. 결재가 다른 길로 끝나면 저절로 풀린다
    live.give('a')
    assert.equal(given.length, 2)
    live.input('a', { kind: 'text', text: 'pw' })
    asks.clear()
    await until(() => state().owner === 'staff')
    assert.equal(given.length, 2)

    // 다른 기기에서 만지면 그 기기가 이어받는다. 손을 떼도 화면 크기는 마지막에 만진 기기에 맞춘다
    live.watch('a', { width: 380, height: 600, scale: 2 }, 'phone:1')
    mouse('down')
    mouse('down', 'phone:1')
    assert.equal(state().controller, 'phone:1')
    mouse('move')
    assert.equal(state().controller, 'phone:1')
    await until(() => state().owner === 'staff')
    assert.equal(state().controller, 'phone:1')
    // 보고 있는 동안에는 공용 로그인을 넘기려고 끄지 않는다
    assert.equal(live.isInUse('a'), true)
    live.watch(null, undefined, 'phone:1')
    assert.deepEqual([state().controller, live.isInUse('a')], [null, false])

    // 바깥 창은 만지는지 알 수 없어 '다 했어요'까지 기다리고, 앱 안으로 가져오면 다시 저절로
    await live.move('a', 'window')
    await wait(HOLD * 3)
    assert.deepEqual([state().owner, state().isPinned, state().place], ['user', true, 'window'])
    live.give('a')
    assert.deepEqual([state().owner, state().isPinned], ['staff', false])
    // 창에서 로그인 칸을 만나면 묻는 순간 멈추고, 결재가 끝나면 풀린다
    asks.set('a', 'secret')
    live.noteSecretAsk('a')
    await wait(HOLD * 3)
    assert.equal(state().owner, 'user')
    asks.clear()
    await until(() => state().owner === 'staff')
    await live.move('a', 'inside')
    assert.deepEqual([state().place, state().owner], ['inside', 'staff'])
    ws.close()
  } finally {
    await live.remove('a')
    live.dispose()
  }
})

test('나누기: 붙는 동안 온 탭 소식은 지금 보는 탭부터 전한다 (직원 도구는 맨 처음 들은 탭을 쓴다)', async () => {
  const { mux, sent } = await setup()
  const got: Msg[] = []
  const late = await mux.attach('staff', (m) => got.push(m), () => 'T2')
  const tab = (id: string) => mux.receive({ method: 'Target.attachedToTarget', sessionId: 'root3', params: { sessionId: `s${id}`, targetInfo: { type: 'page', targetId: id } } })
  late.send({ id: 5, method: 'Target.setAutoAttach', params: {} })
  for (const id of ['T1', 'T2', 'T3']) tab(id)
  assert.equal(got.length, 0)
  mux.receive({ id: sent.at(-1)!.id, sessionId: 'root3', result: {} })
  assert.deepEqual(got.map((m) => m.params?.sessionId ?? m.id), ['sT2', 'sT1', 'sT3', 5])
  tab('T4')
  assert.equal(got.at(-1)?.params?.sessionId, 'sT4')
})

const PICK_PAGE = `<!doctype html><title>고르기</title><style>body{margin:0;height:3000px}button,input,iframe,x-box,textarea{position:absolute;margin:0;border:0;padding:0}</style>
<button id="save" class="primary big wide" style="left:40px;top:60px;width:120px;height:36px" onclick="document.title='눌림'"> 저장  <b>하기</b></button>
<input id="pw" type="password" aria-label="비밀번호" value="secret9" style="left:40px;top:120px;width:200px;height:30px">
<div id="form" style="position:absolute;left:20px;top:160px;width:300px;height:80px">메모<textarea style="left:60px;top:10px;width:100px;height:30px">secret9</textarea><p contenteditable>secret9</p><script>1</script></div>
<iframe srcdoc="<style>body{margin:0}</style><a class=in style='position:absolute;left:10px;top:10px;width:80px;height:20px'>안쪽</a>" style="left:40px;top:260px;width:200px;height:60px"></iframe>
<x-box style="left:40px;top:340px;width:100px;height:30px"></x-box><script>document.querySelector('x-box').attachShadow({mode:'open'}).innerHTML='<i style="display:block;height:30px">그림자</i>'</script>
<ul style="position:absolute;top:1500px;margin:0;left:0"><li>하나<li>둘</ul><select style="position:absolute;top:1600px;left:0;width:200px;height:40px"><option>가<option>나</select>`

const REAL = findChrome()
test('요소 지정(진짜 크롬): 배율·화면 크기·내려 본 자리에서도 테두리가 맞고, 누르지 않으며, 입력칸에 적힌 글은 담지 않는다', { skip: !REAL && '크롬 없음', timeout: 60_000 }, async () => {
  const server = http.createServer((_q, r) => void r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PICK_PAGE)).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  let size = { width: 0, height: 0 }
  let select: { y: number; options: unknown[] } | null = null
  const live = new BrowserLive({ changed() {}, frame: (f) => void (size = f), select: (s) => void (select = s), claimProfile: () => path.join(userData, 'real'), given() {}, pickFiles: async () => [], lockedMessage: () => '', roomOf: () => null, roomClosed() {}, askOf: () => null }, () => REAL)
  const until = async (ok: () => unknown) => {
    for (let i = 0; i < 400; i++) {
      if (await ok()) return
      await new Promise((r) => setTimeout(r, 25))
    }
    assert.fail('기다려도 되지 않음')
  }
  const at = (x: number, y: number) => live.element('a', { x: x / size.width, y: y / size.height })
  try {
    live.watch('a', { width: 1000, height: 800, scale: 1 })
    assert.equal(await live.start('a'), 'ok')
    await until(() => size.width === 1000) // 탭에 붙은 뒤에 옮긴다
    await live.nav('a', { to: 'url', url: `http://127.0.0.1:${(server.address() as { port: number }).port}/` })
    await until(async () => (await at(50, 70))?.name === 'button#save.primary.big')
    const looks = [
      [1000, () => {}],
      [667, () => ['in', 'in', 'in'].forEach(() => live.look('a', { set: 'zoom', to: 'in' }))],
      [390 / 1.5, () => live.look('a', { set: 'device', to: 'mobile' })],
      [390, () => live.look('a', { set: 'zoom', to: 'reset' })],
      [820, () => live.look('a', { set: 'device', to: 'tablet' })],
    ] as const
    for (const [width, change] of looks) {
      change()
      await until(() => Math.abs(size.width - width) <= 1)
      // 새 크기로 배치가 끝날 때까지
      let el = await at(50, 70)
      await until(async () => ((el = await at(50, 70)), el && Math.abs(el.box.x * size.width - 40) < 0.01))
      assert.deepEqual([Math.round(el!.box.y * size.height), Math.round(el!.box.width * size.width), Math.round(el!.box.height * size.height)], [60, 120, 36], `폭 ${width}`)
      assert.deepEqual([el!.size, el!.selector, el!.text], [{ width: 120, height: 36 }, '#save', '저장 하기'])
    }
    assert.deepEqual([(await at(50, 130))?.text, (await at(25, 230))?.text], ['비밀번호', '메모'])
    const inner = await at(60, 275)
    assert.deepEqual([inner?.text, Math.round(inner!.box.x * size.width), Math.round(inner!.box.y * size.height)], ['안쪽', 50, 270])
    assert.equal((await at(50, 350))?.name, 'i')
    live.input('a', { kind: 'wheel', x: 0.9, y: 0.5, dx: 0, dy: 1400, modifiers: 0 })
    await until(async () => (await at(60, 105))?.name === 'li')
    assert.match((await at(60, 105))!.selector, /li:nth-of-type\(1\)$/)
    // 내려 본 자리의 고르기 칸도 열린다
    live.input('a', { kind: 'mouse', type: 'down', x: 60 / size.width, y: 220 / size.height, button: 'left', buttons: 1, clicks: 1, modifiers: 0 })
    await until(() => select)
    assert.deepEqual([select!.options.length, Math.round(select!.y * size.height)], [2, 200])
    // 가리키고 골라도 페이지는 눌리지 않는다. 안 보는 곳에는 답하지 않는다
    assert.notEqual(live.states()[0].tabs[0].title, '눌림')
    assert.equal(await live.element('a', { x: 0.5, y: 0.5 }, 'phone:1'), null)
    live.give('a')
    assert.ok(await at(60, 105))
  } finally {
    await live.remove('a')
    live.dispose()
    server.close()
  }
})
