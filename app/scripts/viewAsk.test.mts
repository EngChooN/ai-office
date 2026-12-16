// 다른 PC의 '화면 보기' 요청: 창 안에서 묻는 동안의 보류·해제·중복 방지 (main/remote/viewAsk.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
import { ViewAsk } from '../src/main/remote/viewAsk.ts'

const tick = () => new Promise((r) => setImmediate(r))

function setup() {
  const pending = new Set<string>()
  const notified: string[] = []
  const decided: [string, boolean][] = []
  const boxes: { id: string; answer(ok: boolean): void; fail(): void }[] = []
  const asks = new ViewAsk({
    isPending: (id) => pending.has(id),
    notify: (s) => notified.push(s.id),
    ask: (s) => new Promise<boolean>((resolve, reject) => boxes.push({ id: s.id, answer: resolve, fail: () => reject(new Error('no box')) })),
    decide: (id, ok) => {
      pending.delete(id)
      decided.push([id, ok])
    },
  })
  const request = (id: string) => {
    pending.add(id)
    asks.request({ id, label: id })
  }
  return { asks, pending, notified, decided, boxes, request }
}

test('평소엔 요청마다 알림과 네이티브 상자를 띄우고 답을 적는다', async () => {
  const s = setup()
  s.request('a')
  s.request('b')
  assert.deepEqual([s.notified, s.boxes.map((b) => b.id)], [['a', 'b'], ['a', 'b']])
  s.boxes[0].answer(true)
  s.boxes[1].answer(false)
  await tick()
  assert.deepEqual(s.decided, [['a', true], ['b', false]])
})

test('보류 중엔 알림만 — 풀면 아직 정하지 않은 요청만 그때 묻는다', async () => {
  const s = setup()
  s.asks.hold(true)
  s.request('a')
  s.request('b')
  assert.deepEqual([s.notified, s.boxes.length], [['a', 'b'], 0])
  s.pending.delete('a') // 창 안에서 정했다
  s.asks.hold(false)
  s.asks.hold(false) // 되풀이해도 상자는 하나
  assert.deepEqual(s.boxes.map((b) => b.id), ['b'])
  s.boxes[0].answer(true)
  await tick()
  assert.deepEqual(s.decided, [['b', true]])
})

test('상자가 떠 있는 중 창 안에서 정하면 상자의 답은 버린다', async () => {
  const s = setup()
  s.request('a')
  s.asks.hold(true)
  s.pending.delete('a')
  s.boxes[0].answer(false)
  await tick()
  assert.deepEqual(s.decided, [])
})

test('상자가 떠 있는 중 보류했다 풀어도 상자를 또 띄우지 않고, 그 답은 그대로 쓴다', async () => {
  const s = setup()
  s.request('a')
  s.asks.hold(true)
  s.asks.hold(false)
  assert.equal(s.boxes.length, 1)
  s.boxes[0].answer(true)
  await tick()
  assert.deepEqual(s.decided, [['a', true]])
})

test('옛 상자의 답이 그 뒤 새로 온 같은 PC의 요청에 붙지 않는다', async () => {
  const s = setup()
  s.request('a')
  s.asks.hold(true)
  s.pending.delete('a')
  s.request('a')
  s.boxes[0].answer(true)
  await tick()
  assert.deepEqual(s.decided, [])
  s.asks.hold(false)
  assert.equal(s.boxes.length, 2)
  s.boxes[1].answer(false)
  await tick()
  assert.deepEqual(s.decided, [['a', false]])
})

test('상자를 못 띄워도 요청을 잃지 않는다 — 보류가 풀릴 때 다시 묻는다', async () => {
  const s = setup()
  s.request('a')
  s.boxes[0].fail()
  await tick()
  assert.deepEqual(s.decided, [])
  s.asks.hold(false)
  assert.equal(s.boxes.length, 2)
})

test('상자가 묻는 중인 요청만 isBoxOpen — 못 띄웠거나 끝났으면 창 안에서 묻게 false', async () => {
  const s = setup()
  s.asks.hold(true)
  s.request('a')
  assert.equal(s.asks.isBoxOpen('a'), false, '보류 중 새 요청은 창 안에서 묻는다')
  s.asks.hold(false)
  s.asks.hold(true)
  assert.equal(s.asks.isBoxOpen('a'), true, '이미 뜬 상자는 다시 보류해도 그대로다')
  s.boxes[0].fail()
  await tick()
  assert.equal(s.asks.isBoxOpen('a'), false)
  s.asks.hold(false)
  s.boxes[1].answer(false)
  await tick()
  assert.equal(s.asks.isBoxOpen('a'), false)
  assert.equal(s.asks.isBoxOpen('없는 요청'), false)
})
