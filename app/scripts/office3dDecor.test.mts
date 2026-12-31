// 3D 사무실 꾸미기 규칙: 방 짓기·놓기·별·저장 확인
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHOP_ITEMS, isGridFurniture } from '../src/shared/economy.ts'
import { checkDoc, cleanRoomName, docCost, EMPTY_OFFICE_3D, EXTRAS_3D, GRADE_PRICE, LAND_EDGES, LAND_PRICES, ROOM_NAME_MAX, roomCost, type BuiltRoom3d, type Office3dDoc } from '../src/shared/office3d.ts'
import officeWords from '../src/shared/i18n/dict/office3d.ts'
import { buildFloors } from '../src/shared/officeLevel.ts'
import { applyDoc, baseKey, checkResize, checkRoom, checkSpot, countStars, fameOf, holdsAbove, isShown, lostGrades, rectOf, roomKey, starsOf, zoneAt } from '../src/renderer/map/office3d/build3d.ts'
import { catOf, modelRefOf, wantOf } from '../src/renderer/map/office3d/catalog3d.ts'
import { makeNav } from '../src/renderer/map/office3d/nav3d.ts'
import { isTheme, planOffice, type Rect } from '../src/renderer/map/office3d/plan3d.ts'

const office = (level: number, teamCount = 1) => {
  const teams = Array.from({ length: teamCount }, (_, i) => ({ id: `t${i}`, kind: 'hired' as const, floor: 1 }))
  const staff = teams.flatMap((team, i) => [0, 1, 2].map((k) => ({ id: `s${i}${k}`, teamId: team.id })))
  return planOffice(level, buildFloors(level, staff, teams, []))
}
const withDoc = (over: Partial<Office3dDoc>): Office3dDoc => ({ ...EMPTY_OFFICE_3D, ...over })
const built = (r: Rect, over: Partial<BuiltRoom3d> = {}): BuiltRoom3d => ({ id: 'built:a', floor: 1, kind: 'lounge', r: [...r] as BuiltRoom3d['r'], ...over })

test('배치 가구에는 모두 3D 모형이 이어져 있다', () => {
  const missing = [...SHOP_ITEMS.filter((i) => isGridFurniture(i.id)).map((i) => i.id), ...EXTRAS_3D.map((e) => e.id)].filter((id) => !modelRefOf(id))
  assert.deepEqual(missing, [])
})

test('3D 물건마다 이름이 있고 번호가 겹치지 않는다', () => {
  assert.equal(new Set(EXTRAS_3D.map((e) => e.id)).size, EXTRAS_3D.length)
  assert.deepEqual(EXTRAS_3D.filter((e) => !(`d3.item.${e.model}` in officeWords)).map((e) => e.model), [])
  assert.equal(catOf('monstera'), 'plant')
})

test('복도나 로비에 붙은 빈 땅에만 방을 짓는다', () => {
  const p = office(1)
  // Lv.1 로비는 x −5~4, z −1~7
  const got = checkRoom(p, 1, [-9, 1, -5, 5])
  assert.ok('door' in got && got.door.side === 'v' && got.door.at === -5, JSON.stringify(got))
  assert.deepEqual(checkRoom(p, 1, [-9, 1, -7, 5]), { no: 'small' })
  assert.deepEqual(checkRoom(p, 1, [-9, 9, -6, 13]), { no: 'hall' })
  assert.deepEqual(checkRoom(p, 1, [-7, 1, -3, 5]), { no: 'room' })
  assert.deepEqual(checkRoom(p, 1, [-3, 7, 2, 11]), { no: 'gate' })
  assert.deepEqual(checkRoom(p, 1, [-12, 1, -5, 5]), { no: 'out' })
  const wide = applyDoc(p, { rooms: [], land: 1 }).plan
  assert.ok('door' in checkRoom(wide, 1, [-12, 1, -5, 5]))
})

test('지은 방은 배치에 얹히고, 회사가 커져 겹치면 숨는다', () => {
  const room = built([-9, 1, -5, 5])
  const small = applyDoc(office(1), withDoc({ rooms: [room] }))
  assert.equal(small.hidden.length, 0)
  const r = small.plan.floors[0].rooms.find((q) => q.id === room.id)
  assert.ok(r?.isBuilt && r.door)
  assert.equal(zoneAt(small.plan.floors[0], -8, 3), room.id)
  const big = applyDoc(office(20, 3), withDoc({ rooms: [built([6, 0, 10, 4])] }))
  assert.equal(big.hidden.length, 1)
})

test('지은 방까지 걸어갈 수 있다', () => {
  const { plan } = applyDoc(office(1), withDoc({ rooms: [built([-9, 1, -5, 5])] }))
  const entry = [-1.5, -0.5, 0.5].map((q) => `h${plan.gate[0] + q},${plan.gate[1]}`)
  assert.ok(makeNav(plan.floors[0], [], entry).route([-0.5, 13], [-7, 3]))
  const can = makeNav(plan.floors[0], [], entry).reach([-0.5, 13])
  assert.ok(can([-7, 3]))
})

test('위층 방은 아래층 위에만 짓고, 받치는 방은 알 수 있다', () => {
  const p = office(12, 3)
  assert.ok(p.floors.length > 1)
  const west = p.floors[0].foot[0][0]
  assert.deepEqual(checkRoom(p, 2, [west - 4, -10, west, -5]), { no: 'below' })
  assert.equal(holdsAbove(p, 1, p.floors[0].foot[0]), true)
})

test('놓을 자리: 벽·문·겹침·정문 길', () => {
  const p = office(1)
  const lobby = [-2, 4] as const
  const spot = (x: number, z: number, floor = 1, blocks: { r: Rect; isFlat: boolean }[] = []) => checkSpot(p, floor, rectOf(x, z, 0, [1, 1]), false, blocks)
  assert.equal(spot(...lobby), null)
  assert.equal(spot(-4.8, 4), 'wall')
  assert.equal(spot(-0.5, 6.4), 'door')
  assert.equal(spot(-2, 4, 1, [{ r: [-2, 4, -1, 5], isFlat: false }]), 'hit')
  assert.equal(spot(-2, 4, 1, [{ r: [-2, 4, -1, 5], isFlat: true }]), null)
  assert.equal(spot(-2, 4, 0), 'yard')
  assert.equal(spot(-0.5, 10, 0), 'gate')
  assert.equal(spot(-7, 5, 0), null)
  assert.equal(spot(-40, 5, 0), 'out')
  assert.equal(isShown(p, { floor: 1, x: -2, z: 4 }), true)
  assert.equal(isShown(p, { floor: 0, x: -2, z: 4 }), false)
})

test('방 별은 기본·식물·조명·쉬는 자리·마감으로 채우고 평판이 오른다', () => {
  const p = office(5)
  const lounge = p.floors[0].rooms.find((r) => r.kind === 'lounge')!
  assert.equal(countStars(starsOf(1, lounge, EMPTY_OFFICE_3D, wantOf)), 3)
  const at = { uid: 'a', itemId: 'floor-lamp', floor: 1, x: lounge.r[0] + 1, z: lounge.r[1] + 1, rot: 0 as const }
  const full = withDoc({ items: [at], surfaces: { [roomKey(1, lounge)]: { wall: 'wall-cream' } } })
  assert.equal(countStars(starsOf(1, lounge, full, wantOf)), 5)
  const bare = withDoc({ base: { [baseKey(roomKey(1, lounge), 'tree0')]: 'off' } })
  assert.equal(starsOf(1, lounge, bare, wantOf).plant, false)
  assert.ok(fameOf(p, full, wantOf).stars > fameOf(p, EMPTY_OFFICE_3D, wantOf).stars)
})

test('저장: 안 산 물건·겹친 방·없는 물건은 받지 않고, 산 개수는 메인 값을 쓴다', () => {
  const shop = { owned: { monstera: 1, 'wall-cream': 1 } }
  const item = (uid: string, itemId = 'monstera') => ({ uid, itemId, floor: 1, x: 1, z: 1, rot: 0 as const })
  const prev = withDoc({ owned: { 'd3-pouf': 1 }, today: { day: '2026-12-29', got: ['gift'] }, founded: '2026-01-02' })
  assert.ok(checkDoc(withDoc({ items: [item('a')] }), prev, shop))
  assert.equal(checkDoc(withDoc({ items: [item('a'), item('b')] }), prev, shop), null)
  assert.equal(checkDoc(withDoc({ items: [item('a', 'nope')] }), prev, shop), null)
  assert.equal(checkDoc(withDoc({ items: [{ ...item('a'), x: 1.1 }] }), prev, shop), null)
  assert.equal(checkDoc(withDoc({ rooms: [built([0, 0, 4, 4]), built([3, 3, 7, 7], { id: 'built:b' })] }), prev, shop), null)
  assert.equal(checkDoc(withDoc({ surfaces: { boss: { wall: 'wall-gold' } } }), prev, shop), null)
  assert.ok(checkDoc(withDoc({ surfaces: { boss: { wall: 'wall-cream' } } }), prev, shop))
  const kept = checkDoc(withDoc({ owned: { 'd3-pouf': 99 }, today: undefined, founded: '1999-01-01', items: [item('a', 'd3-pouf')] }), prev, shop)
  assert.deepEqual([kept?.owned, kept?.today, kept?.founded], [prev.owned, prev.today, prev.founded])
})

test('방 값은 칸 수만큼이고, 허물면 그대로 돌아온다', () => {
  const room = built([0, 0, 4, 5])
  assert.equal(roomCost(room), 20 * 1_200_000)
  assert.equal(docCost({ rooms: [room], land: 2, grades: { lounge: 3, boss: 2 } }), roomCost(room) + LAND_PRICES[0] + LAND_PRICES[1] + GRADE_PRICE[2] * 2 + GRADE_PRICE[3])
  assert.equal(docCost(EMPTY_OFFICE_3D), 0)
})

test('층마다 있는 회의실은 따로 꾸민다', () => {
  const p = office(12, 3)
  const [one, two] = [1, 2].map((n) => p.floors[n - 1].rooms.find((r) => r.id === 'meet')!)
  assert.ok(one && two)
  assert.notEqual(roomKey(1, one), roomKey(2, two))
  assert.equal(zoneAt(p.floors[1], two.r[0] + 1, two.r[1] + 1), roomKey(2, two))
  const doc = withDoc({ surfaces: { [roomKey(2, two)]: { wall: 'wall-cream' } }, base: { [baseKey(roomKey(2, two), 'floorLamp0')]: 'off' } })
  assert.deepEqual([starsOf(1, one, doc, wantOf), starsOf(2, two, doc, wantOf)].map((s) => [s.finish, s.light]), [[false, true], [true, false]])
})

test('땅은 정원·주차장·별관 순으로 서쪽이 넓어지고, 방은 그 안쪽에만 짓는다', () => {
  for (const level of [1, 7, 20])
    for (const land of [1, 2, 3] as const) {
      const { plan } = applyDoc(office(level), { rooms: [], land })
      assert.equal(plan.lot[0], LAND_EDGES[land - 1])
      const [x, z] = [LAND_EDGES[land - 1] + 3, 9]
      assert.equal(checkSpot(plan, 0, rectOf(x, z, 0, [1, 1]), false, []), null)
      assert.deepEqual(checkRoom(plan, 1, [-32, 1, -28, 5]), { no: 'out' })
    }
})

test('방 단계와 넓힌 땅은 평판을 올리고, 없어진 방의 단계는 찾아낸다', () => {
  const p = office(5)
  const base = fameOf(p, EMPTY_OFFICE_3D, wantOf).stars
  assert.equal(fameOf(p, withDoc({ grades: { lounge: 2 } }), wantOf).stars, base + 2)
  assert.equal(fameOf(p, withDoc({ grades: { lounge: 3 }, land: 3 }), wantOf).stars, base + 5 + 15)
  assert.deepEqual(lostGrades(p, withDoc({ grades: { lounge: 2, 'work:gone': 2 } })), ['work:gone'])
  // 자리가 겹쳐 안 보일 뿐인 지은 방은 없어진 것이 아니다
  assert.deepEqual(lostGrades(p, withDoc({ rooms: [built([6, 0, 10, 4])], grades: { 'built:a': 2 } })), [])
})

test('저장: 방 단계와 땅은 아는 값만 받고, 옛 화면이 빼고 보내면 그대로 둔다', () => {
  const shop = { owned: {} }
  const prev = withDoc({ grades: { lounge: 2 } })
  assert.equal(checkDoc({ ...prev, grades: { lounge: 4 } }, prev, shop), null)
  assert.equal(checkDoc({ ...prev, land: 4 }, prev, shop), null)
  const { grades: _, ...old } = prev
  assert.deepEqual(checkDoc(old, prev, shop)?.grades, { lounge: 2 })
})

test('빈칸이 섞인 방 자리는 받지 않는다', () => {
  const holes = [1, 2, 3, 4] as unknown as BuiltRoom3d['r']
  delete (holes as unknown as number[])[1]
  assert.equal(checkDoc(withDoc({ rooms: [built([0, 0, 4, 4], { r: holes })] }), EMPTY_OFFICE_3D, { owned: {} }), null)
})

test('지은 방은 크기를 바꿀 수 있고, 겹치거나 떨어지거나 위층을 받치던 칸은 뺄 수 없다', () => {
  const room = built([-9, 1, -5, 5])
  const { plan } = applyDoc(office(1), withDoc({ rooms: [room] }))
  // 자기 자신과는 겹친다고 보지 않는다
  assert.ok('door' in checkResize(plan, 1, room.id, [-9, 0, -5, 6]))
  assert.deepEqual(checkResize(plan, 1, room.id, [-9, 1, -3, 5]), { no: 'room' })
  assert.deepEqual(checkResize(plan, 1, room.id, [-9, 1, -6, 5]), { no: 'hall' })
  assert.deepEqual(checkResize(plan, 1, room.id, [-7, 1, -5, 5]), { no: 'small' })
  assert.deepEqual(checkResize(plan, 1, '없는 방', [-9, 1, -5, 5]), { no: 'out' })
  // 위층 방이 딛고 있으면 줄일 수 없다
  const two = applyDoc(office(8), withDoc({ rooms: [built([-12, -1, -5, 6]), built([-12, -1, -6, 4], { id: 'built:b', floor: 2 })] }))
  assert.equal(two.hidden.length, 0)
  assert.deepEqual(checkResize(two.plan, 1, 'built:a', [-9, -1, -5, 6]), { no: 'above' })
  assert.ok('door' in checkResize(two.plan, 1, 'built:a', [-12, -1, -5, 5]))
})

test('위층마다 그 층만의 방이 있고, 같은 층별 방이 되풀이되지 않는다', () => {
  for (const level of [8, 12, 14, 18, 20]) {
    const p = office(level, 3)
    const kinds = p.floors.slice(1).map((f) => f.rooms.filter((r) => r.id.startsWith('theme')).map((r) => r.kind))
    for (const list of kinds) assert.equal(list.length, 2, `Lv.${level} ${JSON.stringify(kinds)}`)
    assert.equal(new Set(kinds.flat()).size, kinds.flat().length, `Lv.${level} ${JSON.stringify(kinds)}`)
    for (const f of p.floors.slice(1)) assert.ok(f.rooms.filter((r) => r.kind === 'lounge').length <= 1)
  }
  assert.ok(isTheme('gym') && !isTheme('lounge'))
})

test('층별 방 자리에 먼저 지은 방이 있으면 지은 방을 남긴다', () => {
  const p = office(8)
  const theme = p.floors[1].rooms.find((r) => r.id === 'theme')
  assert.ok(theme)
  const [a, b] = theme.r
  const { plan, hidden } = applyDoc(p, withDoc({ rooms: [built([a, b, a + 4, b + 4], { floor: 2 })] }))
  assert.equal(hidden.length, 0)
  assert.ok(plan.floors[1].rooms.some((r) => r.id === 'built:a'))
  assert.ok(!plan.floors[1].rooms.some((r) => r.id === 'theme'))
  // 원래 배치는 그대로다
  assert.ok(p.floors[1].rooms.some((r) => r.id === 'theme'))
})

test('방 이름: 다듬어 저장하고, 비우면 지우고, 옛 화면이 빼고 보내면 그대로 둔다', () => {
  assert.equal(cleanRoomName('  새벽\n운동방 '), '새벽 운동방')
  assert.equal([...cleanRoomName('🏋️'.repeat(30))].length <= ROOM_NAME_MAX, true)
  const has = (over: object) => checkDoc({ ...EMPTY_OFFICE_3D, ...over }, EMPTY_OFFICE_3D, {})
  assert.deepEqual(has({ names: { lobby: ' 우리 로비 ', meet: '   ' } })?.names, { lobby: '우리 로비' })
  assert.equal(has({ names: { lobby: 3 } }), null)
  assert.equal(has({ names: [] }), null)
  const named = withDoc({ names: { lobby: '우리 로비' } })
  assert.deepEqual(checkDoc({ ...EMPTY_OFFICE_3D }, named, {})?.names, { lobby: '우리 로비' })
  assert.equal(checkDoc({ ...EMPTY_OFFICE_3D, names: {} }, named, {})?.names, undefined)
  assert.equal(docCost(named), docCost(EMPTY_OFFICE_3D))
})
