// 바탕화면 비서가 보는 PC를 따라가는지 — pnpm test (12-11 대표 지시 5번)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPetSource } from '../src/main/petSource.ts'
import { createWindowHub, type HubDeps, type HubWindow } from '../src/main/workspace/workspaceWindows.ts'
import type { OfficeSnapshot } from '../src/shared/types.ts'

const snap = (name: string) => ({ name }) as unknown as OfficeSnapshot
const nameOf = (s: OfficeSnapshot) => (s as unknown as { name: string }).name

function setup() {
  const state = { target: 'self' as 'self' | string }
  const sent: [string, unknown][] = []
  const calls: [string, string, unknown[]][] = []
  const src = createPetSource({
    target: () => state.target,
    localSnapshot: () => snap('내 PC'),
    call: async (id, method, args) => {
      calls.push([id, method, args])
      return method === 'snapshot' ? snap(`상대 ${id}`) : true
    },
    sendToPet: (channel, payload) => sent.push([channel, payload]),
  })
  return { state, sent, calls, src }
}
const tick = () => new Promise((r) => setImmediate(r))

test('이 PC를 볼 때는 이 PC 스냅샷, 다른 PC로 바꾸면 그 PC 스냅샷을 받아 비서 창에 보낸다', async () => {
  const { state, sent, calls, src } = setup()
  assert.equal(nameOf(src.snapshot()), '내 PC')
  state.target = 'ws1'
  src.onSwitch()
  await tick()
  assert.deepEqual(calls, [['ws1', 'snapshot', []]])
  assert.equal(nameOf(src.snapshot()), '상대 ws1')
  assert.deepEqual(sent.map(([c, p]) => [c, nameOf(p as OfficeSnapshot)]), [['office:onSnapshot', '상대 ws1']])
  // 돌아오면 이 PC 것을 다시 보낸다
  state.target = 'self'
  src.onSwitch()
  assert.equal(nameOf(src.snapshot()), '내 PC')
  assert.equal(nameOf(sent.at(-1)![1] as OfficeSnapshot), '내 PC')
})

test('받는 사이 다른 PC로 옮겨 가면 늦게 온 스냅샷은 버린다', async () => {
  const { state, sent, src } = setup()
  state.target = 'ws1'
  src.onSwitch()
  state.target = 'ws2'
  await tick()
  assert.equal(sent.some(([, p]) => nameOf(p as OfficeSnapshot) === '상대 ws1'), false)
  assert.equal(nameOf(src.snapshot()), '내 PC', 'ws2 스냅샷이 오기 전에 ws1 것을 보여 주지 않는다')
})

test('상대 PC 이벤트: 보는 PC 것만 비서 창에 — 다른 PC·이 PC를 볼 때 온 것은 무시', () => {
  const { state, sent, src } = setup()
  state.target = 'ws1'
  src.onMessage('ws1', { type: 'event', name: 'snapshot', data: snap('새 상대') })
  src.onMessage('ws1', { type: 'event', name: 'chat', data: { id: 1 } })
  src.onMessage('ws2', { type: 'event', name: 'snapshot', data: snap('남의 PC') })
  src.onMessage('ws1', { type: 'event', name: 'log', data: {} })
  src.onMessage('ws1', { type: 'event', name: '모르는 이벤트', data: {} })
  assert.deepEqual(sent.map(([c]) => c), ['office:onSnapshot', 'office:onChat', 'office:onLog'])
  assert.equal(nameOf(src.snapshot()), '새 상대')
  state.target = 'self'
  src.onMessage('ws1', { type: 'event', name: 'snapshot', data: snap('무시') })
  assert.equal(sent.length, 3)
})

test('결재·질문 같은 호출은 보는 PC로 간다', async () => {
  const { state, calls, src } = setup()
  state.target = 'ws1'
  assert.equal(src.isRemote(), true)
  await src.call('decide', ['a1', true])
  assert.deepEqual(calls.at(-1), ['ws1', 'decide', ['a1', true]])
})

test('보는 PC가 바뀔 때마다 허브가 알려 준다 (전환·이 PC 창 띄움·원격 창 닫힘)', () => {
  const seen: string[] = []
  const mk = (): HubWindow => {
    let visible = false
    return { senderId: 1, show: () => (visible = true), hide: () => (visible = false), focus() {}, isDestroyed: () => false, isVisible: () => visible, getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }), setBounds() {}, send() {}, destroy() {} }
  }
  const local = mk()
  let onClosed = () => {}
  const deps: HubDeps = {
    local: () => local,
    showLocal: () => local.show(),
    create: (_id, _p, closed) => ((onClosed = closed), mk()),
    onCurrent: (t) => seen.push(t),
  }
  const hub = createWindowHub(deps)
  hub.switchTo('ws1')
  hub.switchTo('ws1')
  hub.localShown()
  hub.switchTo('ws1')
  onClosed()
  assert.deepEqual(seen, ['ws1', 'self', 'ws1', 'self'])
})
