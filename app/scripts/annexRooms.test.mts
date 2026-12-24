// 1층 밖에 붙는 레벨업 방 (shared/iso/annex.ts, 12-14 나안): 레벨마다 방이 생기고, 좌표는 사무실 좌표 그대로(음수), 통로는 비우고, 자리 수는 사무실 안만

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_SHOP, type ShopState } from '../src/shared/economy.ts'
import type { GridItem } from '../src/shared/iso/furniture.ts'
import { ANNEX_ROOMS, corridorCellsOf, passageCellsOf, roomCellsOf } from '../src/shared/iso/annex.ts'
import { isInside } from '../src/shared/iso/grid.ts'
import { roomOf } from '../src/shared/iso/levels.ts'
import { canPlace, fixedTiles, seatCapOf } from '../src/shared/iso/place.ts'
import { edgesOf } from '../src/shared/iso/plan.ts'
import { ZONE_LAYOUTS } from '../src/shared/iso/zoneLayouts.ts'
import { relayoutAnnexItems } from '../src/main/isoMigrate.ts'
import { settleGrid } from '../src/main/shopGrid.ts'

const opened = (level: number) => roomOf(level, 1).annexes ?? []

test('레벨이 오르면 방이 하나씩 생기고 앞 방은 남는다 (Lv.3 휴게실 · Lv.7 탕비실 · Lv.15 카페테리아)', () => {
  assert.deepEqual(opened(2), [])
  assert.deepEqual(opened(3), ['lounge'])
  assert.deepEqual(opened(7), ['lounge', 'kitchen'])
  assert.deepEqual(opened(15), ['lounge', 'kitchen', 'cafeteria'])
  assert.deepEqual(opened(20), ['lounge', 'kitchen', 'cafeteria'])
  // 1층 방은 위층 평면에 없다
  for (const f of [2, 3, 4, 5]) assert.ok(!roomOf(20, f).annexes?.some((id) => ['lounge', 'kitchen', 'cafeteria'].includes(id)), `${f}층에는 1층 방이 없다`)
  // 아직 안 열린 방은 바닥이 없다
  const lv3 = roomOf(3, 1)
  for (const c of roomCellsOf(ANNEX_ROOMS.find((a) => a.id === 'kitchen')!)) assert.ok(!isInside(lv3, c.gx, c.gy))
})

test('사무실 상자는 늘 (0,0)부터 — 방이 붙어도 저장 좌표·회의실·계단 자리가 그대로', () => {
  for (const lv of [6, 7, 15, 20]) {
    const before = fixedTiles(lv, 1).filter((t) => t.kind !== 'passage')
    assert.ok(before.every((t) => t.gx >= 0 && t.gy >= 0), `Lv.${lv}`)
  }
  const r = roomOf(15, 1)
  assert.deepEqual([r.x0, r.y0], [-8, -8])
  // 상자는 방이 없을 때와 같은 칸 크기 (Lv.15 = 24×24)
  assert.deepEqual(r.box, { cols: 24, rows: 24 })
})

test('방·복도 바닥과 벽: 복도는 앞 벽 없이 뒤 벽만, 사무실 벽은 복도 자리와 탕비실 양옆 1칸이 트인다', () => {
  const room = roomOf(20, 1)
  for (const a of ANNEX_ROOMS.filter((r) => r.floor === 1)) for (const c of [...roomCellsOf(a), ...corridorCellsOf(a)]) assert.ok(isInside(room, c.gx, c.gy), `${a.id} (${c.gx},${c.gy})`)
  const walls = new Set(edgesOf(room).filter((e) => e.kind === 'outerWall').map((e) => `${e.side}:${e.gx},${e.gy}`))
  for (const y of [2, 3, 4, 9, 10, 11, 12, 13]) assert.ok(!walls.has(`x-:0,${y}`), `왼쪽 벽 ${y} 트임`)
  for (const y of [0, 1, 5, 8, 14]) assert.ok(walls.has(`x-:0,${y}`), `왼쪽 벽 ${y} 그대로`)
  for (const x of [8, 9, 10]) assert.ok(!walls.has(`y-:${x},0`), `뒤 벽 ${x} 트임`)
  // 휴게실 복도: 뒤(−y) 벽은 서고 앞(+y)은 바닥판 옆면만
  for (const x of [-3, -2, -1]) {
    assert.ok(walls.has(`y-:${x},2`), `복도 뒤 벽 ${x}`)
    assert.ok(edgesOf(room).some((e) => e.gx === x && e.gy === 4 && e.side === 'y+' && e.kind === 'slabSide'))
  }
})

test('구역 가구는 방 안, 통로(복도·입구 안팎 1칸)는 비고 가구를 놓을 수 없다', () => {
  const room = roomOf(20, 1)
  const passage = new Set(fixedTiles(20, 1).filter((t) => t.kind === 'passage').map((t) => `${t.gx},${t.gy}`))
  for (const a of ANNEX_ROOMS.filter((r) => r.floor === 1)) {
    for (const c of passageCellsOf(a)) assert.ok(passage.has(`${c.gx},${c.gy}`), `${a.id} 통로 (${c.gx},${c.gy})`)
    const inRoom = new Set(roomCellsOf(a).map((c) => `${c.gx},${c.gy}`))
    for (const it of ZONE_LAYOUTS[a.id].items) assert.ok(inRoom.has(`${it.gx},${it.gy}`), `${a.id} ${it.itemId} 방 안`)
  }
  const r = canPlace({ level: 20, floor: 1, items: [] }, { itemId: 'plant', gx: -2, gy: 3, rot: 0 })
  assert.deepEqual(r.ok ? null : r.reason, 'fixed_tile')
  assert.ok(isInside(room, -2, 3))
})

test('자리 수는 사무실 안만 센다 — 방·복도 바닥을 더하지 않는다', () => {
  // 방이 붙기 전 사무실 바닥으로 센 값에서 통로 칸만큼만 줄 수 있다 (늘지 않는다)
  assert.equal(seatCapOf(2, 1), 19)
  assert.ok(seatCapOf(18, 1) <= 77 && seatCapOf(18, 1) >= 75, `Lv.18 ${seatCapOf(18, 1)}`)
})

const shopOf = (grid: GridItem[]): ShopState => ({ ...EMPTY_SHOP, schema: 2, owned: { plant: 9, desk: 9 }, grid })

test('settleGrid: 통로를 막은 저장 가구는 서랍이 아니라 가까운 빈칸으로 비킨다', () => {
  const grid: GridItem[] = [
    { uid: 'p1', itemId: 'plant', floor: 1, gx: 0, gy: 3, rot: 0 },
    { uid: 'p2', itemId: 'plant', floor: 1, gx: 6, gy: 6, rot: 0 },
  ]
  const r = settleGrid(shopOf(grid), 20)
  assert.equal(r.removed.length, 0)
  assert.equal(r.moved.length, 1)
  const p1 = r.shop.grid.find((g) => g.uid === 'p1')!
  assert.ok(!fixedTiles(20, 1).some((t) => t.gx === p1.gx && t.gy === p1.gy), `비킨 자리 (${p1.gx},${p1.gy})`)
  assert.ok(Math.abs(p1.gx) + Math.abs(p1.gy - 3) <= 2, '가까운 칸')
  assert.deepEqual(r.shop.grid.find((g) => g.uid === 'p2'), grid[1])
  // 멱등
  const again = settleGrid(r.shop, 20)
  assert.equal(again.moved.length + again.removed.length, 0)
})

test('relayoutAnnexItems: 구역 기본 가구(zone:)를 품목끼리 짝지어 방 안 새 자리로, 남는 건 방 안 빈칸, 빈 자리는 서랍에서', () => {
  const lounge = [
    { uid: 'zone:lounge:0', itemId: 'lv-studio-sofa', floor: 1, gx: 1, gy: 11, rot: 0 },
    { uid: 'zone:lounge:2', itemId: 'lv-studio-sofa', floor: 1, gx: 0, gy: 12, rot: 3 },
  ] as GridItem[]
  const shop = { grid: lounge, owned: { 'lv-studio-sofa': 2, 'zone-low-table': 1 }, placed: [] }
  const out = relayoutAnnexItems(5, shop)
  const want = ZONE_LAYOUTS.lounge.items.map((it) => [it.itemId, it.gx, it.gy, it.rot].join())
  assert.deepEqual(out.map((g) => [g.itemId, g.gx, g.gy, g.rot].join()).sort(), [...want].sort())
  // 서랍이 비면 채우지 않는다
  assert.equal(relayoutAnnexItems(5, { ...shop, owned: { 'lv-studio-sofa': 2 } }).length, 2)
  // 예전 표에만 있던 남는 의자는 방 안으로
  const cafe = [...ZONE_LAYOUTS.cafeteria.items.map((it, i) => ({ uid: `zone:cafeteria:${i}`, floor: 1, ...it, gx: it.gx + 1, gy: it.gy + 25 })), { uid: 'zone:cafeteria:9', itemId: 'lv-bar-stool', floor: 1, gx: 3, gy: 21, rot: 0 }] as GridItem[]
  const moved = relayoutAnnexItems(18, { grid: cafe, owned: {}, placed: [] })
  assert.ok(moved.every((g) => g.gy < 0), JSON.stringify(moved.filter((g) => g.gy >= 0)))
  // Lv.2에는 방이 없어 그대로
  assert.deepEqual(relayoutAnnexItems(2, shop), lounge)
})

// ── 2~5층 밖에 붙는 방 (12-14, 이디자 배치표 annex-floors) ──
const upper = ANNEX_ROOMS.filter((a) => a.floor > 1)

test('2~5층: 층마다 열리는 레벨에 방이 하나씩 생기고 앞 방은 남는다', () => {
  const open = (lv: number, f: number) => roomOf(lv, f).annexes ?? []
  assert.deepEqual(open(5, 2), [])
  assert.deepEqual(open(6, 2), ['lounge:2'])
  assert.deepEqual(open(9, 2), ['lounge:2', 'game'])
  assert.deepEqual(open(12, 2), ['lounge:2', 'game', 'library'])
  assert.deepEqual(open(10, 3), ['lounge:3'])
  assert.deepEqual(open(11, 3), ['lounge:3', 'sleep'])
  assert.deepEqual(open(13, 3), ['lounge:3', 'sleep', 'fitness'])
  assert.deepEqual(open(14, 4), ['cafe'])
  assert.deepEqual(open(18, 5), ['sky'])
  assert.deepEqual(open(20, 5), ['sky', 'ceo'])
  // 상자는 늘 (0,0)부터, 칸 크기는 그대로 (cols·rows = 상자)
  const r = roomOf(20, 5)
  assert.deepEqual([r.x0, r.y0, r.cols, r.rows], [-10, -10, 28, 28])
  assert.equal(r.box, undefined)
})

test('2~5층: 방·복도 바닥이 모든 레벨에서 바닥이고, 복도가 닿는 사무실 벽 3칸과 입구 안팎 통로가 있다', () => {
  for (const a of upper) {
    const z = ZONE_LAYOUTS[a.id]
    for (let lv = z.level; lv <= 20; lv++) {
      const room = roomOf(lv, a.floor)
      for (const c of [...roomCellsOf(a), ...corridorCellsOf(a)]) assert.ok(isInside(room, c.gx, c.gy), `${a.id} Lv.${lv} (${c.gx},${c.gy})`)
      // 복도가 붙는 사무실 쪽 칸(벽 자리)은 사무실 바닥
      for (let v = a.at; v < a.at + 3; v++) {
        const [gx, gy] = a.side === 'x-' ? [0, v] : [v, 0]
        assert.ok(isInside(room, gx, gy), `${a.id} Lv.${lv} 벽 자리 (${gx},${gy})`)
      }
      // 통로는 회의실·계단 같은 고정 칸과 겹치지 않고 모두 passage로 남는다
      const kinds = new Map(fixedTiles(lv, a.floor).map((t) => [`${t.gx},${t.gy}`, t.kind]))
      for (const c of passageCellsOf(a)) if (isInside(room, c.gx, c.gy)) assert.equal(kinds.get(`${c.gx},${c.gy}`), 'passage', `${a.id} Lv.${lv} 통로 (${c.gx},${c.gy})`)
    }
  }
})

test('2~5층: 같은 층 방끼리·복도끼리 겹치지 않고 구역 가구는 모두 방 안 — 열린 순서대로 다 놓인다', () => {
  for (const f of [2, 3, 4, 5]) {
    const rooms = upper.filter((a) => a.floor === f)
    const taken = new Map<string, string>()
    for (const a of rooms) for (const c of [...roomCellsOf(a), ...corridorCellsOf(a)]) {
      const k = `${c.gx},${c.gy}`
      assert.ok(!taken.has(k), `${f}층 ${a.id}·${taken.get(k)} 겹침 ${k}`)
      taken.set(k, a.id)
    }
    let items: GridItem[] = []
    for (const a of [...rooms].sort((x, y) => ZONE_LAYOUTS[x.id].level - ZONE_LAYOUTS[y.id].level)) {
      const z = ZONE_LAYOUTS[a.id]
      const inRoom = new Set(roomCellsOf(a).map((c) => `${c.gx},${c.gy}`))
      for (const it of z.items) {
        assert.ok(inRoom.has(`${it.gx},${it.gy}`), `${a.id} ${it.itemId} 방 안`)
        const r = canPlace({ level: 20, floor: f, items }, it)
        assert.ok(r.ok, `${a.id} ${it.itemId} (${it.gx},${it.gy}) ${r.ok ? '' : r.reason}`)
        items = [...items, { uid: `${a.id}${items.length}`, floor: f, ...it }]
      }
    }
  }
})

test('2~5층: 통로에는 가구를 놓을 수 없다', () => {
  const r = canPlace({ level: 20, floor: 2, items: [] }, { itemId: 'plant', gx: -2, gy: 4, rot: 0 })
  assert.deepEqual(r.ok ? null : r.reason, 'fixed_tile')
  assert.equal(canPlace({ level: 20, floor: 4, items: [] }, { itemId: 'plant', gx: 9, gy: -2, rot: 0 }).ok, false)
})

test('relayoutAnnexItems(위층): 이미 받은 2~5층 구역 가구를 방 안 새 자리로, 1층 가구는 건드리지 않는다', () => {
  const old = [{ uid: 'zone:game:0', itemId: 'lv-pingpong', floor: 2, gx: 1, gy: 15, rot: 0 }, { uid: 'zone:lounge:0', itemId: 'lv-studio-sofa', floor: 1, gx: 1, gy: 11, rot: 0 }] as GridItem[]
  const out = relayoutAnnexItems(9, { grid: old, owned: {}, placed: [] }, ZONE_LAYOUTS, upper)
  const pp = out.find((g) => g.uid === 'zone:game:0')!
  assert.deepEqual([pp.gx, pp.gy, pp.floor], [-9, 10, 2])
  assert.deepEqual(out.find((g) => g.uid === 'zone:lounge:0'), old[1])
})

// ── 카페테리아 벤치 (12-14 대표 지적): 긴 탁자 벤치에 앉고, 따로 두던 바 의자는 표에서 빼고 저장분은 서랍으로 ──
import { DatabaseSync } from 'node:sqlite'
import { grantedCounts } from '../src/shared/economy.ts'
import { spotsOf, specOf } from '../src/shared/iso/furniture.ts'
import { ANNEX_PASSAGE_KEY, CAFETERIA_BENCH_KEY, CAFETERIA_STOOLS_1214, drawerAnnexPassage, drawerCafeteriaStools, grantedZones, levelGrantKey, runLevelGrants, ZONE_RELAYOUT_ANNEX_KEY, ZONE_RELAYOUT_ANNEX_UPPER_KEY, ZONE_RELAYOUT_69_KEY, zoneGrantKey } from '../src/main/isoMigrate.ts'

test('긴 탁자: 뒤 벤치 4자리는 화면 쪽(↙), 앞 벤치 3자리는 탁자 쪽(↗)을 보고 다리를 탁자 밑에 넣는다. 카페테리아 표에는 바 의자가 없다', () => {
  assert.equal(specOf('lv-long-table').kind, 'seat')
  const spots = spotsOf({ itemId: 'lv-long-table', gx: 6, gy: -6, rot: 0 })
  assert.deepEqual(spots.map((s) => [s.gx, s.gy, s.face, s.use, s.isInside].join()), [
    ...[6, 7, 8, 9].map((x) => `${x},-6,0,sit,true`),
    ...[6, 7, 8].map((x) => `${x},-5,2,sit,true`),
  ])
  // 앞 벤치만 다리를 탁자 밑으로 넣는다(엉덩이 아래를 잘라 그림)
  assert.deepEqual(spots.map((s) => !!s.isLegsUnder), [false, false, false, false, true, true, true])
  assert.ok(!ZONE_LAYOUTS.cafeteria.items.some((it) => it.itemId === 'lv-bar-stool'))
  // 바 의자 표에서 빼도 벤치 칸은 방 안이다
  const cells = new Set(roomCellsOf(ANNEX_ROOMS.find((a) => a.id === 'cafeteria')!).map((c) => `${c.gx},${c.gy}`))
  for (const s of spots) assert.ok(cells.has(`${s.gx},${s.gy}`), `${s.gx},${s.gy}`)
})

test('drawerCafeteriaStools: 예전 자리 그대로인 구역 바 의자만 서랍으로, 옮긴 의자·직접 산 의자는 그대로', () => {
  const auto = CAFETERIA_STOOLS_1214.map((p, i) => ({ uid: `zone:cafeteria:${i + 1}`, floor: 1, ...p })) as GridItem[]
  const moved = { ...auto[0], gx: 3, gy: -8 }
  const bought = { uid: 'u1', itemId: 'lv-bar-stool', floor: 1, gx: 7, gy: -7, rot: 0 } as GridItem
  const table = { uid: 'zone:cafeteria:0', itemId: 'lv-long-table', floor: 1, gx: 6, gy: -6, rot: 0 } as GridItem
  assert.deepEqual(drawerCafeteriaStools([table, moved, ...auto.slice(1), bought]), [table, moved, bought])
})

test('runLevelGrants: 카페테리아를 받은 저장분의 바 의자는 한 번만 서랍으로 — 개수는 그대로, 다시 켜도 반복 없음', () => {
  const run = (grid: GridItem[], doneKeys: string[]) => {
    const db = new DatabaseSync(':memory:')
    db.exec('CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT)')
    const shop: ShopState = { ...EMPTY_SHOP, schema: 2, owned: { 'lv-long-table': 1, 'lv-bar-stool': 6, 'lv-salad-bar': 1 }, grid }
    db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?)").run(JSON.stringify(shop))
    for (let lv = 1; lv <= 18; lv++) db.prepare('INSERT INTO setting (key, value) VALUES (?, ?)').run(levelGrantKey(lv), '{}')
    for (const z of ['lounge', 'kitchen', 'cafeteria', 'lounge:2', 'game', 'library', 'lounge:3', 'sleep', 'fitness', 'cafe', 'sky']) db.prepare('INSERT INTO setting (key, value) VALUES (?, ?)').run(zoneGrantKey(z), '{}')
    for (const k of doneKeys) db.prepare('INSERT INTO setting (key, value) VALUES (?, ?)').run(k, '{}')
    return { db, next: runLevelGrants(db, 18) }
  }
  const stools = (g: GridItem[]) => g.filter((x) => x.itemId === 'lv-bar-stool')
  // ① 방 옮기기를 이미 한 저장분: 방 안 예전 자리의 의자 6개
  const inRoom = [
    { uid: 'zone:cafeteria:0', itemId: 'lv-long-table', floor: 1, gx: 6, gy: -6, rot: 0 },
    ...CAFETERIA_STOOLS_1214.map((p, i) => ({ uid: `zone:cafeteria:${i + 1}`, floor: 1, ...p })),
    { uid: 'zone:cafeteria:7', itemId: 'lv-salad-bar', floor: 1, gx: 11, gy: -6, rot: 0 },
  ] as GridItem[]
  const a = run(inRoom, [ZONE_RELAYOUT_69_KEY, ZONE_RELAYOUT_ANNEX_KEY, ZONE_RELAYOUT_ANNEX_UPPER_KEY])
  assert.equal(stools(a.next!.grid).length, 0)
  assert.equal(a.next!.owned['lv-bar-stool'], 6)
  assert.ok(a.db.prepare('SELECT 1 FROM setting WHERE key = ?').get(CAFETERIA_BENCH_KEY))
  assert.equal(runLevelGrants(a.db, 18), null)
  // 업적 셈: 예전에 받은 바 의자 6개는 여전히 무료 지급분
  assert.ok(grantedZones(a.db).includes('cafeteria-stools'))
  assert.equal(grantedCounts([], grantedZones(a.db))['lv-bar-stool'], 3 + 6)
  // ② 방 옮기기 전 저장분(사무실 안 예전 자리): 같은 번에 방으로 옮겨진 뒤 의자는 방 안 빈칸에 흩어지지 않고 서랍으로
  const old = [
    { uid: 'zone:cafeteria:0', itemId: 'lv-long-table', floor: 1, gx: 1, gy: 19, rot: 0 },
    ...[1, 2, 3, 4].map((x, i) => ({ uid: `zone:cafeteria:${i + 1}`, itemId: 'lv-bar-stool', floor: 1, gx: x, gy: 18, rot: 0 })),
    ...[19, 20].map((y, i) => ({ uid: `zone:cafeteria:${i + 5}`, itemId: 'lv-bar-stool', floor: 1, gx: 0, gy: y, rot: 3 })),
    { uid: 'zone:cafeteria:7', itemId: 'lv-salad-bar', floor: 1, gx: 6, gy: 19, rot: 0 },
  ] as GridItem[]
  const b = run(old, [ZONE_RELAYOUT_69_KEY, ZONE_RELAYOUT_ANNEX_UPPER_KEY])
  assert.deepEqual(stools(b.next!.grid), [])
  const table = b.next!.grid.find((g) => g.itemId === 'lv-long-table')!
  assert.deepEqual([table.gx, table.gy], [6, -6])
  // ③ 대표가 옮긴 의자는 그대로
  const c = run([...inRoom.slice(0, 1), { ...inRoom[1], gx: 3, gy: -8 }, ...inRoom.slice(2)], [ZONE_RELAYOUT_69_KEY, ZONE_RELAYOUT_ANNEX_KEY, ZONE_RELAYOUT_ANNEX_UPPER_KEY])
  assert.deepEqual(stools(c.next!.grid).map((g) => [g.gx, g.gy]), [[3, -8]])
  // ④ 아직 카페테리아가 없던 저장분은 지급분 키를 남기지 않는다
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT)')
  db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?)").run(JSON.stringify({ ...EMPTY_SHOP, schema: 2 }))
  runLevelGrants(db, 10)
  assert.ok(!grantedZones(db).includes('cafeteria-stools'))
})

// 열린 방은 그 방 가구가 항상 방 안에 놓여 있어야 한다 (12-14 대표 지적 — 방이 비어 보임)
const roomShop = (db: DatabaseSync): ShopState => JSON.parse((db.prepare("SELECT value FROM setting WHERE key = 'shop'").get() as { value: string }).value)
const roomsFilled = (shop: ShopState, level: number) => {
  const empty: string[] = []
  for (const a of ANNEX_ROOMS) {
    const z = ZONE_LAYOUTS[a.id]
    if (!z || z.level > level) continue
    const cells = new Set(roomCellsOf(a).map((c) => `${c.gx},${c.gy}`))
    const inside = shop.grid.filter((g) => g.uid.startsWith(`zone:${a.id}:`) && g.floor === a.floor && cells.has(`${g.gx},${g.gy}`)).length
    if (inside < z.items.length) empty.push(`${a.id} ${inside}/${z.items.length}`)
  }
  return empty
}
const newDb = (shop: ShopState) => {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT)')
  db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?)").run(JSON.stringify({ ...shop, schema: 2 }))
  return db
}

test('새 사무실: 레벨이 한 칸씩 오를 때마다 열린 방(1~5층)에 가구가 다 놓인다', () => {
  const db = newDb(EMPTY_SHOP)
  for (let lv = 1; lv <= 20; lv++) {
    runLevelGrants(db, lv)
    assert.deepEqual(roomsFilled(roomShop(db), lv), [], `Lv.${lv}`)
  }
})

test('기존 사무실: 구역은 이미 받았고 옮기기 키가 없는 저장분(앱을 다시 켜기 전)은 켤 때 한 번에 방 안으로 채워진다', () => {
  const db = newDb(EMPTY_SHOP)
  runLevelGrants(db, 20)
  // 방 안 가구를 예전 자리(사무실 안)로 되돌리고 옮기기 키를 지운 저장분을 흉내 낸다
  const shop = roomShop(db)
  const old = shop.grid.map((g) => (g.uid.startsWith('zone:') ? { ...g, gx: 1, gy: 1 + Number(g.uid.split(':').pop()) } : g))
  db.prepare("UPDATE setting SET value = ? WHERE key = 'shop'").run(JSON.stringify({ ...shop, grid: old }))
  db.prepare("DELETE FROM setting WHERE key LIKE 'zonerelayout:annex%'").run()
  assert.notDeepEqual(roomsFilled(roomShop(db), 20), [])
  runLevelGrants(db, 20)
  assert.deepEqual(roomsFilled(roomShop(db), 20), [])
  // 한 번만 — 다시 돌려도 대표가 옮긴 가구는 그대로
  const after = roomShop(db)
  const moved = after.grid.map((g, i) => (i === after.grid.findIndex((x) => x.uid.startsWith('zone:sky:')) ? { ...g, gx: g.gx + 1 } : g))
  db.prepare("UPDATE setting SET value = ? WHERE key = 'shop'").run(JSON.stringify({ ...after, grid: moved }))
  runLevelGrants(db, 20)
  assert.deepEqual(roomShop(db).grid, moved)
})

test('drawerAnnexPassage: 열린 방 길목(복도·입구 안팎)에 걸친 가구만 서랍으로, 아직 안 열린 방 길목·다른 층은 그대로', () => {
  const at = (uid: string, itemId: string, floor: number, gx: number, gy: number) => ({ uid, itemId, floor, gx, gy, rot: 0 }) as GridItem
  // 탕비실(Lv.7, 1층 왼쪽 벽 10~12, 없앤 벽 9·13) 입구 안쪽 첫 줄 · 카페(Lv.14, 4층 뒤 벽 8~10) 입구 안쪽 첫 줄
  const plant = at('p', 'prop-plant', 1, 0, 10)
  const lamp = at('l', 'prop-lamp', 1, 0, 13)
  const statue = at('s', 'statue', 4, 10, 0)
  const away = at('a', 'prop-plant', 1, 5, 5)
  const otherFloor = at('o', 'prop-plant', 2, 0, 10)
  assert.deepEqual(drawerAnnexPassage(18, [plant, lamp, statue, away, otherFloor]), [away, otherFloor])
  // Lv.5면 탕비실·카페가 아직 없다 — 그 자리 가구는 그대로
  assert.deepEqual(drawerAnnexPassage(5, [plant, lamp, away]), [plant, lamp, away])
})

test('runLevelGrants: 방 옮기기를 마친 저장분도 길목 가구를 한 번 서랍으로 보내고, 그때 못 놓은 방 가구를 다시 놓는다', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT)')
  const plant = { uid: 'p', itemId: 'prop-plant', floor: 1, gx: 0, gy: 11, rot: 0 } as GridItem
  const shop: ShopState = { ...EMPTY_SHOP, schema: 2, owned: { 'prop-plant': 1, 'lv-fridge': 1 }, grid: [plant] }
  db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?)").run(JSON.stringify(shop))
  for (let lv = 1; lv <= 7; lv++) db.prepare('INSERT INTO setting (key, value) VALUES (?, ?)').run(levelGrantKey(lv), '{}')
  for (const z of ['lounge', 'kitchen', 'lounge:2']) db.prepare('INSERT INTO setting (key, value) VALUES (?, ?)').run(zoneGrantKey(z), '{}')
  for (const k of [ZONE_RELAYOUT_69_KEY, ZONE_RELAYOUT_ANNEX_KEY, ZONE_RELAYOUT_ANNEX_UPPER_KEY, CAFETERIA_BENCH_KEY]) db.prepare('INSERT INTO setting (key, value) VALUES (?, ?)').run(k, '{}')
  const next = runLevelGrants(db, 7)!
  assert.ok(!next.grid.some((g) => g.uid === 'p'))
  assert.equal(next.owned['prop-plant'], 1)
  // 서랍에 있던 냉장고가 탕비실 자리로
  assert.ok(next.grid.some((g) => g.itemId === 'lv-fridge' && g.gx === -8 && g.gy === 8))
  assert.ok(db.prepare('SELECT 1 FROM setting WHERE key = ?').get(ANNEX_PASSAGE_KEY))
  assert.equal(runLevelGrants(db, 7), null)
})
