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
  for (const f of [2, 3, 4, 5]) assert.equal(roomOf(20, f).annexes, undefined, `${f}층에는 없다`)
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
  for (const a of ANNEX_ROOMS) for (const c of [...roomCellsOf(a), ...corridorCellsOf(a)]) assert.ok(isInside(room, c.gx, c.gy), `${a.id} (${c.gx},${c.gy})`)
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
  for (const a of ANNEX_ROOMS) {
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
