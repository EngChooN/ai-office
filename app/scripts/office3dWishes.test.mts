// 3D 사무실의 직원 소원·친한 사이·색 지도·선물 가구 규칙
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_OFFICE_3D, EXTRAS_3D, type Office3dDoc } from '../src/shared/office3d.ts'
import { bondsOf, friendsOf } from '../src/shared/office3dBonds.ts'
import { dropOf } from '../src/shared/office3dEvents.ts'
import { fillWishes, wishOrder, WISH_KINDS, WISH_MAX, withWishDone } from '../src/shared/office3dWishes.ts'
import { buildFloors } from '../src/shared/officeLevel.ts'
import { roomKey } from '../src/renderer/map/office3d/build3d.ts'
import { heatOf } from '../src/renderer/map/office3d/heat3d.ts'
import { planOffice } from '../src/renderer/map/office3d/plan3d.ts'
import { isWishMet } from '../src/renderer/map/office3d/wish3d.ts'

const IDS = ['a', 'b', 'c', 'd', 'e']
const never = () => false

test('소원은 하루에 한 번 세 개까지 채워지고, 들어준 소원은 다시 빌지 않는다', () => {
  const first = fillWishes(EMPTY_OFFICE_3D, IDS, '2026-12-30', never)
  assert.equal(first.wishes?.open.length, WISH_MAX)
  assert.equal(new Set(first.wishes?.open.map((w) => w.id)).size, WISH_MAX)
  const wish = first.wishes!.open[0]
  assert.equal(wish.kind, wishOrder(wish.id)[0])
  const done = withWishDone(first, wish.id)
  assert.deepEqual([done.wishes?.open.length, done.wishes?.done[wish.id]], [WISH_MAX - 1, [wish.kind]])
  // 같은 날은 채우지 않고 문서도 그대로다
  assert.equal(fillWishes(done, IDS, '2026-12-30', never), done)
  let doc: Office3dDoc = done
  for (let i = 1; i < 60; i++) {
    doc = fillWishes(doc, IDS, `day${i}`, never)
    for (const w of doc.wishes!.open) {
      assert.ok(!doc.wishes!.done[w.id]?.includes(w.kind))
      doc = withWishDone(doc, w.id)
    }
  }
  assert.ok(IDS.every((id) => doc.wishes!.done[id].length === WISH_KINDS.length))
})

test('이미 이뤄진 것은 빌지 않고, 떠난 직원의 소원은 사라진다', () => {
  assert.equal(fillWishes(EMPTY_OFFICE_3D, IDS, 'x', () => true).wishes?.open.length, 0)
  const doc = fillWishes(EMPTY_OFFICE_3D, IDS, 'x', never)
  const gone = doc.wishes!.open[0].id
  const next = fillWishes(doc, IDS.filter((id) => id !== gone), 'x', never)
  assert.ok(!next.wishes!.open.some((w) => w.id === gone))
  assert.equal(fillWishes(EMPTY_OFFICE_3D, [], 'x', never), EMPTY_OFFICE_3D)
})

const teams = [{ id: 't', name: 't', color: '#000', leadId: null, kind: 'hired' as const, floor: 1 }]
const staffOf = (id: string, over = {}) => ({ id, teamId: 't', status: 'idle', approvals: [], ...over }) as never
const planWith = (staff: never[]) => planOffice(3, buildFloors(3, staff, teams as never, []))

test('소원은 실제로 꾸민 모습으로 이뤄진다', () => {
  const plan = planWith([staffOf('a')])
  const room = plan.floors[0].rooms.find((r) => r.staffIds.includes('a'))!
  const [x, z] = [(room.r[0] + room.r[2]) / 2, (room.r[1] + room.r[3]) / 2]
  const put = (itemId: string, floor = 1, at = [x, z]): Office3dDoc => ({ ...EMPTY_OFFICE_3D, items: [{ uid: 'u', itemId, floor, x: at[0], z: at[1], rot: 0 }] })
  const isMet = (kind: (typeof WISH_KINDS)[number], doc: Office3dDoc, gear = {}) => isWishMet({ id: 'a', kind }, plan, doc, gear)
  assert.deepEqual([isMet('light', EMPTY_OFFICE_3D), isMet('light', put('d3-moonLamp'))], [false, true])
  assert.deepEqual([isMet('fun', EMPTY_OFFICE_3D), isMet('fun', put('d3-golf'))], [false, true])
  assert.deepEqual([isMet('present', put('d3-golf')), isMet('present', put('d3-luckyCat'))], [false, true])
  assert.deepEqual([isMet('desk', EMPTY_OFFICE_3D), isMet('desk', EMPTY_OFFICE_3D, { a: { desk: 'desk-white' } })], [false, true])
  assert.deepEqual([isMet('finish', EMPTY_OFFICE_3D), isMet('finish', { ...EMPTY_OFFICE_3D, surfaces: { [roomKey(1, room)]: { wall: 'wall-x' } } })], [false, true])
  assert.deepEqual([isMet('yard', EMPTY_OFFICE_3D), isMet('yard', put('d3-yard-bench', 0, [plan.lot[0] + 2, plan.lot[3] - 1]))], [false, true])
  // 다른 층에 둔 것은 우리 방 것이 아니다
  assert.equal(isMet('fun', put('d3-golf', 2)), false)
})

test('함께 회의하고 일을 나눠 맡으면 친해진다', () => {
  const meeting = { participantIds: ['a', 'b', 'gone'] }
  assert.deepEqual(bondsOf(IDS, [], [meeting]), [])
  assert.deepEqual(bondsOf(IDS, [], [meeting, meeting]).map((x) => [x.a, x.b, x.level]), [['a', 'b', 1]])
  assert.equal(bondsOf(IDS, [], Array(4).fill(meeting))[0].level, 2)
  const tasks = [{ id: '1', assigneeId: 'c' }, { id: '2', parentId: '1', assigneeId: 'd' }, { id: '3', parentId: '1', assigneeId: 'd' }, { id: '4', parentId: '1', assigneeId: 'c' }]
  const bonds = bondsOf(IDS, tasks, [])
  assert.deepEqual(bonds.map((x) => [x.a, x.b]), [['c', 'd']])
  assert.equal(friendsOf(bonds).get('d')?.get('c'), 1)
})

test('색 지도는 방마다 실제 값을 더하고, 값이 있으면 빈 방과 색이 다르다', () => {
  const staff = [staffOf('a', { status: 'working' }), staffOf('b', { status: 'waiting' }), staffOf('c')]
  const { floors } = planWith(staff)
  const of = (mode: 'busy' | 'ask' | 'cost', costs = new Map<string, number>()) => heatOf(mode, floors, { staff, awaiting: new Set(['c']), costs })
  assert.equal(of('busy').floors[0].total, 1)
  assert.equal(of('ask').floors[0].total, 2)
  assert.deepEqual([of('cost').most, of('cost').floors[0].rooms[0].step], [0, 0])
  assert.equal(of('cost', new Map([['a', 0.01]])).floors[0].rooms[0].step, 4)
})

test('손님과 택배는 가끔 팔지 않는 가구를 주고, 없는 것부터 준다', () => {
  const owned: Record<string, number> = {}
  let guest = 0
  let parcel = 0
  for (let i = 0; i < 600; i++) {
    const a = dropOf('gift', `d${i}`, 0, owned)
    const b = dropOf('parcel', `d${i}`, 0, owned)
    if (a) guest++
    if (b) parcel++
    for (const id of [a, b]) if (id) {
      const e = EXTRAS_3D.find((x) => x.id === id)!
      assert.equal(e.from, id === a ? 'guest' : 'parcel')
      const isAll = EXTRAS_3D.filter((x) => x.from === e.from).every((x) => owned[x.id])
      assert.ok(isAll || !owned[id])
      owned[id] = (owned[id] ?? 0) + 1
    }
  }
  assert.ok(guest > 100 && guest < 200, String(guest))
  assert.ok(parcel > 340 && parcel < 460, String(parcel))
  assert.ok(EXTRAS_3D.filter((e) => e.from === 'guest' || e.from === 'parcel').every((e) => owned[e.id]))
  assert.equal(dropOf('tour', 'd1', 0, {}), null)
})
