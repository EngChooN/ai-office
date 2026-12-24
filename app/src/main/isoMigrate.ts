// 칸 배치로 옮기기 (docs/specs/office-iso-tech.md 3절 + 10절 대표님 확정 D3) — 메인 시작 시 한 번, 트랜잭션 하나
// 산 가구는 서랍으로(placed = []), 예전 settings.layout 고정 소품은 prop-* 품목으로 만들어 기본 위치에 grid로 놓는다.
// settings.layout은 지우지 않는다(예전 폰 화면만 읽음). electron을 쓰지 않아 scripts/isoMigrate.test.mts가 그대로 돌린다

import type { DatabaseSync } from 'node:sqlite'
import { drawerCount, EMPTY_SHOP, isGridFurniture, LEVEL_GRANTS, type ShopState } from '../shared/economy.ts'
import { cellsOf, FURNITURE, type GridItem, type GridPose, type Rot } from '../shared/iso/furniture.ts'
import { boxOf } from '../shared/iso/grid.ts'
import { isoLevelOf, roomOf } from '../shared/iso/levels.ts'
import { canPlace } from '../shared/iso/place.ts'
import { ZONE_LAYOUTS, zoneGrantsById, type ZoneLayout } from '../shared/iso/zoneLayouts.ts'
import { autoSeats } from '../shared/iso/seats.ts'
import { ANNEX_ROOMS, passageCellsOf, roomCellsOf, type AnnexRoom } from '../shared/iso/annex.ts'

export const SHOP_BACKUP_KEY = 'shop.backup.v1'
/** 예전 장면(OfficeScene LEVEL_SPECS)은 10단계 — 소품이 보이던 조건은 이 레벨로 본다 */
const LEGACY_MAX_LEVEL = 10
const LEGACY_PLANT_SPOTS = 8
/** 회사 경험치 → 예전 10단계 레벨 (표는 shared/officeLevel.ts, 개편 안내와 같이 쓴다) */
export { legacyLevelOfXp } from '../shared/officeLevel.ts'
/** 옮긴 소품을 놓아 볼 방향 — r0·r3 두 가지만 (design-final.md, r1·r2는 새로 만들지 않는다) */
const ROTS: readonly Rot[] = [0, 3]

/**
 * 예전 장면에서 그 레벨에 보이던 고정 소품 (settings.layout 키). 조건은 OfficeScene.ts LEVEL_SPECS와 같다:
 * officeGear Lv.3~ · pantry 1 = Lv.2~4, 2 = Lv.5~ · lobby Lv.6~ · gameZone Lv.7~ · aquarium Lv.8~ · rooftop Lv.9~ · campus Lv.10.
 * 화분은 settings.plants + (Lv.8~ 2개), 자리 8개까지. prop-* 규격이 없는 것(냉장고·빈백·카페 탁자 등)은 옮기지 않는다
 */
export function legacyPropKeys(level: number, plants: number): string[] {
  const L = Math.min(LEGACY_MAX_LEVEL, Math.max(1, Math.floor(level) || 1))
  const keys: string[] = []
  if (L >= 3) keys.push('printer', 'cabinets')
  keys.push('trash', 'lamp')
  if (L >= 8) keys.push('aquarium')
  if (L >= 10) keys.push('trophies')
  if (L >= 2 && L <= 4) keys.push('coffeeCorner')
  if (L >= 5) keys.push('kitchen')
  keys.push('cooler', 'sofa')
  if (L >= 7) keys.push('pingpong', 'arcade', 'napPod')
  if (L >= 6) keys.push('reception')
  if (L >= 10) keys.push('lobbyTrophies')
  if (L >= 9) keys.push('bbq')
  if (L >= 10) keys.push('fountain')
  const plantCount = Math.min(LEGACY_PLANT_SPOTS, Math.max(0, Math.floor(plants) || 0) + (L >= 8 ? 2 : 0))
  for (let i = 0; i < plantCount; i++) keys.push(`plant${i}`)
  return keys
}

/** 소품 키 → 품목 id ('plant3' → 'prop-plant') */
export const propItemId = (key: string) => `prop-${key.replace(/^plant\d+$/, 'plant')}`
/** 옮기면서 놓은 소품의 uid — 몇 번 돌려도 같다 */
export const propUid = (key: string) => `legacy:${key}`

/**
 * 놓아 볼 칸 순서: 가장자리부터 안쪽으로, 같은 둘레에서는 앞쪽(gy가 큰 쪽)·왼쪽부터.
 * 뒤쪽 줄은 기본 자리(autoSeats)가 먼저 쓰도록 비워 둔다. 정확한 기본 위치는 시제품을 보고 다시 맞춘다
 */
function candidateCells(cols: number, rows: number) {
  const out: { gx: number; gy: number; ring: number }[] = []
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) out.push({ gx, gy, ring: Math.min(gx, gy, cols - 1 - gx, rows - 1 - gy) })
  return out.sort((a, b) => a.ring - b.ring || b.gy - a.gy || a.gx - b.gx)
}

/**
 * 소품을 기본 위치에 놓는다. 1층부터, 놓기 검사(canPlace — 바닥 밖·고정 칸·겹침·길 막힘)를 통과하는 첫 칸·방향.
 * 어느 층에도 자리가 없으면 놓지 않는다(서랍에 남는다)
 */
export function placeDefaultProps(level: number, keys: readonly string[], existing: readonly GridItem[] = []): GridItem[] {
  const floors = isoLevelOf(level).floors
  const grid = [...existing]
  for (const key of keys) {
    const itemId = propItemId(key)
    if (!FURNITURE[itemId]) continue
    found: for (let floor = 1; floor <= floors; floor++) {
      // 가장자리 순서는 칸 크기 상자 기준 — 1층 돌출부·테라스(야외)는 후보에서 뺀다
      const box = boxOf(roomOf(level, floor))
      for (const c of candidateCells(box.cols, box.rows))
        for (const rot of ROTS)
          if (canPlace({ level, floor, items: grid }, { itemId, gx: c.gx, gy: c.gy, rot }).ok) {
            grid.push({ uid: propUid(key), itemId, floor, gx: c.gx, gy: c.gy, rot })
            break found
          }
    }
  }
  return grid.slice(existing.length)
}

/**
 * 옮긴 상점 상태. 이미 옮겼으면(schema 2) 그대로 돌려준다.
 * 산 가구의 owned는 그대로(placed = []라 모두 서랍 개수로 돌아감), 보이던 소품마다 owned['prop-…'] += 1 하고 기본 위치에 grid로 놓는다
 */
export function migrateShop(shop: ShopState, opts: { level: number; plants: number; legacyLevel?: number }): ShopState {
  if (shop.schema === 2) return shop
  // 소품은 예전 장면(예전 레벨)에 보이던 것, 놓는 방은 새 레벨의 방
  const keys = legacyPropKeys(opts.legacyLevel ?? opts.level, opts.plants)
  const owned = { ...shop.owned }
  for (const key of keys) {
    const id = propItemId(key)
    if (FURNITURE[id]) owned[id] = (owned[id] ?? 0) + 1
  }
  const grid = placeDefaultProps(opts.level, keys, shop.grid ?? [])
  return { ...shop, owned, placed: [], grid: [...(shop.grid ?? []), ...grid], schema: 2 }
}

/**
 * DB에서 옮기기 (트랜잭션 하나). shop.schema가 2가 아닐 때만: 지금 'shop' JSON과 settings.layout을 shop.backup.v1에 보관
 * (이미 있으면 덮어쓰지 않는다 — 가장 처음 것을 지킨다) → 옮긴 shop 저장. 결과 shop을 돌려준다.
 * level은 레벨을 계산하는 쪽(Office.company)이 넘긴다
 */
export function runIsoMigration(db: DatabaseSync, opts: { level: number; legacyLevel?: number }): ShopState {
  db.exec('BEGIN IMMEDIATE')
  try {
    const shopRow = db.prepare("SELECT value FROM setting WHERE key = 'shop'").get() as { value: string } | undefined
    const shop: ShopState = { ...EMPTY_SHOP, ...(shopRow ? (JSON.parse(shopRow.value) as Partial<ShopState>) : {}) }
    if (shop.schema === 2) {
      db.exec('COMMIT')
      return shop
    }
    const settingsRow = db.prepare("SELECT value FROM setting WHERE key = 'settings'").get() as { value: string } | undefined
    const settings = settingsRow ? (JSON.parse(settingsRow.value) as { layout?: unknown; plants?: unknown }) : {}
    const backup = { at: Date.now(), shop: shopRow ? JSON.parse(shopRow.value) : null, layout: settings.layout ?? {} }
    db.prepare('INSERT OR IGNORE INTO setting (key, value) VALUES (?, ?)').run(SHOP_BACKUP_KEY, JSON.stringify(backup))
    // 화분 수 기본값은 types.ts DEFAULT_SETTINGS(3)와 같다
    const next = migrateShop(shop, { level: opts.level, legacyLevel: opts.legacyLevel, plants: typeof settings.plants === 'number' ? settings.plants : 3 })
    db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(next))
    db.exec('COMMIT')
    return next
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

// ── 레벨 기본 지급 (office-iso-levels.md 2-3절) ─────────────
// 도달한 레벨의 기본 지급 가구를 owned에 더한다. 레벨마다 설정 키 levelgrant:{n}을 INSERT OR IGNORE로 남겨 한 번만 준다
// (levelup:{n} 보상과 같은 방식 — 몇 번 켜도, 레벨이 내려갔다 다시 올라도 다시 주지 않는다). 칸 배치로 옮긴 뒤(schema 2)에만 돈다

export const levelGrantKey = (level: number) => `levelgrant:${level}`

/** 기본 지급을 이미 받은 레벨들 (levelgrant:{n} 키) */
export function grantedLevels(db: DatabaseSync): number[] {
  const rows = db.prepare("SELECT key FROM setting WHERE key LIKE 'levelgrant:%'").all() as { key: string }[]
  return rows.map((r) => Number(r.key.slice('levelgrant:'.length))).filter((n) => Number.isInteger(n) && n > 0)
}
export const zoneGrantKey = (zone: string) => `zonegrant:${zone}`

/** 구역 지급을 이미 받은 구역들 (zonegrant:{구역} 키) */
export function grantedZones(db: DatabaseSync): string[] {
  const rows = db.prepare("SELECT key FROM setting WHERE key LIKE 'zonegrant:%'").all() as { key: string }[]
  return rows.map((r) => r.key.slice('zonegrant:'.length)).filter(Boolean)
}

/** 이 레벨에서 지급 대상인 구역: 레벨이 됐고 그 층이 이 레벨에 있다 */
export function zonesOpenAt(level: number, layouts: Readonly<Record<string, ZoneLayout>> = ZONE_LAYOUTS): string[] {
  const floors = isoLevelOf(level).floors
  return Object.entries(layouts).filter(([, z]) => z.level <= level && z.floor <= floors).map(([id]) => id)
}

/** Lv.1 기본 지급 책상·의자를 처음 줄 때 실제로 놓는 uid 앞부분 (기본 자리 auto:와 달리 저장된다) */
export const GRANT_SEAT_PREFIX = 'grant:'
/** 구역 기본 가구의 uid 앞부분 */
export const ZONE_UID_PREFIX = 'zone:'
const GRANT_DESK = 'lv-folding-desk'
const GRANT_CHAIR = 'lv-folding-chair'

/**
 * 기본 지급 책상·의자를 기본 자리(autoSeats) 위치에 놓는다 — 1층, 놓기 검사를 통과하는 곳만, pairs 쌍까지.
 * 기본 자리와 같은 자리라 처음 켰을 때 모습이 바뀌지 않고, 이제 저장된 가구라 꾸미기에서 옮길 수 있다
 */
export function placeGrantSeats(level: number, grid: readonly GridItem[], pairs: number): GridItem[] {
  const autos = autoSeats({ level, floor: 1, items: [...grid] }, pairs)
  return autos.map((a, i) => ({ ...a, uid: `${GRANT_SEAT_PREFIX}${Math.floor(i / 2) + 1}${a.itemId === 'desk' ? 'd' : 'c'}`, itemId: a.itemId === 'desk' ? GRANT_DESK : GRANT_CHAIR }))
}

/** 새로 지급할 레벨들의 가구를 owned에 더한다. Lv.1이 새로 지급되면 책상·의자를 기본 자리 위치에 놓는다 */
export function applyLevelGrants(shop: ShopState, level: number, newly: readonly number[], newlyZones: readonly string[] = [], layouts: Readonly<Record<string, ZoneLayout>> = ZONE_LAYOUTS): ShopState {
  if (!newly.length && !newlyZones.length) return shop
  const owned = { ...shop.owned }
  for (const lv of newly) for (const [id, n] of Object.entries(LEVEL_GRANTS[lv] ?? {})) owned[id] = (owned[id] ?? 0) + n
  const zoneGrants = zoneGrantsById(layouts)
  for (const z of newlyZones) for (const [id, n] of Object.entries(zoneGrants[z] ?? {})) owned[id] = (owned[id] ?? 0) + n
  let grid = shop.grid
  if (newly.includes(1)) {
    const pairs = Math.min(LEVEL_GRANTS[1]?.[GRANT_DESK] ?? 0, LEVEL_GRANTS[1]?.[GRANT_CHAIR] ?? 0)
    grid = [...grid, ...placeGrantSeats(level, grid, pairs)]
  }
  grid = placeZoneItems(level, grid, newlyZones, layouts)
  return { ...shop, owned, grid }
}

/** 새로 지급하는 구역의 기본 가구를 정해 둔 위치에 놓는다. 놓기 검사에 걸리면(사용자 가구가 있거나 평면이 달라 안 맞으면) 그 가구는 서랍에 둔다 */
export function placeZoneItems(level: number, grid: readonly GridItem[], newlyZones: readonly string[], layouts: Readonly<Record<string, ZoneLayout>> = ZONE_LAYOUTS): GridItem[] {
  const out = [...grid]
  for (const [zoneId, z] of Object.entries(layouts)) {
    if (!newlyZones.includes(zoneId) || z.floor > isoLevelOf(level).floors) continue
    z.items.forEach((it, i) => {
      if (!isGridFurniture(it.itemId) || !canPlace({ level, floor: z.floor, items: out }, it).ok) return
      out.push({ uid: `${ZONE_UID_PREFIX}${zoneId}:${i}`, itemId: it.itemId, floor: z.floor, gx: it.gx, gy: it.gy, rot: it.rot })
    })
  }
  return out
}

export const ZONE_RELAYOUT_69_KEY = 'zonerelayout:69'

/** 바닥 +4칸(69절, 12-09)으로 구역 자리가 옮겨진 만큼 [가로, 세로] — 앞쪽 구역은 넓어진 앞줄을 따라 내려간다 */
export const ZONE_SHIFT_69: Readonly<Record<string, readonly [number, number]>> = {
  lounge: [0, 4], kitchen: [0, 4], cafeteria: [0, 4], 'lounge:2': [0, 4], game: [0, 4], library: [0, 4],
  'lounge:3': [2, 4], sleep: [0, 4], fitness: [2, 4], cafe: [2, 4], sky: [2, 4], ceo: [2, 4],
}

/**
 * 69절 바닥 넓히기: 구역 기본 가구(zone:)를 구역마다 통째로 같은 만큼 옮겨 넓어진 구역 바닥에 맞춘다.
 * 구역 가구를 모두 들어낸 뒤 구역 단위로 놓는다 — 하나라도 새 자리에 못 놓는 구역은 예전 자리로, 거기도 막힌 가구는 서랍으로
 */
export function relayoutZoneItems(level: number, grid: readonly GridItem[], shifts = ZONE_SHIFT_69): GridItem[] {
  const zoneOf = (g: GridItem) => (g.uid.startsWith(ZONE_UID_PREFIX) ? g.uid.slice(ZONE_UID_PREFIX.length, g.uid.lastIndexOf(':')) : '')
  const groups = Object.keys(shifts).map((z) => grid.filter((g) => zoneOf(g) === z)).filter((g) => g.length)
  if (!groups.length) return [...grid]
  const out = grid.filter((g) => !(zoneOf(g) in shifts))
  const tryPlace = (items: GridItem[]) => {
    const placed = [...out]
    for (const it of items) {
      if (!canPlace({ level, floor: it.floor, items: placed }, it).ok) return false
      placed.push(it)
    }
    out.push(...items)
    return true
  }
  const stuck: GridItem[] = []
  for (const group of groups) {
    const [dx, dy] = shifts[zoneOf(group[0])]
    if (!tryPlace(group.map((g) => ({ ...g, gx: g.gx + dx, gy: g.gy + dy })))) stuck.push(...group)
  }
  for (const g of stuck) tryPlace([g])
  return out
}

export const ZONE_RELAYOUT_ANNEX_KEY = 'zonerelayout:annex'
/** 2~5층 방도 밖에 붙게 된 12-14 (1층은 위 키로 이미 옮겼다) */
export const ZONE_RELAYOUT_ANNEX_UPPER_KEY = 'zonerelayout:annex-upper'
const isGroundRoom = (a: AnnexRoom) => a.floor === 1
const isUpperRoom = (a: AnnexRoom) => a.floor > 1

/**
 * 밖에 붙는 방(12-14, annex.ts): 이미 받은 휴게실·탕비실·카페테리아 기본 가구(zone:{구역}:…)를 구역 표의 새 자리(방 안)로 옮긴다.
 * 자리마다 같은 품목을 짝짓는다(예전 표는 의자가 더 많았다) — 남는 그 구역 가구는 방 안 빈칸으로, 빈 자리는 서랍에 남은 같은 품목으로 채운다.
 * 놓기 검사를 못 넘는 가구는 그대로 둔다. 아직 안 열린 구역은 지급될 때 새 자리에 놓인다
 */
export function relayoutAnnexItems(level: number, shop: Pick<ShopState, 'grid' | 'owned' | 'placed'>, layouts: Readonly<Record<string, ZoneLayout>> = ZONE_LAYOUTS, rooms: readonly AnnexRoom[] = ANNEX_ROOMS.filter(isGroundRoom)): GridItem[] {
  let out = [...shop.grid]
  const fits = (it: GridItem, ignoreUid?: string) => canPlace({ level, floor: it.floor, items: out }, it, ignoreUid).ok
  const move = (from: GridItem, to: GridItem) => {
    out = out.map((g) => (g === from ? to : g))
  }
  for (const a of rooms) {
    const z = layouts[a.id]
    if (!z || z.level > level) continue
    const prefix = `${ZONE_UID_PREFIX}${a.id}:`
    const mine = out.filter((g) => g.floor === z.floor && g.uid.startsWith(prefix))
    const used = new Set<GridItem>()
    z.items.forEach((slot, i) => {
      const pose = { floor: z.floor, gx: slot.gx, gy: slot.gy, rot: slot.rot, itemId: slot.itemId }
      const old = mine.find((g) => !used.has(g) && g.itemId === slot.itemId)
      if (old) {
        used.add(old)
        const to = { ...old, ...pose }
        if (fits(to, old.uid)) move(old, to)
        return
      }
      // 서랍에 남은 같은 품목으로 빈 자리를 채운다 (꾸미기에서 치웠거나 다른 층으로 옮긴 경우)
      if (drawerCount({ ...EMPTY_SHOP, ...shop, grid: out }, slot.itemId) <= 0) return
      const uid = out.some((g) => g.uid === `${prefix}${i}`) ? `${prefix}${i}-annex` : `${prefix}${i}`
      const it: GridItem = { uid, ...pose }
      if (isGridFurniture(slot.itemId) && fits(it)) out.push(it)
    })
    // 짝이 없는 그 구역 가구(예전 표에만 있던 의자 등)는 방 안 빈칸으로
    const cells = roomCellsOf(a)
    for (const g of mine.filter((x) => !used.has(x))) {
      const spot = cells.flatMap((c) => [0, 3].map((rot) => ({ ...g, gx: c.gx, gy: c.gy, rot: rot as Rot }))).find((to) => fits(to, g.uid))
      if (spot) move(g, spot)
    }
  }
  return out
}

export const ANNEX_PASSAGE_KEY = 'zonerelayout:annex-passage'

/**
 * 밖에 붙는 방 길목(복도 + 입구 안팎 1칸, annex.ts passageCellsOf)에 걸친 가구를 서랍으로 — 방이 생기기 전 그 자리에 놓아 둔 가구 (12-15 대표: "길목 가구만 창고로").
 * 길목이 막히면 방 가구를 놓기 검사(길 막힘)가 막아 방이 빈다. 열린 방(그 레벨에 열리고 그 층이 있는 것)만 본다
 */
export function drawerAnnexPassage(level: number, grid: readonly GridItem[], rooms: readonly AnnexRoom[] = ANNEX_ROOMS): GridItem[] {
  const open = new Set(zonesOpenAt(level))
  const blocked = new Set(rooms.filter((a) => open.has(a.id)).flatMap((a) => passageCellsOf(a).map((c) => `${a.floor}:${c.gx},${c.gy}`)))
  return grid.filter((g) => !cellsOf(g).some((c) => blocked.has(`${g.floor}:${c.gx},${c.gy}`)))
}

export const CAFETERIA_BENCH_KEY = 'zonerelayout:cafeteria-bench'
const stools = (xs: number[], gy: number, rot: Rot) => xs.map((gx) => ({ itemId: 'lv-bar-stool', gx, gy, rot }))
const stoolsY = (gx: number, ys: number[], rot: Rot) => ys.map((gy) => ({ itemId: 'lv-bar-stool', gx, gy, rot }))
/** 벤치에 앉게 되기 전(12-14) 카페테리아 표에 따로 있던 바 의자 6개 자리 (방 안 좌표) */
export const CAFETERIA_STOOLS_1214: readonly GridPose[] = [...stools([6, 7, 8, 9], -7, 0), ...stoolsY(5, [-6, -5], 3)]
/** 바 의자가 자동으로 놓였던 자리 전부 — 방 안(위) + 방 옮기기 전 사무실 안 (69절 전·후, 0.11 표의 앞줄 의자 포함). 방향은 보지 않는다(2방향 정리로 r2 의자가 r0이 됐다) */
const PAST_CAFETERIA_STOOLS: readonly GridPose[] = [
  ...CAFETERIA_STOOLS_1214,
  ...[0, 4].flatMap((dy) => [...stools([1, 2, 3, 4], 14 + dy, 0), ...stoolsY(0, [15 + dy, 16 + dy], 3), ...stools([1, 2, 3, 4], 17 + dy, 2)]),
]
/** 그때 카페테리아를 받은 저장분이 같이 받았던 바 의자 — 업적 셈(grantedCounts)이 산 가구로 치지 않게 zonegrant:{이 이름} 키를 남긴다 */
export const CAFETERIA_STOOLS_GRANT = 'cafeteria-stools'

/**
 * 자동으로 놓였던 카페테리아 바 의자(zone:cafeteria:…, 놓였던 자리 그대로)를 서랍으로 — 대표가 옮긴 의자는 그대로 둔다.
 * 밖에 붙는 방 옮기기(relayoutAnnexItems)보다 먼저 한다 — 같은 번에 옮기면 짝 없는 의자로 방 안 빈칸에 흩어진다
 */
export function drawerCafeteriaStools(grid: readonly GridItem[]): GridItem[] {
  const z = ZONE_LAYOUTS.cafeteria
  const isAuto = (g: GridItem) =>
    g.floor === z.floor && g.uid.startsWith(`${ZONE_UID_PREFIX}cafeteria:`) && PAST_CAFETERIA_STOOLS.some((p) => p.itemId === g.itemId && p.gx === g.gx && p.gy === g.gy)
  return grid.filter((g) => !isAuto(g))
}

/**
 * DB에서 기본 지급 (트랜잭션 하나). 칸 배치로 옮기기 전(schema !== 2)이면 아무것도 안 함.
 * 1~level 중 지급 표가 있는 레벨마다 levelgrant:{n}, 열린 구역마다 zonegrant:{구역} 키를 INSERT OR IGNORE — 새로 들어간 것만 준다. 바뀐 게 있으면 새 상점 상태, 없으면 null
 */
export function runLevelGrants(db: DatabaseSync, level: number): ShopState | null {
  db.exec('BEGIN IMMEDIATE')
  try {
    const row = db.prepare("SELECT value FROM setting WHERE key = 'shop'").get() as { value: string } | undefined
    const shop: ShopState = { ...EMPTY_SHOP, ...(row ? (JSON.parse(row.value) as Partial<ShopState>) : {}) }
    if (shop.schema !== 2) {
      db.exec('COMMIT')
      return null
    }
    const insert = db.prepare('INSERT OR IGNORE INTO setting (key, value) VALUES (?, ?)')
    const at = JSON.stringify({ at: Date.now() })
    const newly: number[] = []
    for (let lv = 1; lv <= level; lv++) if (LEVEL_GRANTS[lv] && insert.run(levelGrantKey(lv), at).changes === 1) newly.push(lv)
    // 구역 지급은 레벨 지급과 따로 — 이미 레벨 지급을 받은 저장분도 새 구역 가구를 받는다
    const newlyZones = zonesOpenAt(level).filter((z) => insert.run(zoneGrantKey(z), at).changes === 1)
    // 69절 바닥 넓히기: 예전 자리에 그대로인 구역 가구를 새 자리로 (한 번만)
    const isRelayout = insert.run(ZONE_RELAYOUT_69_KEY, at).changes === 1
    // 밖에 붙는 방(12-14): 이미 받은 구역 가구를 방 안으로 (한 번만)
    const isAnnexRelayout = insert.run(ZONE_RELAYOUT_ANNEX_KEY, at).changes === 1
    const isUpperRelayout = insert.run(ZONE_RELAYOUT_ANNEX_UPPER_KEY, at).changes === 1
    // 카페테리아 벤치(12-14): 따로 놓였던 바 의자를 서랍으로 (한 번만). 이미 받은 카페테리아였으면 그 의자는 지급분으로 남긴다
    const isBench = insert.run(CAFETERIA_BENCH_KEY, at).changes === 1
    if (isBench && zonesOpenAt(level).includes('cafeteria') && !newlyZones.includes('cafeteria')) insert.run(zoneGrantKey(CAFETERIA_STOOLS_GRANT), at)
    // 방 길목에 놓여 있던 가구를 서랍으로 (한 번만) — 방 옮기기보다 먼저 해야 방 가구가 길 막힘에 걸리지 않는다
    const isPassage = insert.run(ANNEX_PASSAGE_KEY, at).changes === 1
    if (!newly.length && !newlyZones.length && !isRelayout && !isAnnexRelayout && !isUpperRelayout && !isBench && !isPassage) {
      db.exec('COMMIT')
      return null
    }
    let grid = isRelayout ? relayoutZoneItems(level, shop.grid) : shop.grid
    if (isBench) grid = drawerCafeteriaStools(grid)
    const cleared = isPassage ? drawerAnnexPassage(level, grid) : grid
    // 이미 방 옮기기를 마친 저장분도 길목이 열렸으면 그때 못 놓은 방 가구를 다시 놓는다
    const isReplace = cleared.length < grid.length && !isAnnexRelayout && !isUpperRelayout
    grid = cleared
    if (isAnnexRelayout || isReplace) grid = relayoutAnnexItems(level, { ...shop, grid })
    if (isUpperRelayout || isReplace) grid = relayoutAnnexItems(level, { ...shop, grid }, ZONE_LAYOUTS, ANNEX_ROOMS.filter(isUpperRoom))
    const next = applyLevelGrants({ ...shop, grid }, level, newly, newlyZones)
    db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(next))
    db.exec('COMMIT')
    return next
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
