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
const { BrowserLive } = await import('../src/main/browserLive/live.ts')
const { browserMcpConfig, findNpx } = await import('../src/main/browser.ts')
const { codexMcpConfig } = await import('../src/main/ai/codexMcp.ts')
const { toWebUrl } = await import('../src/shared/browserView.ts')
const { keyInput } = await import('../src/renderer/features/browserPane/keys.ts')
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
  const live = new BrowserLive({ changed() {}, frame() {}, select() {}, taken() {}, given() {}, pickFiles: async () => [], lockedMessage: () => '' }, () => null)
  assert.equal(await live.waitTurn('a', new AbortController().signal), 'free')
  assert.equal(live.endpoint('a', '/p'), null)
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
