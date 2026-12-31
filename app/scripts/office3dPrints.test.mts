// 방 본뜨기: 담고 놓기·값·저장 확인
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkDoc, docCost, EMPTY_OFFICE_3D, extra3d, roomCost, type BuiltRoom3d, type Office3dDoc } from '../src/shared/office3d.ts'
import { checkPrints, layPrint, PRINT_MAX, priceNow3d, quotePrint, quoteTotal, STARTER_PRINTS, takePrint, type Print3d } from '../src/shared/office3dPrints.ts'

const room: BuiltRoom3d = { id: 'built:a', floor: 1, kind: 'gym', r: [-12, 1, -4, 7] }
const doc: Office3dDoc = {
  ...EMPTY_OFFICE_3D,
  rooms: [room],
  items: [
    { uid: '1', itemId: 'd3-golf', floor: 1, x: -10, z: 3.25, rot: 1 },
    { uid: '2', itemId: 'd3-golf', floor: 1, x: -6, z: 5, rot: 0 },
    { uid: '3', itemId: 'd3-luckyCat', floor: 1, x: -5, z: 2, rot: 0 },
    { uid: '4', itemId: 'd3-golf', floor: 2, x: -6, z: 5, rot: 0 },
    { uid: '5', itemId: 'd3-pouf', floor: 1, x: 3, z: 5, rot: 0 },
  ],
  base: { 'built:a/punch0': 'off', 'built:a/yoga0': { x: -8, z: 4, rot: 2 }, 'built:b/pot0': 'off' },
  names: { 'built:a': '새벽 운동방' },
  grades: { 'built:a': 2 },
  owned: { 'd3-golf': 3, 'd3-luckyCat': 1, 'd3-pouf': 1 },
}
const print = takePrint(room, 1, room.id, doc, 'print:1', '새벽 운동방')!
let seq = 0
const newId = () => `n${seq++}`
const quote = (p: Print3d, left: Record<string, number> = {}, over = {}) => quotePrint(p, { leftOf: (id) => left[id] ?? 0, hasFinish: () => false, level: 30, tier: 4, isFree: false, ...over })

test('그 방 안의 것만 담고, 단계는 담지 않는다', () => {
  assert.deepEqual([print.kind, print.size, print.items.map((i) => i.itemId)], ['gym', [8, 6], ['d3-golf', 'd3-golf', 'd3-luckyCat']])
  assert.deepEqual(print.items[0], { itemId: 'd3-golf', x: 2, z: 2.25, rot: 1 })
  assert.deepEqual(print.base, { punch0: 'off', yoga0: { x: 4, z: 3, rot: 2 } })
  assert.ok(!JSON.stringify(print).includes('grade'))
  // 업무 방은 자리 없이 가구만
  const work = takePrint({ kind: 'work', r: room.r }, 1, 't0', doc, 'print:2', '개발팀')!
  assert.deepEqual([work.kind, work.base], ['free', undefined])
  assert.equal(takePrint({ kind: 'lobby', r: [0, 0, 20, 6] }, 1, 'lobby', doc, 'x', ''), null)
})

test('같은 자리에 놓으면 처음 방과 같은 모습이다', () => {
  const laid = layPrint(print, 1, room.r, [0, 1, 2], newId, false)
  assert.deepEqual(laid.room, { ...room, id: laid.room.id })
  assert.deepEqual(laid.items.map(({ uid: _, ...i }) => i), doc.items.slice(0, 3).map(({ uid: _, ...i }) => i))
  assert.deepEqual(laid.base, { [`${laid.room.id}/punch0`]: 'off', [`${laid.room.id}/yoga0`]: { x: -8, z: 4, rot: 2 } })
})

test('본떠 놓은 값은 하나씩 지어 산 값과 같다', () => {
  for (const p of [print, ...STARTER_PRINTS]) {
    const q = quote(p)
    const laid = layPrint(p, 1, [0, 0, ...p.size], [...q.have, ...q.need], newId, false)
    const oneByOne = docCost({ rooms: [laid.room], land: 0, grades: {} }) + laid.items.reduce((a, i) => a + extra3d(i.itemId)!.price, 0)
    assert.equal(quoteTotal(q), oneByOne, p.id)
    assert.equal(q.room, roomCost(laid.room))
  }
})

test('가진 것부터 쓰고, 살 수 없는 선물은 가진 만큼만 놓는다', () => {
  const q = quote(print, { 'd3-golf': 1 })
  assert.deepEqual([q.have, q.need, q.locked, q.needCost], [[0], [1], [2], extra3d('d3-golf')!.price])
  assert.deepEqual(quote(print, { 'd3-luckyCat': 1 }).have, [2])
  // 문 앞이라 못 놓는 것은 값도 치르지 않는다
  assert.deepEqual(quote(print, {}, { out: [0, 2] }).need, [1])
  assert.equal(quote(print, {}, { isFree: true }).room, 0)
  assert.equal(priceNow3d('d3-goldTree', 30, 3), null)
  assert.equal(priceNow3d('d3-goldTree', 30, 4), extra3d('d3-goldTree')!.price)
})

test('보관함은 이상한 것을 거르고, 열두 개까지만 받는다', () => {
  assert.deepEqual(checkPrints([print]), [print])
  assert.deepEqual(checkPrints([...STARTER_PRINTS]), [...STARTER_PRINTS])
  const many = (n: number) => Array.from({ length: n }, (_, i) => ({ ...print, id: `print:${i}` }))
  assert.equal(checkPrints(many(PRINT_MAX))?.length, PRINT_MAX)
  assert.equal(checkPrints(many(PRINT_MAX + 1)), null)
  for (const bad of [{ size: [2, 6] }, { size: [8, 15] }, { kind: 'boss' }, { items: [{ itemId: '없는 것', x: 1, z: 1, rot: 0 }] }, { items: [{ itemId: 'd3-golf', x: 9, z: 1, rot: 0 }] }, { items: [{ itemId: 'd3-yard-oak', x: 1, z: 1, rot: 0 }] }]) assert.equal(checkPrints([{ ...print, ...bad }]), null, JSON.stringify(bad))
})

test('옛 화면이 보관함을 빼고 보내도 지워지지 않는다', () => {
  const prev = { ...doc, prints: [print], tastes: { a: ['nap', 'book'] as const } }
  const { prints: _p, tastes: _t, ...old } = prev
  const got = checkDoc(old, prev, { owned: {} })
  assert.deepEqual([got?.prints, got?.tastes], [prev.prints, prev.tastes])
  assert.deepEqual(checkDoc({ ...prev, prints: [] }, prev, { owned: {} })?.prints, [])
  assert.equal(checkDoc({ ...prev, prints: [{}] }, prev, { owned: {} }), null)
})
