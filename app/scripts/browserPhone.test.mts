// 휴대폰에서 브라우저 보기·조작: 중계(가장 새 그림만·보는 동안만·5분 뒤 돌려주기) · 원격 통로(/v2/browser)의 문 · 휴대폰 쪽 묶어 보내기 · 손가락
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { test } from 'node:test'
import { PHONE_RELAY, PhoneRelay } from '../src/main/browserLive/phoneRelay.ts'
import { hashToken, newToken } from '../src/main/remote/auth.ts'
import { DEFAULT_REMOTE_CONFIG, RemoteService, type RemoteConfig } from '../src/main/remote/service.ts'
import { createTouch } from '../src/renderer/features/browserPane/touch.ts'
import type { Bridge } from '../src/renderer/mobile/bridge.ts'
import { createRemoteBrowser, pushInput, splitText, takeBatch } from '../src/renderer/mobile/remoteBrowser.ts'
import type { BrowserFrame, BrowserInput, BrowserViewState, PhoneBrowserView } from '../src/shared/browserView.ts'

const SIZE = { width: 390, height: 700, scale: 2 }
const frame = (image: string, over: Partial<BrowserFrame> = {}) => ({ staffId: 's1', image, width: 960, height: 1700, ...over }) as unknown as BrowserFrame
const down: BrowserInput = { kind: 'mouse', type: 'down', x: 0.5, y: 0.5, button: 'left', buttons: 1, clicks: 1, modifiers: 0 }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function setup() {
  const calls: unknown[][] = []
  const inputs: BrowserInput[] = []
  const clock = { now: 1_000_000 }
  let controller: string | null = null
  const room = { controller: null as string | null }
  const screen = { place: 'inside' }
  const note = (name: string) => (...args: unknown[]) => void calls.push([name, ...args])
  const live = {
    states: () => [{ staffId: 's1', owner: controller ? 'user' : 'staff', controller, place: screen.place }, ...(room.controller ? [{ staffId: 'room:a', owner: 'user', controller: room.controller, place: 'inside', turn: null, waiting: [] }] : [])] as BrowserViewState[],
    watch: note('watch'),
    start: async (id: string, viewer: string) => (note('start')(id, viewer), 'ok' as const),
    look: note('look'),
    take: (id: string, viewer: string) => (note('take')(id, viewer), void (id === 'room:a' ? (room.controller = viewer) : (controller = viewer))),
    give: (id: string, askId?: string) => (note('give')(id, ...(askId === undefined ? [] : [askId])), void (id === 'room:a' ? (room.controller = null) : (controller = null))),
    close: (id: string) => (note('close')(id), void (room.controller = null)),
    nav: note('nav'),
    tab: note('tab'),
    history: async () => [],
    answerDialog: note('dialog'),
    choose: note('choose'),
    element: async (...args: unknown[]) => (note('element')(...args), null),
    selectedText: async () => '고른 글',
    input: (_id: string, e: BrowserInput) => void inputs.push(e),
    typing: async () => 'password' as const,
  }
  const relay = new PhoneRelay(live as never, () => clock.now, true)
  const look = (phone: string, since = 0) => relay.call(phone, 'watch', ['s1', SIZE, since]) as Promise<PhoneBrowserView>
  return { relay, calls, inputs, clock, look, screen, setController: (v: string | null) => (controller = v) }
}

test('그림: 밀린 것은 건너뛰고 가장 새 한 장만, 안 보는 휴대폰에는 담아 두지 않는다', async () => {
  const { relay, calls, look, clock } = setup()
  relay.frame(frame('아무도 안 봄'))
  const first = look('p1')
  relay.frame(frame('1'))
  const a = await first
  assert.equal(a.frame?.image, '1')
  for (const n of ['2', '3', '4']) relay.frame(frame(n))
  clock.now += 100
  const b = await look('p1', a.seq)
  assert.equal(b.frame?.image, '4')
  assert.deepEqual(calls, [['watch', 's1', SIZE, 'phone:p1']])
  await relay.call('p1', 'leave', [])
  assert.deepEqual(calls.at(-1), ['watch', null, undefined, 'phone:p1'])
  // 나갔다 다시 보면 옛 그림이 아니라 새 그림부터
  const again = look('p1')
  relay.frame(frame('5'))
  assert.equal((await again).frame?.image, '5')
})

test('그림: 같은 휴대폰이 새로 물으면 앞의 물음은 빈 답으로 끝난다', async () => {
  const { relay, look } = setup()
  const old = look('p1')
  const next = look('p1')
  assert.equal((await old).frame, null)
  relay.frame(frame('1'))
  assert.equal((await next).frame?.image, '1')
})

test('끊김: 묻지 않으면 중계를 멈추고, 조작하던 휴대폰만 5분 뒤 직원에게 돌려준다', async () => {
  const { relay, calls, clock, look, setController } = setup()
  const first = look('p1')
  relay.frame(frame('1'))
  await first
  await relay.call('p1', 'take', ['s1'])
  clock.now += PHONE_RELAY.goneMs + 1
  relay.sweep()
  assert.deepEqual(calls.at(-1), ['watch', null, undefined, 'phone:p1'])
  clock.now += PHONE_RELAY.leaseMs - PHONE_RELAY.goneMs - 10
  relay.sweep()
  assert.ok(!calls.some((c) => c[0] === 'give'))
  clock.now += 20
  relay.sweep()
  assert.deepEqual(calls.at(-1), ['give', 's1'])

  // 그사이 PC가 가져갔으면 건드리지 않는다
  const t = setup()
  await t.relay.call('p1', 'take', ['s1'])
  t.setController('pc')
  t.clock.now += PHONE_RELAY.leaseMs * 2
  t.relay.sweep()
  assert.ok(!t.calls.some((c) => c[0] === 'give'))
  setController(null)
})

test('5분 안에 다시 붙으면 조작이 이어진다', async () => {
  const { relay, calls, clock } = setup()
  await relay.call('p1', 'take', ['s1'])
  for (let i = 0; i < 4; i++) {
    clock.now += PHONE_RELAY.leaseMs - 1000
    await relay.call('p1', 'state', [])
    relay.sweep()
  }
  assert.ok(!calls.some((c) => c[0] === 'give'))
})

test('다 했어요: 그 휴대폰이 조작 중이거나 아무도 안 만지는 화면만 — PC·다른 휴대폰·바깥 창의 조작은 풀지 못한다', async () => {
  const { relay, calls, screen, setController } = setup()
  const gives = () => calls.filter((c) => c[0] === 'give').length
  for (const holder of ['pc', 'phone:p2']) {
    setController(holder)
    await relay.call('p1', 'give', ['s1'])
  }
  setController('phone:p1')
  screen.place = 'window'
  await relay.call('p1', 'give', ['s1'])
  assert.equal(gives(), 0)
  screen.place = 'inside'
  await relay.call('p1', 'give', ['s1'])
  assert.equal(gives(), 1)
  // 직원이 로그인 칸 앞에서 기다리는데 이미 로그인돼 있으면 손대지 않고 누른다
  setController(null)
  await relay.call('p1', 'give', ['s1', 'ask1'])
  assert.deepEqual([gives(), calls.at(-1)], [2, ['give', 's1', 'ask1']])
  await assert.rejects(relay.call('p1', 'give', ['s1', { id: 1 }]))
})

test('다 했어요: 휴대폰이 누른 때 보이던 결재 번호를 함께 보낸다', async () => {
  const t = fakeBridge(() => null)
  await t.phone.api.give('s1', 'ask1')
  await t.phone.api.give('s1')
  assert.deepEqual(t.asked.map((a) => a.args), [['s1', 'ask1'], ['s1']])
})

test('직접 열기·화면 크기: 그 휴대폰 이름으로 전하고 모르는 값은 거절한다', async () => {
  const { relay, calls } = setup()
  assert.equal(await relay.call('p1', 'open', ['s1']), 'ok')
  await relay.call('p1', 'look', ['s1', { set: 'device', to: 'tablet' }])
  await relay.call('p1', 'look', ['s1', { set: 'zoom', to: 'in' }])
  assert.deepEqual(calls, [['start', 's1', 'phone:p1'], ['look', 's1', { set: 'device', to: 'tablet' }, 'phone:p1'], ['look', 's1', { set: 'zoom', to: 'in' }, 'phone:p1']])
  for (const bad of [{ set: 'zoom', to: 'mobile' }, { set: 'device', to: 'tv' }, { set: 'x', to: 'in' }, null]) await assert.rejects(relay.call('p1', 'look', ['s1', bad]))
})

test('요소 지정: 그 휴대폰 이름으로 묻고 자리는 그림 안으로 맞춘다', async () => {
  const { relay, calls } = setup()
  assert.equal(await relay.call('p1', 'element', ['s1', { x: 0.5, y: 7, z: 1 }]), null)
  assert.deepEqual(calls, [['element', 's1', { x: 0.5, y: 1 }, 'phone:p1']])
  for (const bad of [null, { x: '1', y: 0 }, { x: 1 }]) await assert.rejects(relay.call('p1', 'element', ['s1', bad]))
})

test('파일 고르기는 휴대폰에 안내만, 고르기 목록은 조작 중인 휴대폰에만', async () => {
  const { relay, look } = setup()
  const a = look('p1')
  const b = look('p2')
  relay.blockFiles('phone:p1')
  assert.equal((await a).isFileBlocked, true)
  relay.select({ staffId: 's1' } as never, 'phone:p2')
  const got = await b
  assert.deepEqual([got.isFileBlocked, got.select !== null], [false, true])
})

test('입력: 아는 모양만 받고, 누른 뒤에는 글 받는 칸인지 알려 주며, 크기가 바뀌기 전 그림을 보고 누른 것은 버린다', async () => {
  const { relay, inputs, look, clock } = setup()
  const first = look('p1')
  relay.frame(frame('1'))
  const a = await first
  assert.deepEqual(await relay.call('p1', 'input', ['s1', [down], a.seq]), {})
  assert.deepEqual(await relay.call('p1', 'input', ['s1', [{ ...down, type: 'up' }], a.seq]), { typing: 'password' })
  await relay.call('p1', 'input', ['s1', [{ kind: 'key', type: 'down', key: 'a', code: 'KeyA', keyCode: 65, text: '', modifiers: 4, commands: ['deleteToBeginningOfLine'] }], a.seq])
  // 편집 명령은 휴대폰이 보낸 것이 아니라 PC가 정한 것
  assert.deepEqual((inputs.at(-1) as { commands: string[] }).commands, ['selectAll'])
  clock.now += 100
  relay.frame(frame('2', { width: 390 }))
  inputs.length = 0
  await relay.call('p1', 'input', ['s1', [down, { kind: 'text', text: '글' }], a.seq])
  assert.deepEqual(inputs, [{ kind: 'text', text: '글' }])
  for (const bad of [[{ kind: 'eval' }], [{ ...down, x: 'a' }], 'x', Array(PHONE_RELAY.inputsMax + 1).fill(down)]) await assert.rejects(relay.call('p1', 'input', ['s1', bad, 0]))
  await assert.rejects(relay.call('p1', 'move', ['s1', 'window']))
})

test('묶기·나누기: 움직임·밀기는 합치고, 긴 붙여넣기는 글자를 깨지 않고 나눈다', () => {
  const queue: BrowserInput[] = []
  const move = { ...down, type: 'move' } as BrowserInput
  for (const x of [0.1, 0.2, 0.3]) pushInput(queue, { ...move, x } as BrowserInput)
  for (const dy of [5, 6]) pushInput(queue, { kind: 'wheel', x: 0, y: 0, dx: 0, dy, modifiers: 0 })
  pushInput(queue, down)
  assert.deepEqual(queue.map((e) => (e.kind === 'mouse' ? `${e.type}${e.x}` : e.kind === 'wheel' ? e.dy : '')), ['move0.3', 11, 'down0.5'])
  const long = '가😀'.repeat(20_000)
  assert.equal(splitText(long).join(''), long)
  assert.ok(splitText(long).every((p) => p.isWellFormed()))
  queue.length = 0
  pushInput(queue, { kind: 'text', text: long })
  const batches: BrowserInput[][] = []
  while (queue.length) batches.push(takeBatch(queue))
  assert.ok(batches.length > 1)
  // 한글은 한 글자가 3바이트 — 본문 상한 128KB 안
  assert.ok(batches.every((b) => Buffer.byteLength(JSON.stringify(b)) < 100_000))
  assert.equal(batches.flat().map((e) => (e.kind === 'text' ? e.text : '')).join(''), long)
})

/** 가짜 셸: 부름을 적어 두고 answer가 준 답을 돌려준다 */
function fakeBridge(answer: (method: string, args: unknown[]) => unknown) {
  const asked: { method: string; args: unknown[] }[] = []
  let tell: (msg: never) => void = () => {}
  const bridge = {
    request: async (m: { method: string; args: unknown[] }) => (asked.push(m), answer(m.method, m.args)),
    on: (cb: typeof tell) => ((tell = cb), () => {}),
  } as unknown as Bridge
  const notices: string[] = []
  const phone = createRemoteBrowser(bridge, { notice: (s) => notices.push(s), copyText: async () => true })
  return { phone, asked, notices, tell: (m: unknown) => tell(m as never) }
}

test('휴대폰: 앞 그림을 받은 뒤에만 다음을 묻고, 앱이 내려가면 멈춘다', async () => {
  let open = 0
  let most = 0
  let seq = 0
  const t = fakeBridge(async (method) => {
    if (method !== 'watch') return { me: 'phone:x', states: [] }
    most = Math.max(most, ++open)
    await wait(5)
    open--
    return { seq: ++seq, frame: frame(String(seq)), select: null, isFileBlocked: false }
  })
  t.tell({ type: 'connection', state: 'open' })
  const got: string[] = []
  t.phone.api.onFrame((f) => got.push(String((f as { image?: unknown }).image)))
  await t.phone.api.watch('s1', SIZE)
  await wait(60)
  assert.equal(most, 1)
  assert.deepEqual(got.slice(0, 3), ['1', '2', '3'])
  t.phone.setShown(false)
  await wait(20)
  const n = got.length
  await wait(40)
  assert.equal(got.length, n)
  t.phone.setShown(true)
  await wait(20)
  assert.ok(got.length > n)
  await t.phone.api.watch(null)
  assert.equal(t.asked.at(-1)?.method, 'leave')
})

test('휴대폰: 다른 직원 화면으로 바꾸면 앞 화면의 남은 입력·늦은 답은 버리고, 크기만 바뀌면 이어 보낸다', async () => {
  for (const isFail of [false, true]) {
    const held: (() => void)[] = []
    const t = fakeBridge((method) => {
      if (method !== 'input') return new Promise(() => {})
      return new Promise((resolve, reject) => held.push(() => (isFail ? reject(Object.assign(new Error('x'), { code: 'offline' })) : resolve({ typing: 'password' }))))
    })
    const typings: unknown[] = []
    t.phone.api.onTyping!((k) => typings.push(k))
    const sent = () => t.asked.filter((a) => a.method === 'input').map((a) => [a.args[0], (a.args[1] as { text: string }[]).map((e) => e.text).join('')])
    const type = (id: string, text: string) => t.phone.api.input(id, { kind: 'text', text })
    await t.phone.api.watch('s1', SIZE)
    type('s1', 'A1')
    type('s1', 'A2')
    await t.phone.api.watch('s2', SIZE)
    type('s2', 'B1')
    held.shift()!()
    await wait(5)
    assert.deepEqual(sent(), [['s1', 'A1'], ['s2', 'B1']])
    assert.deepEqual([typings.length, t.notices.length], [0, 0])
    type('s2', 'B2')
    await t.phone.api.watch('s2', { ...SIZE, width: 320 })
    held.shift()!()
    await wait(5)
    if (!isFail) assert.deepEqual(sent().at(-1), ['s2', 'B2'])
    // 닫았다가 같은 직원을 다시 열어도 남은 입력은 없다
    type('s2', 'B3')
    await t.phone.api.watch(null)
    await t.phone.api.watch('s2', SIZE)
    held.shift()?.()
    await wait(5)
    if (!isFail) assert.ok(!sent().some(([, text]) => text === 'B3'))
    // 보기를 닫아야 되풀이가 끝나 시험이 종료된다
    await t.phone.api.watch(null)
  }
})

test('휴대폰: 이 기능을 모르는 예전 PC면 누를 때 업데이트 안내, 되풀이해 묻지 않는다', async () => {
  const t = fakeBridge(async () => {
    throw Object.assign(new Error('x'), { code: 'not_found' })
  })
  t.tell({ type: 'connection', state: 'open' })
  await wait(5)
  await t.phone.api.watch('s1', SIZE)
  await wait(20)
  assert.ok(!t.asked.some((a) => a.method === 'watch'))
  await t.phone.api.give('s1')
  assert.equal(t.notices.length, 1)
  assert.match(t.notices[0], /업데이트/)
  await t.phone.api.watch(null)
})

test('손가락: 톡은 누르기, 밀기는 페이지 거리만큼 내려 보기, 두 번 톡은 낱말, 길게 끌면 끌기', async () => {
  const sent: BrowserInput[] = []
  const touch = createTouch({ at: (p) => ({ x: p.clientX / 100, y: p.clientY / 100 }), pageScale: () => 2, send: (e) => sent.push(e) })
  const at = (clientX: number, clientY: number) => ({ clientX, clientY })
  const kinds = () => sent.splice(0).map((e) => (e.kind === 'mouse' ? `${e.type}${e.clicks}` : e.kind))
  touch.down(at(10, 10))
  touch.up(at(12, 11), 1000)
  assert.deepEqual(kinds(), ['move0', 'down1', 'up1'])
  touch.down(at(10, 10))
  touch.up(at(10, 10), 1200)
  assert.deepEqual(kinds(), ['move0', 'down2', 'up2'])
  touch.down(at(50, 80))
  touch.move(at(50, 60))
  touch.move(at(50, 50))
  assert.equal(sent.reduce((n, e) => n + (e.kind === 'wheel' ? e.dy : 0), 0), 60)
  touch.up(at(50, 50), 3000)
  assert.ok(sent.splice(0).every((e) => e.kind === 'wheel'))
  touch.down(at(10, 10))
  await wait(480)
  touch.move(at(40, 10))
  touch.cancel()
  assert.deepEqual(kinds(), ['move0', 'down1', 'move0', 'up1'])
})

// ── 원격 통로 ─────────────────────────────────────────

const freePort = () =>
  new Promise<number>((resolve) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo
      s.close(() => resolve(port))
    })
  })

async function serve(over: { browser?: (id: string, method: string, args: unknown[]) => unknown } = {}, saved: Partial<RemoteConfig> = {}) {
  const port = await freePort()
  const token = newToken()
  let config: RemoteConfig = { ...DEFAULT_REMOTE_CONFIG, port, tokenHash: hashToken(token), isTokenUsed: true, ...saved }
  let keys: { keyPem: string; certPem: string } | null = null
  const svc = new RemoteService({
    office: { view: () => ({ staff: [], tasks: [] }), decide: () => true, answerQuestion: () => true, reviewPlan: () => true, instruct: () => {} },
    serverVersion: '0.9.0',
    loadConfig: () => config,
    saveConfig: (c) => (config = c),
    loadKeys: () => keys,
    saveKeys: (k) => (keys = k),
    alert: () => {},
    changed: () => {},
    upnp: null,
    listenHost: '127.0.0.1',
    v2: { call: () => null, attachment: () => null, attachmentsRoot: () => '/x', saveUpload: () => { throw new Error('없음') }, ...over },
  })
  await svc.enable(port)
  const ask = (body: unknown, opts: { token?: string | null; key?: string; method?: string } = {}) =>
    new Promise<{ status: number; body: any }>((resolve, reject) => {
      const bearer = opts.token === undefined ? token : opts.token
      const r = https.request({ host: '127.0.0.1', port, path: '/v2/browser', method: opts.method ?? 'POST', rejectUnauthorized: false, agent: false, headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), ...(opts.key ? { 'Idempotency-Key': opts.key } : {}) } }, (res) => {
        let text = ''
        res.on('data', (c) => (text += c))
        res.on('end', () => resolve({ status: res.statusCode!, body: JSON.parse(text) }))
      })
      r.on('error', reject)
      r.end(JSON.stringify(body))
    })
  return { svc, port, token, ask, config: () => config }
}

test('다른 PC: 방 브라우저만 보이고 조작된다 — 직원 브라우저는 목록에도 없고 불러도 거절', async () => {
  const { relay, calls } = setup()
  assert.deepEqual(await relay.call('pc1', 'state', [], true), { me: 'peer:pc1', states: [] })
  for (const method of ['open', 'take', 'watch', 'history', 'element', 'input']) await assert.rejects(relay.call('pc1', method, ['s1', SIZE, 0], true), { name: 'InvalidArgsError' })
  assert.equal(calls.length, 0)
  await relay.call('pc1', 'open', ['room:a'], true)
  await relay.call('pc1', 'take', ['room:a'], true)
  assert.deepEqual(calls, [['start', 'room:a', 'peer:pc1'], ['take', 'room:a', 'peer:pc1']])
  const { states } = (await relay.call('pc1', 'state', [], true)) as { states: BrowserViewState[] }
  assert.deepEqual(states.map((b) => b.staffId), ['room:a'])
})

test('방 브라우저를 숨기고 대화하는 동안에는 5분이 지나도 쥐고 있고, 30분 소식이 없으면 닫는다', async () => {
  const { relay, calls, clock } = setup()
  await relay.call('p1', 'take', ['room:a'])
  clock.now += PHONE_RELAY.leaseMs + 1000
  relay.sweep()
  assert.equal(calls.some(([n]) => n === 'give' || n === 'close'), false)
  // 다른 기기가 조작 중인 방 브라우저는 닫지 못한다
  await relay.call('p2', 'close', ['room:a'])
  assert.equal(calls.some(([n]) => n === 'close'), false)
  clock.now += PHONE_RELAY.roomLeaseMs
  relay.sweep()
  assert.deepEqual(calls.at(-1), ['close', 'room:a'])
  await relay.call('p2', 'close', ['room:a'])
  assert.equal(calls.filter(([n]) => n === 'close').length, 2)
})

test('/v2/browser: 연결된 기기만, 암호화된 연결로만 — 다른 PC 열쇠는 화면 보기를 허락했을 때만, 다른 PC라고 알린다', async () => {
  const [peerToken, plainPeer] = [newToken(), newToken()]
  const got: unknown[] = []
  const t = await serve({ browser: (id, method, args, isPeer) => (got.push([id, method, args, isPeer]), { seq: 1 }) }, { peers: [{ id: 'pc-a', label: 'A', tokenHash: hashToken(peerToken), createdAt: 1, seenAt: null, view: true } as never, { id: 'pc-b', label: 'B', tokenHash: hashToken(plainPeer), createdAt: 1, seenAt: null } as never] })
  try {
    assert.equal((await t.ask({ method: 'state' }, { token: null })).status, 401)
    assert.equal((await t.ask({ method: 'state' }, { token: newToken() })).status, 401)
    const peer = await t.ask({ method: 'state' }, { token: plainPeer })
    assert.deepEqual([peer.status, peer.body.error], [403, 'scope_denied'])
    assert.equal(got.length, 0)
    const plain = await new Promise((resolve) => {
      const r = http.request({ host: '127.0.0.1', port: t.port, path: '/v2/browser', method: 'POST', headers: { Authorization: `Bearer ${t.token}` } }, (res) => resolve(res.statusCode))
      r.on('error', () => resolve('끊김'))
      r.end('{"method":"state"}')
    })
    assert.equal(plain, '끊김')
    assert.equal(got.length, 0)
    const ok = await t.ask({ method: 'state', args: [] })
    assert.deepEqual([ok.status, ok.body.result], [200, { seq: 1 }])
    assert.equal((await t.ask({ method: 'state', args: [] }, { token: peerToken })).status, 200)
    assert.deepEqual(got, [[hashToken(t.token).slice(0, 12), 'state', [], false], [hashToken(peerToken).slice(0, 12), 'state', [], true]])
  } finally {
    await t.svc.disable()
  }
})

test('/v2/browser: 같은 입력을 두 번 넣지 않고, 그림과 글은 접속 기록에 없으며, 보통 요청의 한도를 쓰지 않는다', async () => {
  let n = 0
  const t = await serve({ browser: () => ({ n: ++n }) })
  try {
    const body = { method: 'input', args: ['s1', [{ kind: 'text', text: 'hunter2' }], 1] }
    assert.equal((await t.ask(body, { key: 'k1' })).status, 200)
    assert.equal((await t.ask(body, { key: 'k1' })).body.error, 'duplicate_call')
    assert.equal(n, 1)
    for (let i = 0; i < 32; i++) await Promise.all(Array.from({ length: 10 }, () => t.ask({ method: 'state' }).catch(() => null)))
    assert.ok(n > 300, String(n))
    const state = JSON.stringify([t.svc.status(), t.config()])
    assert.doesNotMatch(state, /hunter2/)
    assert.ok((state.match(/v2\/browser/g) ?? []).length <= 1, '성공한 요청은 기록하지 않는다')
  } finally {
    await t.svc.disable()
  }
})

test('/v2/browser: 기다리는 사이 휴대폰을 끊으면 그림을 주지 않고, 이 기능이 없는 PC는 404', async () => {
  let release = (_: unknown) => {}
  const t = await serve({ browser: () => new Promise((r) => (release = r)) })
  const pending = t.ask({ method: 'watch', args: [] }).catch(() => null)
  await wait(100)
  await t.svc.regenerate()
  release({ frame: '비밀' })
  assert.doesNotMatch(JSON.stringify(await pending), /비밀/)
  await t.svc.disable()
  const old = await serve()
  try {
    const r = await old.ask({ method: 'state' })
    assert.deepEqual([r.status, r.body.error], [404, 'not_found'])
  } finally {
    await old.svc.disable()
  }
})

const source = (path: string) => fs.readFileSync(new URL(`../src/renderer/${path}`, import.meta.url), 'utf8')

test('폰 배치(하단 주소칸): 폰 틀에서만 쓰고, 위 도구 줄·탭 줄에 있던 기능이 아래 막대와 판에 모두 있다', () => {
  assert.match(source('layout/PhoneShell.tsx'), /<BrowserPane isPhone \/>/)
  assert.doesNotMatch(source('App.tsx'), /<BrowserPane isPhone/)
  const bars = source('features/browserPane/PhoneBars.tsx')
  for (const key of ['back', 'forward', 'reload', 'copyUrl', 'phone.copy', 'closeTab', 'newTab', 'room.stopSharing', 'phone.share', 'room.toChat', 'phone.fold']) assert.ok(bars.includes(`'browserView.${key}'`), key)
  for (const part of ['<Address ', '<LookItems ', '<TabHistory ', '<OtherBrowserItems ', '<DoneButton ', 'closeRoomLabel(']) assert.ok(bars.includes(part), part)
})

test('폰 상태 줄: 로그인·결제 안내가 떠도 높이는 그대로고, [다 했어요]가 알림 섬에 가리면 섬 높이만큼 자리를 내준다 (페이지 위로 겹치지 않는다)', () => {
  const bars = source('features/browserPane/PhoneBars.tsx')
  assert.match(bars, /const BAR = 'glass glass-lg flex h-\[52px\]/)
  assert.match(bars, /const UNDER_ISLAND = '[^']*:has\(\.isl-line\.isl-ph\)_&\]:mt-\[calc\(var\(--isl-line-ph\)/)
  assert.doesNotMatch(bars, /translate-y/)
  assert.match(source('index.css'), /\.isl-line\.isl-ph \{[^}]*height: var\(--isl-line-ph\)/)
})

test('방 브라우저 표시: 빈 탭이어도 다시 열 수 있고, 빈 탭 화면은 말과 함께 보내지 않는다', () => {
  const bar = source('features/browserPane/RoomScreenBar.tsx')
  assert.match(bar, /isOn: page !== null && !isOff/)
  assert.match(bar, /data-room-screen="blank"/)
  assert.match(source('features/ChatPage.tsx'), /const withScreen = \(screen\?\.isOn &&/)
})

test('방 브라우저 표시: 함께 보내기를 꺼 두고 접어도 다시 열 수 있고, 다시 열기는 보낼지와 조작권을 바꾸지 않는다', () => {
  const bar = source('features/browserPane/RoomScreenBar.tsx')
  const pill = bar.slice(bar.indexOf('function SharingPill'))
  assert.match(pill, /\{!isShown && <ReopenButton id=\{id\} \/>\}/)
  assert.match(bar, /function ReopenButton[\s\S]*?onClick=\{\(\) => openBrowserPane\(id\)\}/)
  const store = source('features/browserPane/browserStore.ts')
  const open = store.slice(store.indexOf('export function openBrowserPane'), store.indexOf('export const hideBrowserPane'))
  assert.doesNotMatch(open, /unshared|officeBrowser/)
})
