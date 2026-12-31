import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deskAct, DESK_MENU, GEAR_ACTS, heldFor, pickAct, REST_MENU, restAct, STAND_MENU, type Act } from '../src/renderer/map/office3d/acts3d.ts'
import { SHOP_ITEMS } from '../src/shared/economy.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { freshLine, GEAR_LINES, murmurAt, MURMURS, TALKS, TURNS } from '../src/shared/office3dTalk.ts'

const K = { motionAt: () => ({}) }
const has = (key: string) => assert.ok(key in DICT, `${key} 문구가 없다`)
const doing = (k: Act, t: number, d = 4) => ({ k, t, d, n: 0, q: 0, side: 1 })

test('이야기와 혼잣말은 적힌 수만큼 문구가 있다', () => {
  for (const [kind, { count, lines }] of Object.entries(TALKS)) for (let n = 0; n < count; n++) for (const turn of TURNS.slice(0, lines)) has(`d3.talk.${kind}.${n}.${turn}`)
  for (const [kind, count] of Object.entries(MURMURS)) for (let n = 0; n < count; n++) has(`d3.talk.me.${kind}.${n}`)
})

test('파는 책상·의자마다 어울리는 몸짓과 혼잣말이 있다', () => {
  const gear = SHOP_ITEMS.filter((i) => i.category === 'desk' || i.category === 'chair')
  assert.equal(gear.length, 32)
  for (const { id } of gear) {
    assert.ok(GEAR_ACTS[id]?.length, `${id} 몸짓이 없다`)
    for (let n = 0; n < GEAR_LINES; n++) has(`d3.talk.gear.${id}.${n}`)
    has(`item.${id}.name`)
    has(`item.${id}.desc`)
  }
})

test('모든 몸짓의 자세는 숫자이고, 끊기지 않는다', () => {
  const acts = new Set<Act>([...DESK_MENU.map((q) => q[0]), ...Object.values(GEAR_ACTS).flat(), 'press'])
  for (const k of acts)
    for (const isSeated of [true, false])
      for (let t = k === 'stretch' ? -0.5 : 0; t < 4.5; t += 0.05) {
        const { pose, turn = 0, tip = 0, hop = 0 } = deskAct(doing(k, t), 0.05, { K, isSeated, screens: 3 })
        for (const v of [...Object.values(pose), turn, tip, hop]) assert.ok(Number.isFinite(v), `${k} ${t}`)
        assert.ok(hop >= 0 && Math.abs(tip) < 0.2)
      }
  for (const [k] of STAND_MENU) for (let t = 0; t < 8; t += 0.1) for (const v of Object.values(restAct(doing(k, t, 8), { K, isSeated: false }))) assert.ok(Number.isFinite(v), k)
})

test('같은 몸짓을 이어서 고르지 않고, 앉은 채로 춤추지 않는다', () => {
  for (let i = 0; i < 300; i++) {
    assert.notEqual(pickAct(DESK_MENU, 'type')[0], 'type')
    assert.notEqual(pickAct(REST_MENU, 'gaze')[0], 'dance')
  }
  assert.equal(heldFor('phone'), 'phone')
  assert.equal(heldFor('type'), null)
})

test('빙글 도는 의자는 한 바퀴를 채운다', () => {
  const at = (t: number) => deskAct(doing('spin', t), 0.05, { K, isSeated: true, screens: 1 }).turn ?? 0
  assert.ok(at(1.6) > 2 && at(3.19) > 6.2)
  assert.equal(at(3.5), 0)
})

test('시각에 맞는 혼잣말', () => {
  assert.deepEqual([3, 8, 12, 15, 18, 22].map(murmurAt), ['night', 'morning', 'lunch', null, 'evening', 'night'])
})

test('최근에 한 말은 다시 고르지 않는다', () => {
  for (const count of [1, 2, 3, 8, 20]) {
    const recent: number[] = []
    const said = Array.from({ length: 200 }, () => freshLine(count, recent))
    const gap = Math.floor(count * 0.6)
    said.forEach((n, i) => {
      assert.ok(n >= 0 && n < count)
      assert.ok(!said.slice(Math.max(0, i - gap), i).includes(n), `${count}가지 중 ${n}이 되풀이됐다`)
    })
  }
})
