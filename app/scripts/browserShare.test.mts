// 공용 로그인: 크롬 하나를 방·직원마다 창으로 나눠 쓰기 — 탭이 섞이지 않고, 하나를 닫아도 나머지는 산다 (실행: npm test)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
const { ChromeShare, isSharedProfile, SharedChromes } = await import('../src/main/browserLive/share.ts')
const { BrowserLive } = await import('../src/main/browserLive/live.ts')
const { findChrome } = await import('../src/main/browserLive/chrome.ts')
type Msg = import('../src/main/browserLive/mux.ts').CdpMsg
type Hooks = ConstructorParameters<typeof BrowserLive>[0]

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-share-'))
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }))
const tick = () => new Promise((r) => setTimeout(r, 5))

/** 가짜 크롬: 탭과 창만 흉내 낸다 */
async function setup(o: { isHeadless?: boolean; strayMs?: number; answers?: (m: Msg) => object | undefined } = {}) {
  const sent: Msg[] = []
  const windows = new Map<string, number>()
  let n = 0
  const event = (method: string, params: object, sessionId?: string) => share.receive({ method, params, ...(sessionId ? { sessionId } : {}) } as Msg)
  const page = (targetId: string, more = {}) => ({ targetInfo: { targetId, type: 'page', url: `https://x/${targetId}`, title: '', ...more } })
  const share = new ChromeShare(
    (m) => {
      sent.push(m)
      const p = m.params ?? {}
      const answer = (result: object) => queueMicrotask(() => share.receive({ id: m.id, result, ...(m.sessionId ? { sessionId: m.sessionId } : {}) }))
      const special = o.answers?.(m)
      if (special) return special instanceof Promise ? undefined : answer(special)
      if (m.method === 'Target.setDiscoverTargets' && !m.sessionId) {
        windows.set('first', 1)
        event('Target.targetCreated', page('first'))
      } else if (m.method === 'Target.createTarget') {
        const targetId = `new${++n}`
        windows.set(targetId, p.newWindow ? 100 + n : 1)
        event('Target.targetCreated', page(targetId))
        return answer({ targetId })
      } else if (m.method === 'Target.closeTarget') queueMicrotask(() => event('Target.targetDestroyed', { targetId: p.targetId }))
      else if (m.method === 'Target.attachToBrowserTarget') return answer({ sessionId: `root${++n}` })
      else if (m.method === 'Target.getTargets') return answer({ targetInfos: [...windows.keys()].map((id) => page(id).targetInfo).concat([{ targetId: 'sw', type: 'service_worker', url: 'https://b/sw.js', title: '' }]) })
      else if (m.method === 'Browser.getWindowForTarget') return answer({ windowId: windows.get(p.targetId) })
      answer({})
    },
    { isHeadless: o.isHeadless ?? true, downloads: path.join(dir, 'in'), userDownloads: path.join(dir, 'user'), strayMs: o.strayMs },
  )
  const enter = async () => {
    const got: Msg[] = []
    const link = await share.join((m) => got.push(m))
    await tick()
    let id = 0
    const ask = async (method: string, params?: object, sessionId?: string) => {
      const mine = ++id
      link.send({ id: mine, method, ...(params ? { params } : {}), ...(sessionId ? { sessionId } : {}) } as Msg)
      await tick()
      return got.find((m) => m.id === mine)!
    }
    const root = (await ask('Target.attachToBrowserTarget')).result.sessionId as string
    const tabs = async () => ((await ask('Target.getTargets', {}, root)).result.targetInfos as { targetId: string }[]).map((t) => t.targetId)
    return { got, link, ask, root, tabs }
  }
  return { share, sent, windows, event, page, enter }
}

test('나눠 쓰기: 목록·소식·조작 어디에도 남의 탭이 나오지 않는다', async () => {
  const { sent, event, page, enter } = await setup()
  const a = await enter()
  const b = await enter()
  assert.equal(sent.find((m) => m.method === 'Target.createTarget')?.params?.newWindow, true, '두 번째는 새 창')
  assert.deepEqual([await a.tabs(), await b.tabs()], [['first'], ['new2']])
  // 조작
  for (const [method, params] of [
    ['Target.attachToTarget', { targetId: 'new2', flatten: true }],
    ['Target.closeTarget', { targetId: 'new2' }],
    ['Target.activateTarget', { targetId: 'new2' }],
    ['Target.getTargetInfo', { targetId: 'new2' }],
    ['Target.detachFromTarget', { sessionId: b.root }],
    ['Browser.setWindowBounds', { windowId: 101, bounds: {} }],
    ['Browser.close', {}],
    ['Target.createBrowserContext', {}],
    ['Tracing.start', {}],
    ['SystemInfo.getProcessInfo', {}],
  ] as const) {
    const was = sent.length
    assert.ok((await a.ask(method, params, a.root)).error, method)
    assert.equal(sent.length, was, `${method}는 크롬까지 가지 않는다`)
  }
  assert.ok((await a.ask('Target.getTargets', {}, b.root)).error, '남의 세션으로 부르기')
  // 소식
  const was = a.got.length
  event('Target.targetInfoChanged', page('new2'), a.root)
  event('Target.targetDestroyed', { targetId: 'new2' }, a.root)
  event('Target.attachedToTarget', { sessionId: 'spy', waitingForDebugger: true, ...page('new2') }, a.root)
  event('Target.attachedToTarget', { sessionId: 'spy2', targetInfo: { type: 'service_worker', targetId: 'sw' } }, a.root)
  event('Page.loadEventFired', {}, 'spy')
  assert.equal(a.got.length, was)
  // 남의 탭에 저절로 붙은 것은 멈춘 채 두지 않고 뗀다
  assert.ok(sent.some((m) => m.method === 'Runtime.runIfWaitingForDebugger' && m.sessionId === 'spy'))
  assert.ok(sent.some((m) => m.method === 'Target.detachFromTarget' && m.params?.sessionId === 'spy'))
  event('Target.targetInfoChanged', page('first'), a.root)
  assert.equal(a.got.length, was + 1, '내 탭 소식은 온다')
})

test('새 탭의 주인: 연 탭 → 시킨 쪽 → 같은 창. 모르면 아무에게도 보이지 않는다', async () => {
  const { windows, event, page, enter } = await setup()
  const a = await enter()
  const b = await enter()
  const appear = async (id: string, windowId: number, more = {}) => {
    windows.set(id, windowId)
    event('Target.targetCreated', page(id, more))
    event('Target.targetCreated', page(id, more), a.root)
    event('Target.targetCreated', page(id, more), b.root)
    await tick()
    return [a, b].map((r) => r.got.some((m) => m.method === 'Target.targetCreated' && m.params?.targetInfo.targetId === id))
  }
  assert.deepEqual(await appear('popup', 7, { openerId: 'new2' }), [false, true])
  assert.deepEqual(await appear('cmdT', 1), [true, false])
  assert.deepEqual(await appear('stranger', 999), [false, false])
  // 둘이 동시에 새 탭을 열어도
  const made = await Promise.all([a.ask('Target.createTarget', { url: 'u' }, a.root), b.ask('Target.createTarget', { url: 'u' }, b.root)])
  assert.deepEqual([await a.tabs(), await b.tabs()], [['first', 'cmdT', made[0].result.targetId], ['new2', 'popup', made[1].result.targetId]])
})

test('떠나기: 자기 탭만 닫고, 내려받은 파일은 주인에게만 간다', async () => {
  const { share, sent, event, enter } = await setup()
  const a = await enter()
  const b = await enter()
  const c = await enter()
  const [aDir, bDir] = [path.join(dir, 'a'), path.join(dir, 'b')]
  for (const [r, downloadPath] of [[a, aDir], [b, bDir]] as const) await r.ask('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath, eventsEnabled: true }, r.root)
  assert.deepEqual(sent.filter((m) => m.method === 'Browser.setDownloadBehavior').map((m) => m.params?.behavior), ['allowAndName'], '처음부터 앱이 받고, 방이 받을 곳을 정해도 크롬 설정은 그대로다')
  const download = (guid: string, frameId: string) => {
    fs.writeFileSync(path.join(dir, 'in', guid), guid)
    event('Browser.downloadWillBegin', { guid, frameId, url: 'u', suggestedFilename: '../표.csv' })
    event('Browser.downloadProgress', { guid, state: 'completed', filePath: 'x' })
  }
  const files = (r: typeof a) => r.got.filter((m) => m.method?.startsWith('Browser.download')).map((m) => [m.sessionId, m.params?.guid, m.params?.filePath])
  const [cTab] = await c.tabs()
  download('g1', 'first')
  download('g2', cTab)
  download('g3', cTab)
  assert.deepEqual([files(a), files(b), files(c)], [[[a.root, 'g1', undefined], [a.root, 'g1', path.join(aDir, 'g1')]], [], []])
  // 직원 도구가 없는 브라우저의 것은 대표의 내려받기 폴더에 제 이름으로
  assert.deepEqual(fs.readdirSync(path.join(dir, 'user')).sort(), ['표 (1).csv', '표.csv'].sort())
  await a.link.leave()
  assert.deepEqual(sent.filter((m) => m.method === 'Target.closeTarget').map((m) => m.params?.targetId), ['first'])
  assert.equal(share.size, 2)
  assert.deepEqual(await c.tabs(), [cTab])
})

test('직원 도구는 모두의 쿠키·저장 데이터·권한을 지우거나 바꾸지 못한다. 앱이 직접 부르는 것과 평소 권한 요청은 된다', async () => {
  const { sent, event, page, enter } = await setup()
  const a = await enter()
  await enter()
  event('Target.attachedToTarget', { sessionId: 'tab', ...page('first') }, a.root)
  const blocked: [string, object][] = [
    ['Storage.clearCookies', {}],
    ['Storage.clearDataForOrigin', { origin: 'https://x', storageTypes: 'all' }],
    ['Storage.clearDataForStorageKey', {}],
    ['Storage.deleteStorageBucket', {}],
    ['Storage.setCookies', { cookies: [{ name: 'who', value: '', expires: 1 }] }],
    ['Network.clearBrowserCookies', {}],
    ['Network.clearBrowserCache', {}],
    ['Network.deleteCookies', { name: 'who' }],
    ['Network.setCookie', { name: 'who', value: '', expires: 0 }],
    ['Page.setDownloadBehavior', { behavior: 'deny' }],
    ['DOMStorage.clear', {}],
    ['IndexedDB.deleteDatabase', {}],
    ['CacheStorage.deleteCache', {}],
    ['ServiceWorker.unregister', {}],
  ]
  const permissions = ['Browser.grantPermissions', 'Browser.resetPermissions', 'Browser.setPermission']
  for (const session of [a.root, 'tab']) {
    for (const [method, params] of blocked) {
      const was = sent.length
      assert.ok((await a.ask(method, params, session)).error, `${method} ${session}`)
      assert.equal(sent.length, was, `${method}는 크롬까지 가지 않는다`)
    }
    for (const method of permissions) {
      const was = sent.length
      assert.deepEqual((await a.ask(method, { permissions: ['geolocation'] }, session)).result, {}, method)
      assert.equal(sent.length, was, method)
    }
  }
  // 읽기·싣기와 탭 하나짜리 명령, 앱이 직접 부르는 것(세션 없음)
  for (const [method, params, session] of [
    ['Storage.getCookies', {}, a.root],
    ['Storage.setCookies', { cookies: [{ name: 'who', value: 'a', expires: -1 }, { name: 'b', value: 'b', expires: Date.now() / 1000 + 99 }] }, a.root],
    ['Network.enable', {}, 'tab'],
    ['Network.setCookie', { name: 'a', value: 'b' }, 'tab'],
    ['Storage.getCookies', {}, undefined],
    ['Storage.setCookies', { cookies: [{ name: 'who', value: 'a' }] }, undefined],
  ] as const) {
    assert.equal((await a.ask(method, params, session)).error, undefined, method)
    assert.equal(sent.at(-1)?.method, method)
  }
})

test('주인 모르는 창: 앱 안 화면이면 잠시 뒤 닫고, 바깥 창이면 대표가 연 것이니 둔다. 주인 있는 팝업은 닫지 않는다', async () => {
  for (const isHeadless of [true, false]) {
    const { sent, windows, event, page, enter } = await setup({ isHeadless, strayMs: 30 })
    const a = await enter()
    const b = await enter()
    for (const [id, more] of [['stray', {}], ['login', { openerId: 'first' }], ['login2', { openerId: 'login' }]] as const) {
      windows.set(id, 900 + windows.size)
      event('Target.targetCreated', page(id, more))
      await tick()
    }
    await new Promise((r) => setTimeout(r, 60))
    assert.deepEqual(sent.filter((m) => m.method === 'Target.closeTarget').map((m) => m.params?.targetId), isHeadless ? ['stray'] : [])
    assert.deepEqual([await a.tabs(), await b.tabs()], [['first', 'login', 'login2'], ['new2']])
  }
})

test('내려받기: 틀보다 먼저 온 파일도 주인을 찾고, 끝내 모르면 대표의 내려받기 폴더에 넣지 않는다', async () => {
  const { sent, event, page, enter } = await setup({
    answers: (m) => {
      if (m.method === 'Target.attachToTarget' && !m.sessionId) return { sessionId: `look:${m.params?.targetId}` }
      // new2(방 B) 안에 틀 asked가 있다
      if (m.method === 'Page.getFrameTree') return { frameTree: { frame: { id: m.sessionId!.slice(5) }, childFrames: m.sessionId === 'look:new2' ? [{ frame: { id: 'asked' } }] : [] } }
    },
  })
  const a = await enter()
  const b = await enter()
  const c = await enter()
  const [aDir, bDir, user] = [path.join(dir, 'a2'), path.join(dir, 'b2'), path.join(dir, 'user')]
  for (const [r, downloadPath] of [[a, aDir], [b, bDir]] as const) await r.ask('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath, eventsEnabled: true }, r.root)
  const download = (guid: string, frameId: string) => {
    fs.writeFileSync(path.join(dir, 'in', guid), guid)
    event('Browser.downloadWillBegin', { guid, frameId, url: 'u', suggestedFilename: `${guid}.csv` })
    event('Browser.downloadProgress', { guid, state: 'completed', filePath: 'x' })
  }
  const news = (r: typeof a) => r.got.filter((m) => m.method?.startsWith('Browser.download')).map((m) => [m.method, m.params?.guid, m.params?.filePath])
  // 틀이 생긴 소식이 나중에 온다
  event('Target.attachedToTarget', { sessionId: 'tabA', ...page('first') }, a.root)
  download('late', 'frameA')
  assert.deepEqual(news(a), [], '주인을 알 때까지 미룬다')
  event('Page.frameAttached', { frameId: 'frameA', parentFrameId: 'first' }, 'tabA')
  assert.deepEqual(news(a), [['Browser.downloadWillBegin', 'late', undefined], ['Browser.downloadProgress', 'late', path.join(aDir, 'late.csv')]])
  // 소식이 아예 없으면 크롬에 묻는다
  download('asked', 'asked')
  await tick()
  assert.deepEqual(news(b), [['Browser.downloadWillBegin', 'asked', undefined], ['Browser.downloadProgress', 'asked', path.join(bDir, 'asked.csv')]])
  assert.ok(sent.some((m) => m.method === 'Target.detachFromTarget' && m.params?.sessionId === 'look:new2'), '묻느라 붙은 것은 뗀다')
  // 끝내 모른다
  download('nobody', 'ghost')
  await new Promise((r) => setTimeout(r, 2100))
  assert.ok(!fs.existsSync(path.join(user, 'nobody.csv')))
  assert.equal(fs.readFileSync(path.join(dir, 'in', 'unknown', 'nobody.csv'), 'utf8'), 'nobody')
  assert.deepEqual([news(a).length, news(b).length, news(c).length], [2, 2, 0])
  // 받을 곳을 정하지 않은 방은 전과 같다. 정한 쪽이 모두 떠나도 받던 것은 끝까지 옮긴다
  const [cTab] = await c.tabs()
  fs.writeFileSync(path.join(dir, 'in', 'slow'), 'slow')
  event('Browser.downloadWillBegin', { guid: 'slow', frameId: cTab, url: 'u', suggestedFilename: 'slow.csv' })
  await a.link.leave()
  await b.link.leave()
  event('Browser.downloadProgress', { guid: 'slow', state: 'completed' })
  assert.equal(fs.readFileSync(path.join(user, 'slow.csv'), 'utf8'), 'slow')
  assert.equal(sent.filter((m) => m.method === 'Browser.setDownloadBehavior').length, 1)
})

test('내려받기: 받을 곳을 정한 방이 없고 완료 알림에 파일 위치가 없어도, 주인 모르는 파일·받는 중 방이 닫힌 파일은 앱 폴더로, 산 방의 파일은 내려받기 폴더로 제 이름으로 간다', async () => {
  const { sent, event, enter } = await setup()
  const a = await enter()
  const b = await enter()
  await enter()
  const incoming = path.join(dir, 'in')
  assert.deepEqual(sent.filter((m) => m.method === 'Browser.setDownloadBehavior').map((m) => m.params), [{ behavior: 'allowAndName', downloadPath: incoming, eventsEnabled: true }])
  const begin = (guid: string, frameId: string) => event('Browser.downloadWillBegin', { guid, frameId, url: 'u', suggestedFilename: `${guid}.csv` })
  const end = (guid: string) => {
    fs.writeFileSync(path.join(incoming, guid), guid)
    event('Browser.downloadProgress', { guid, state: 'completed' })
  }
  const at = (folder: string, guid: string) => {
    const file = path.join(folder, `${guid}.csv`)
    return fs.existsSync(file) && fs.readFileSync(file, 'utf8') === guid
  }
  const [user, unknown, own] = [path.join(dir, 'user'), path.join(incoming, 'unknown'), path.join(dir, 'a3')]
  const [bTab] = await b.tabs()
  begin('mine', 'first')
  end('mine')
  begin('closed', bTab)
  begin('stray', 'ghost')
  end('stray')
  await b.link.leave()
  end('closed')
  await new Promise((r) => setTimeout(r, 2100))
  // 받을 곳을 정한 방도 같다
  await a.ask('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: own, eventsEnabled: true }, a.root)
  begin('chosen', 'first')
  end('chosen')
  begin('closed2', 'first')
  await a.link.leave()
  end('closed2')
  for (const [guid, folder] of [['mine', user], ['chosen', own], ['closed', unknown], ['closed2', unknown], ['stray', unknown]] as const) {
    assert.deepEqual([user, own, unknown].filter((f) => at(f, guid)), [folder], guid)
    assert.ok(!fs.existsSync(path.join(incoming, guid)), `${guid}: 받은 자리에 남기지 않는다`)
  }
})

test('내려받기: 주인을 묻다 늦으면 붙었던 세션을 뗀다. 늦게 붙은 것도 뗀다', async () => {
  const { share, sent, event, enter } = await setup({
    answers: (m) => (m.method === 'Target.attachToTarget' && !m.sessionId ? (m.params?.targetId === 'first' ? { sessionId: 'look:first' } : new Promise(() => {})) : m.method === 'Page.getFrameTree' ? new Promise(() => {}) : undefined),
  })
  await enter()
  await enter()
  const detached = () => sent.filter((m) => m.method === 'Target.detachFromTarget').map((m) => m.params?.sessionId)
  event('Browser.downloadWillBegin', { guid: 'hung', frameId: 'ghost', url: 'u', suggestedFilename: 'hung.csv' })
  await tick()
  assert.ok(sent.some((m) => m.method === 'Page.getFrameTree' && m.sessionId === 'look:first'))
  assert.deepEqual(detached(), [])
  await new Promise((r) => setTimeout(r, 2050))
  assert.deepEqual(detached(), ['look:first'])
  const slow = sent.find((m) => m.method === 'Target.attachToTarget' && m.params?.targetId !== 'first')!
  share.receive({ id: slow.id, result: { sessionId: 'look:late' } } as Msg)
  await tick()
  assert.deepEqual(detached(), ['look:first', 'look:late'])
  assert.ok(!sent.some((m) => m.method === 'Page.getFrameTree' && m.sessionId === 'look:late'))
})

test('연 탭을 알려 주지 않는 새 창(Shift+누르기): 주소가 같은 근거가 있는 방에만 붙이고, 근거는 창 하나에 한 번만 쓴다', async () => {
  const { windows, event, page, enter } = await setup()
  const a = await enter()
  const b = await enter()
  const [bTab] = await b.tabs()
  event('Target.attachedToTarget', { sessionId: 'tabA', ...page('first') }, a.root)
  for (const sessionId of ['tabB', 'tabB2']) event('Target.attachedToTarget', { sessionId, ...page(bTab) }, b.root)
  const appear = async (id: string, url: string, more = {}) => {
    windows.set(id, 900 + windows.size)
    event('Target.targetCreated', page(id, { url, ...more }))
    await tick()
    return [(await a.tabs()).includes(id), (await b.tabs()).includes(id)]
  }
  const says = (session: string, url: string, disposition = 'newWindow') => event('Page.frameRequestedNavigation', { frameId: 'f', url, disposition }, session)
  const [login, other] = ['https://x/login', 'https://x/other']
  // 누르기만으로는 어떤 창도 붙이지 않는다
  await b.ask('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1, y: 1, modifiers: 8 }, 'tabB')
  assert.deepEqual(await appear('clicked', login), [false, false])
  // 주소가 다른 창·빈 창은 붙이지 않고, 근거는 제 창이 올 때까지 남는다
  says('tabA', login)
  assert.deepEqual(await appear('wrong', other), [false, false])
  assert.deepEqual(await appear('blank', 'chrome://newtab/'), [false, false])
  assert.deepEqual(await appear('right', login), [true, false])
  assert.deepEqual(await appear('again', login), [false, false], '쓴 근거를 또 쓰지 않는다')
  // 연속으로 연 새 창: 누른 만큼만 붙는다. 세션이 둘이라 소식이 두 번씩 와도 같다
  for (let i = 0; i < 2; i++) for (const s of ['tabB', 'tabB2']) says(s, login)
  assert.deepEqual([await appear('b1', login), await appear('b2', login), await appear('b3', login)], [[false, true], [false, true], [false, false]])
  // 두 방이 다른 주소를 함께 열면 저마다, 같은 주소면 가릴 수 없다
  says('tabA', login)
  says('tabB', other)
  assert.deepEqual([await appear('toB', other), await appear('toA', login)], [[false, true], [true, false]])
  // 연 탭으로 주인을 안 창도 근거를 쓴다
  says('tabA', other)
  assert.deepEqual(await appear('popup', other, { openerId: 'first' }), [true, false])
  assert.deepEqual(await appear('later', other), [false, false])
  says('tabA', login, 'currentTab')
  assert.deepEqual(await appear('moved', login), [false, false], '새 창이 아닌 이동은 근거가 아니다')
  says('tabA', login)
  says('tabB', login)
  assert.deepEqual(await appear('both', login), [false, false])
})

test('켜고 끄기: 크롬은 하나만 켜고, 마지막이 떠날 때 끈다. 저절로 꺼지면 모두에게 알린다', async () => {
  const chromes = new SharedChromes()
  let [launched, closed] = [0, 0]
  const exits: string[] = []
  let die = () => {}
  const launch = ({ onMessage, onExit }: { onMessage: (m: Msg) => void; onExit: () => void }) => {
    launched++
    die = onExit
    return { send: (m: Msg) => queueMicrotask(() => onMessage({ id: m.id, result: { targetId: 't' + m.id } })), drop() {}, close: async () => (closed++, onExit()) }
  }
  const join = (name: string, isHeadless = true) => chromes.join(path.join(dir, 'x', '_shared', 'profile'), isHeadless, { launch, onMessage() {}, onExit: () => void exits.push(name) })
  const [a, b] = await Promise.all([join('a'), join('b', false)])
  assert.deepEqual([launched, b.isHeadless], [1, true])
  await a.close()
  assert.deepEqual([closed, exits], [0, ['a']])
  await b.close()
  assert.deepEqual([closed, exits], [1, ['a', 'b']])
  await Promise.all([join('c'), join('d')])
  assert.equal(launched, 2)
  die()
  assert.deepEqual(exits, ['a', 'b', 'c', 'd'])
  assert.ok(isSharedProfile(path.join('/u', 'browser', '_shared', 'profile')) && !isSharedProfile(path.join('/u', 'browser', 'a', 'profile')))
})

const REAL = findChrome()
test('진짜 크롬: 공용 로그인으로 방 둘과 직원이 동시에 켜지고, 로그인은 같이 쓰되 탭·글·화면은 섞이지 않는다', { skip: !REAL && '크롬 없음', timeout: 90_000 }, async () => {
  const asked: string[] = []
  const server = http.createServer((req, res) => {
    asked.push(`${req.url} ${req.headers.cookie ?? '-'}`)
    if (req.url === '/login') res.setHeader('set-cookie', 'who=boss; Max-Age=9999')
    res.setHeader('content-type', 'text/html; charset=utf-8')
    res.end(`<title>${req.url}</title><input autofocus><p>${req.headers.cookie ?? '로그인 전'}</p><script>addEventListener('click', () => open('/popup', '_blank', 'noopener'))</script>`)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const profile = path.join(dir, 'browser', '_shared', 'profile')
  fs.mkdirSync(profile, { recursive: true })
  const frames = new Set<string>()
  const hooks: Hooks = { changed() {}, frame: (f) => void frames.add(f.staffId), select() {}, mask: (j) => j, claimProfile: () => profile, given: () => true, pickFiles: async () => [], lockedMessage: () => '', changedMessage: () => '', roomOf: () => null, roomClosed() {}, askOf: () => null }
  const live = new BrowserLive(hooks, () => REAL, 100)
  const [A, B] = ['room:a', 'room:b']
  const urls = (id: string) => live.states().find((s) => s.staffId === id)?.tabs.map((x) => x.url.replace(base, ''))
  const until = async (what: string, ok: () => unknown) => {
    for (let i = 0; i < 200 && !(await ok()); i++) await new Promise((r) => setTimeout(r, 50))
    // 드물게 실패한 적이 있다 — 다시 나오면 그때 모습을 남긴다
    if (!(await ok())) assert.fail(`${what} ${JSON.stringify([live.states(), asked.slice(-6)])}`)
  }
  /** 탭이 준비되면 옮긴다 (준비 전의 이동은 버려진다) */
  const go = async (id: string, to: string, viewer?: string) => {
    await until('탭 준비', () => (live as unknown as { browsers: Map<string, { page: string | null }> }).browsers.get(id)?.page)
    await live.nav(id, { to: 'url', url: base + to }, viewer)
  }
  const text = async (id: string) => (await live.capture(id))?.text ?? ''
  try {
    const size = { width: 900, height: 700, scale: 1 }
    live.watch(A, size)
    live.watch(B, size, 'phone:1')
    assert.deepEqual(await Promise.all([live.start(A), live.start(B, 'phone:1')]), ['ok', 'ok'])
    await go(A, '/login')
    await until('방 A 이동', () => urls(A)?.[0] === '/login')
    await go(B, '/b', 'phone:1')
    await until('방 B 이동', () => urls(B)?.[0] === '/b')
    assert.deepEqual([urls(A), urls(B)], [['/login'], ['/b']])
    await until('두 화면이 함께 중계된다', () => frames.has(A) && frames.has(B))
    await until('로그인을 같이 쓴다', async () => (await text(B)).includes('who=boss'))
    // 글은 각자 자기 칸에
    live.input(A, { kind: 'text', text: '에이' })
    live.input(B, { kind: 'text', text: '비' }, 'phone:1')
    const value = async (id: string, viewer: string) => {
      const b = (live as unknown as { browsers: Map<string, unknown> }).browsers.get(id)
      const r = await (live as unknown as { page(b: unknown, m: string, p: object): Promise<{ result: { value: string } }> }).page(b, 'Runtime.evaluate', { expression: 'document.querySelector("input").value', returnByValue: true })
      return viewer && r?.result.value
    }
    await until('글이 섞이지 않는다', async () => (await value(A, 'pc')) === '에이' && (await value(B, 'phone:1')) === '비')
    // 방 B에서 열린 새 탭은 방 B에만
    for (const type of ['down', 'up'] as const) live.input(B, { kind: 'mouse', type, x: 0.5, y: 0.8, button: 'left', buttons: type === 'down' ? 1 : 0, clicks: 1, modifiers: 0 }, 'phone:1')
    await until('새 탭', () => urls(B)?.length === 2 && urls(B)?.includes('/popup'))
    assert.equal(urls(A)?.length, 1)

    // 직원 도구: 붙어서 볼 수 있는 탭은 자기 것뿐이다
    await until('문', () => live.endpoint('s1', profile))
    const ws = new WebSocket(live.endpoint('s1', profile)!)
    await new Promise((resolve, reject) => ((ws.onopen = resolve), (ws.onerror = reject)))
    const got: Msg[] = []
    ws.onmessage = (e) => got.push(JSON.parse(String(e.data)) as Msg)
    let id = 0
    const ask = async (method: string, params = {}) => {
      const mine = ++id
      ws.send(JSON.stringify({ id: mine, method, params }))
      await until(method, () => got.some((m) => m.id === mine))
      return got.find((m) => m.id === mine)!
    }
    await ask('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true })
    const seen = () => got.filter((m) => m.method === 'Target.attachedToTarget').map((m) => m.params?.targetInfo.url)
    assert.deepEqual(seen(), ['about:blank'])
    const bTab = live.states().find((s) => s.staffId === B)!.tabs[0].id
    assert.ok((await ask('Target.closeTarget', { targetId: bTab })).error)
    assert.ok((await ask('Target.attachToTarget', { targetId: bTab, flatten: true })).error)
    assert.equal((await ask('Target.getTargets')).result.targetInfos.length, 1)
    // 직원이 붙어 있어도 방의 새 탭이 멈추지 않는다
    await live.tab(A, { do: 'new' })
    await go(A, '/second')
    await until('방 A의 새 탭', () => urls(A)?.includes('/second'))
    assert.equal(seen().length, 1)

    // 함께 쓰는 동안에는 바깥 창으로 옮기지 않는다
    assert.equal(await live.move(A, 'window'), 'busy')
    // 한 방을 닫아도 다른 방과 직원은 그대로
    await live.remove(A)
    assert.equal(urls(A), undefined)
    assert.deepEqual(urls(B)?.length, 2)
    assert.equal(ws.readyState, WebSocket.OPEN)
    await go(B, '/still', 'phone:1')
    await until('방 B는 계속 움직인다', () => urls(B)?.includes('/still'))
    // 다시 켜도 로그인이 남아 있다
    ws.close()
    await live.remove(B)
    await live.remove('s1')
    assert.equal(await live.start(A), 'ok')
    await go(A, '/again')
    await until('로그인이 남아 있다', async () => (await text(A)).includes('who=boss'))
  } finally {
    for (const id of [A, B, 's1']) await live.remove(id)
    live.dispose()
    server.close()
  }
})

test('진짜 크롬: 바깥 창 이동과 다른 방 켜기가 겹쳐도, 옮기지 못하면 보던 탭을 닫지 않는다. 로그인 팝업과 틀 내려받기도 그 방에 남는다', { skip: (!REAL && '크롬 없음') || (process.platform === 'win32' && '셸 없음'), timeout: 120_000 }, async () => {
  const server = http.createServer((req, res) => {
    if (req.url?.startsWith('/file')) res.setHeader('content-disposition', 'attachment; filename=a.csv')
    res.setHeader('content-type', 'text/html; charset=utf-8')
    const { port } = server.address() as AddressInfo
    res.end(req.url === '/site' ? `<body style="margin:0"><a id="a" href="/shift" style="position:fixed;top:0;left:0;width:300px;height:100px">로그인</a><iframe style="position:fixed;top:150px;left:0;width:300px;height:100px" src="http://localhost:${port}/button"></iframe>` : req.url === '/button' ? '<a href="/shift-frame" style="position:fixed;inset:0">로그인</a>' : `<title>${req.url}</title>`)
  })
  await new Promise<void>((r) => server.listen(0, () => r()))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  // 바깥 창도 화면에 뜨지 않게 켠다
  const exe = path.join(dir, 'chrome.sh')
  fs.writeFileSync(exe, `#!/bin/sh\nexec "${REAL}" --headless=new "$@"\n`, { mode: 0o755 })
  const profile = path.join(dir, 'overlap', '_shared', 'profile')
  // 크롬이 평소 받는 자리도 대표의 내려받기 폴더도 시험 폴더로 (이 PC의 내려받기 폴더를 건드리지 않게)
  const [usual, user] = [path.join(dir, 'overlap', 'usual'), path.join(dir, 'overlap', 'user')]
  fs.mkdirSync(usual, { recursive: true })
  fs.mkdirSync(path.join(profile, 'Default'), { recursive: true })
  fs.writeFileSync(path.join(profile, 'Default', 'Preferences'), JSON.stringify({ download: { default_directory: usual, prompt_for_download: false } }))
  const hooks: Hooks = { changed() {}, frame() {}, select() {}, mask: (j) => j, claimProfile: () => profile, given: () => true, pickFiles: async () => [], lockedMessage: () => '', changedMessage: () => '', roomOf: () => null, roomClosed() {}, askOf: () => null }
  const live = new BrowserLive(hooks, () => exe, 100)
  const [A, B, C] = ['room:a', 'room:b', 'room:c']
  const state = (id: string) => live.states().find((s) => s.staffId === id)
  const urls = (id: string) => state(id)?.tabs.map((x) => x.url.replace(base, '')).sort()
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const until = async (what: string | (() => string), ok: () => unknown) => {
    for (let i = 0; i < 200 && !ok(); i++) await wait(50)
    assert.ok(ok(), typeof what === 'string' ? what : what())
  }
  const inner = (id: string) => (live as unknown as { browsers: Map<string, { page: string | null; closing: Promise<void> | null; mux: { call(m: string, p?: object, s?: string): Promise<any> } }> }).browsers.get(id)! // eslint-disable-line @typescript-eslint/no-explicit-any
  const go = async (id: string, to: string) => {
    await until('탭 준비', () => inner(id)?.page)
    await live.nav(id, { to: 'url', url: base + to })
    // 드물게 켠 직후의 이동이 사라진 적이 있다 — 다시 나오면 그때 모습을 남긴다
    await until(() => `${to} ${JSON.stringify(state(id))}`, () => urls(id)?.includes(to))
  }
  try {
    const seen = new Set<string>()
    for (const delay of [0, 0, 1, 3, 10, 30]) {
      for (const isMoveFirst of [true, false]) {
        assert.equal(await live.start(A), 'ok')
        await go(A, '/keep')
        const tab = state(A)!.tabs[0].id
        const opening = isMoveFirst ? null : live.start(B)
        if (!isMoveFirst) await wait(delay)
        const moving = live.move(A, 'window')
        if (isMoveFirst) await wait(delay)
        const [moved, opened] = await Promise.all([moving, opening ?? live.start(B)])
        const what = `${isMoveFirst ? '옮기기' : '켜기'} 먼저 ${delay}ms: ${moved}`
        seen.add(moved)
        assert.equal(opened, 'ok', what)
        await until(what, () => urls(A)?.includes('/keep') && urls(B)?.length === 1)
        if (moved === 'busy') assert.equal(state(A)!.tabs[0].id, tab, `${what} — 탭을 닫지 않는다`)
        else assert.deepEqual([state(A)!.place, state(B)!.place], ['window', 'window'], what)
        await live.remove(A)
        await live.remove(B)
      }
    }
    assert.ok(seen.has('busy') && seen.has('ok'), '두 경우를 모두 지났다')

    // 옮기느라 쉬는 브라우저를 끄는 순간 대표가 그것을 켜거나 만진다
    for (const isOpened of [true, false]) {
      assert.equal(await live.start(A), 'ok')
      await go(A, '/keep')
      assert.equal(await live.start('s1'), 'ok')
      await until('준비', () => inner('s1').page)
      live.give('s1')
      const moving = live.move(A, 'window')
      for (let i = 0; i < 1e5 && !inner('s1').closing; i++) await new Promise((r) => setImmediate(r))
      assert.ok(inner('s1').closing, '끄는 중')
      if (isOpened) {
        assert.equal(await live.start('s1'), 'ok')
        await until('켰다고 했으면 켜져 있다', () => inner('s1').page && state('s1')?.status === 'live')
        assert.ok(live.isUserControlling('s1'))
      } else await live.nav('s1', { to: 'reload' })
      assert.equal(await moving, 'ok')
      if (!isOpened) assert.deepEqual([state('s1'), live.isUserControlling('s1')], [undefined, false], '꺼진 브라우저를 대표가 쥔 것으로 남기지 않는다')
      assert.ok(urls(A)?.includes('/keep'))
      await live.remove(A)
      await live.remove('s1')
    }

    // 남의 사이트 틀 안의 로그인 버튼이 여는 새 창
    for (const id of [A, B, C]) assert.equal(await live.start(id), 'ok')
    await go(B, '/site')
    const { mux } = inner(B)
    const { sessionId: root } = await mux.call('Target.attachToBrowserTarget')
    const { targetInfos } = await mux.call('Target.getTargets', {}, root)
    const { sessionId } = await mux.call('Target.attachToTarget', { targetId: targetInfos[0].targetId, flatten: true }, root)
    const run = (expression: string) => mux.call('Runtime.evaluate', { expression, userGesture: true }, sessionId)
    await run(`open('/login', '_blank', 'noopener,width=300,height=300')`)
    await until('팝업은 연 방에', () => urls(B)?.includes('/login'))
    assert.deepEqual([urls(A)?.length, urls(C)?.length], [1, 1])
    const { share } = [...(live as unknown as { shared: { open: Map<string, { share: { call(m: string, p?: object, s?: string): Promise<any>; owners: Map<string, unknown>; o: { userDownloads: string } } }> } }).shared.open.values()][0] // eslint-disable-line @typescript-eslint/no-explicit-any
    share.o.userDownloads = user
    // Shift+누르기로 새 창에 연 로그인: 크롬이 연 탭은 알려 주지 않고 주소만 알려 준다. 남의 사이트 틀 안의 링크는 주소도 알려 주지 않아 아무 방에도 붙이지 않는다
    for (const [y, to, isKnown] of [[50, '/shift', true], [50, '/shift', true], [200, '/shift-frame', false]] as const) {
      const was = state(B)!.tabs.length
      const before = new Set((await share.call('Target.getTargets')).targetInfos.map((t: { targetId: string }) => t.targetId))
      // 앱은 보고 있는 탭의 소식만 듣는다
      await live.tab(B, { do: 'show', id: targetInfos[0].targetId })
      await until('로그인 버튼이 있는 탭으로', () => state(B)!.activeId === targetInfos[0].targetId && inner(B).page)
      await wait(200)
      for (const type of ['mousePressed', 'mouseReleased']) await mux.call('Input.dispatchMouseEvent', { type, x: 100, y, button: 'left', clickCount: 1, modifiers: 8 }, sessionId)
      let opened: string | undefined
      for (let i = 0; i < 100 && !opened; i++) {
        await wait(50)
        opened = (await share.call('Target.getTargets')).targetInfos.find((t: { targetId: string; type: string; url: string }) => t.type === 'page' && t.url.endsWith(to) && !before.has(t.targetId))?.targetId
      }
      assert.ok(opened, `${to} 창이 열린다`)
      if (isKnown) await until(`${to}도 연 방에`, () => state(B)!.tabs.some((t) => t.id === opened))
      else {
        await wait(300)
        assert.deepEqual([share.owners.get(opened), state(B)!.tabs.length], [null, was])
      }
      assert.deepEqual([urls(A)?.length, urls(C)?.length], [1, 1])
    }
    // 받을 곳을 정한 방이 없을 때: 산 방의 파일은 대표의 내려받기 폴더에 제 이름으로
    await run(`{ const f = document.createElement('iframe'); f.src = '/file?usual'; document.body.append(f) }`)
    await until('내려받기 폴더로', () => fs.existsSync(path.join(user, 'a.csv')))
    // 주인을 모르는 창이 받은 파일은 앱 폴더로
    const { targetId: stray } = await share.call('Target.createTarget', { url: 'about:blank', newWindow: true })
    share.owners.set(stray, null)
    const { sessionId: straySession } = await share.call('Target.attachToTarget', { targetId: stray, flatten: true })
    await share.call('Page.navigate', { url: `${base}/file?stray` }, straySession)
    await until('주인 모르는 파일은 앱 폴더로', () => fs.existsSync(path.join(path.dirname(profile), 'downloads', 'unknown', 'a.csv')))
    assert.deepEqual([fs.readdirSync(user), fs.readdirSync(usual)], [['a.csv'], []])
    // 직원 도구가 로그인을 지우지 못한다
    await assert.rejects(mux.call('Network.clearBrowserCookies', {}, sessionId))
    // 틀에서 받은 파일
    const to = path.join(dir, 'overlap', 'b')
    await mux.call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: to, eventsEnabled: true }, root)
    await run(`{ const f = document.createElement('iframe'); f.src = '/file'; document.body.append(f) }`)
    await until('파일은 그 방의 폴더로', () => fs.existsSync(path.join(to, 'a.csv')))
  } finally {
    for (const id of [A, B, C, 's1']) await live.remove(id)
    live.dispose()
    server.close()
  }
})
