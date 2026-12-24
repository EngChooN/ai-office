// 방 브라우저 차례: 한 번에 한 명·온 순서·대표가 만지는 동안·맡김·멈춤·닫기, 서로 기다리다 멈추지 않기
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RoomTurn, type Wait } from '../src/main/browserLive/roomTurn.ts'

function setup(holdIdleMs?: number) {
  const released: string[] = []
  const asking = new Set<string>()
  const turn = new RoomTurn({ released: (id) => void released.push(id), changed() {}, isAsking: (id) => asking.has(id) }, holdIdleMs)
  const log: string[] = []
  const ask = (id: string, signal = new AbortController().signal) => turn.wait(id, signal).then((r: Wait) => (log.push(`${id}:${r}`), r))
  const flush = () => new Promise((r) => setImmediate(r))
  return { turn, released, asking, log, ask, flush }
}

test('한 번에 한 명, 온 순서대로. 넘겨받은 직원은 화면이 바뀌었을 수 있다고 듣는다', async () => {
  const { turn, released, log, ask, flush } = setup()
  // 차례를 받은 것만으로는 화면을 본 것이 아니다 — 몇 번을 물어도 볼 때까지 막힌다
  assert.deepEqual([await ask('a'), await ask('a'), turn.needs('a')], ['turn', 'turn', true])
  turn.saw('a')
  assert.deepEqual([await ask('a'), turn.needs('a'), turn.needs('b')], ['free', false, true])
  log.length = 1
  void ask('b')
  void ask('c')
  void ask('b')
  await flush()
  assert.deepEqual([turn.holder, turn.waiting, log.length], ['a', ['b', 'c'], 1])
  turn.leave('a')
  await flush()
  // 한꺼번에 부른 도구는 함께 풀린다
  assert.deepEqual([turn.holder, turn.waiting, released, log.slice(1)], ['b', ['c'], ['a'], ['b:turn', 'b:turn']])
  turn.release('b')
  await flush()
  assert.equal(turn.holder, 'c')
  // 놓았다가 비어 있을 때 다시 잡아도, 그사이 남이 만졌으면 다시 보게 한다
  turn.leave('c')
  assert.equal(await ask('b'), 'turn')
  turn.saw('b')
  turn.release('b')
  assert.equal(await ask('b'), 'free')
})

test('대표가 만지면 모두 기다리고, 손을 떼면 쥐고 있던 직원부터 이어 간다', async () => {
  const { turn, log, ask, flush } = setup()
  await ask('a')
  turn.saw('a')
  void ask('b')
  turn.pause()
  turn.userChanged()
  assert.equal(turn.needs('a'), true)
  void ask('a')
  await flush()
  assert.deepEqual(log, ['a:turn'])
  turn.resume()
  await flush()
  assert.deepEqual([turn.holder, turn.waiting, log.at(-1)], ['a', ['b'], 'a:turn'])
  // 돌려받을 때 기다리고 있지 않았어도 다음에 부르면 다시 보게 한다
  turn.pause()
  turn.userChanged()
  turn.resume()
  assert.equal(turn.needs('a'), true)
  assert.equal(await ask('a'), 'turn')
  assert.equal(turn.needs('a'), true)
  turn.saw('a')
  assert.equal(turn.needs('a'), false)
  // 내려 보기만 했으면 다시 보게 하지 않는다
  turn.pause()
  const same = ask('a')
  turn.resume()
  assert.equal(await same, 'free')
  // 대표가 조작하는 사이 끝난 직원의 차례는 돌려준 뒤 다음 직원에게
  turn.pause()
  turn.leave('a')
  await flush()
  assert.equal(turn.holder, null)
  turn.resume()
  await flush()
  assert.deepEqual([turn.holder, log.at(-1)], ['b', 'b:turn'])
})

test('처음부터 대표가 조작 중이면 기다렸다가 돌려받은 순서대로', async () => {
  const { turn, log, ask, flush } = setup()
  turn.pause()
  turn.userChanged()
  void ask('b')
  void ask('a')
  await flush()
  assert.deepEqual([turn.holder, turn.waiting], [null, ['b', 'a']])
  turn.resume()
  await flush()
  assert.deepEqual([turn.holder, log], ['b', ['b:turn']])
})

test('기다리다 멈추면 줄에서 빠지고, 떠난 직원은 남은 기다림도 거둔다', async () => {
  const { turn, log, ask, flush } = setup()
  await ask('a')
  const stop = new AbortController()
  void ask('b', stop.signal)
  void ask('c')
  void ask('d')
  stop.abort()
  turn.leave('c')
  await flush()
  assert.deepEqual([turn.waiting, log.slice(1)], [['d'], ['b:cancelled', 'c:cancelled']])
  turn.leave('a')
  await flush()
  assert.equal(turn.holder, 'd')
  assert.equal(await turn.wait('b', stop.signal), 'cancelled')
})

test('닫으면 모두 풀리고, 기다리지 않던 직원은 나중에 알릴 수 있게 돌려준다', async () => {
  const { turn, released, log, ask, flush } = setup()
  await ask('a')
  void ask('b')
  assert.deepEqual(turn.close(), ['a'])
  await flush()
  assert.deepEqual([turn.holder, turn.waiting, released, log.at(-1)], [null, [], ['a'], 'b:closed'])
  assert.equal(await ask('c'), 'turn')
})

test('쥔 채 오래 안 쓰면 기다리는 직원에게 넘긴다. 결재를 기다리는 중이면 넘기지 않는다', async () => {
  const { turn, asking, ask } = setup(40)
  const until = async (ms: number) => new Promise((r) => setTimeout(r, ms))
  await ask('a')
  asking.add('a')
  void ask('b')
  await until(150)
  assert.equal(turn.holder, 'a')
  asking.delete('a')
  const beat = setInterval(() => turn.touch(), 5)
  await until(150)
  assert.equal(turn.holder, 'a')
  clearInterval(beat)
  await until(150)
  assert.equal(turn.holder, 'b')
  // 기다리는 직원이 없으면 그대로 쥐고 있다
  await until(120)
  assert.equal(turn.holder, 'b')
})
