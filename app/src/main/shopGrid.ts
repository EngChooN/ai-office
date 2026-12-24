// 칸 배치 저장 직전 재검사 (docs/specs/office-iso-tech.md 2-3절·4-2절). Office가 부르고, electron을 쓰지 않아 scripts/isoMigrate.test.mts가 그대로 돌린다
// 화면이 미리 검사해도 메인에서 canPlace로 다시 본다(소유·레벨 포함). 막히면 BlockedError → 원격 422 blocked { reason }

import { drawerCount, isGridFurniture, shopItem, type ShopState } from '../shared/economy.ts'
import { BlockedError, InvalidArgsError } from '../shared/errors.ts'
import type { Rot } from '../shared/iso/furniture.ts'
import { cellKey, isInside } from '../shared/iso/grid.ts'
import { stowTargets } from '../shared/iso/stowTargets.ts'
import { cellsOf, specOf, spotsOf, type GridItem, type SeatSetPart } from '../shared/iso/furniture.ts'
import { isoLevelOf, roomOf } from '../shared/iso/levels.ts'
import { canPlace, fixedTiles, type FloorState } from '../shared/iso/place.ts'
import { isToggleable } from '../shared/iso/propMotion.ts'

// 서랍 개수·칸 가구 판정은 화면(꾸미기 서랍)도 쓰므로 shared/economy에 있다
export { drawerCount, isGridFurniture, stowTargets }

const floorState = (shop: ShopState, level: number, floor: number): FloorState => ({ level, floor, items: shop.grid, owned: shop.owned })

/** 인자 모양(400 invalid_args) → 층 수 → canPlace(422 blocked) */
function checkPose(shop: ShopState, level: number, itemId: string, floor: number, gx: number, gy: number, rot: number, ignoreUid?: string): Rot {
  if (![floor, gx, gy].every(Number.isInteger) || ![0, 1, 2, 3].includes(rot)) throw new InvalidArgsError('층·칸은 정수, 방향은 0~3이어야 해요')
  if (floor < 1 || floor > isoLevelOf(level).floors) throw new BlockedError('out_of_bounds', '아직 없는 층이에요')
  const r = canPlace(floorState(shop, level, floor), { itemId, gx, gy, rot: rot as Rot }, ignoreUid)
  if (!r.ok) throw new BlockedError(r.reason)
  return rot as Rot
}

/** 서랍의 가구 하나를 칸에 놓은 상태 */
export function placeGridItem(shop: ShopState, level: number, uid: string, itemId: string, floor: number, gx: number, gy: number, rot: number): ShopState {
  if (!isGridFurniture(itemId)) throw new InvalidArgsError('칸에 놓을 수 있는 가구가 아니에요')
  const r = checkPose(shop, level, itemId, floor, gx, gy, rot)
  return { ...shop, grid: [...shop.grid, { uid, itemId, floor, gx, gy, rot: r }] }
}

/** 놓인 가구를 다른 칸·층·방향으로 옮긴 상태. 자기 자신은 겹침·길 검사에서 뺀다 */
export function moveGridItem(shop: ShopState, level: number, uid: string, floor: number, gx: number, gy: number, rot: number): ShopState {
  const cur = shop.grid.find((g) => g.uid === uid)
  if (!cur) throw new InvalidArgsError('놓여 있는 가구가 아니에요')
  const r = checkPose(shop, level, cur.itemId, floor, gx, gy, rot, uid)
  return { ...shop, grid: shop.grid.map((g) => (g.uid === uid ? { ...g, floor, gx, gy, rot: r } : g)) }
}

/**
 * 책상 세트(책상+의자) 옮기기. 저장 가구는 그 자리에서 옮기고, 아직 저장되지 않은 기본 자리(auto:)는 toUid로 저장 가구가 된다 —
 * 기본 책상·의자는 서랍에서 꺼내는 가구가 아니라 소유 검사는 건너뛴다. 책상을 먼저 놓고 의자를 놓아 겹침·길 막힘을 본다 (autoSeats와 같은 순서)
 */
export function moveSeatSet(shop: ShopState, level: number, floor: number, parts: readonly SeatSetPart[]): ShopState {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 2) throw new InvalidArgsError('옮길 책상 세트가 올바르지 않아요')
  const resolved = parts.map((p) => {
    const cur = shop.grid.find((g) => g.uid === p.uid)
    if (cur) return { uid: cur.uid, itemId: cur.itemId, isOn: cur.isOn, p }
    if (typeof p.uid !== 'string' || !p.uid.startsWith('auto:') || typeof p.toUid !== 'string' || !p.toUid || shop.grid.some((g) => g.uid === p.toUid)) throw new InvalidArgsError('놓여 있는 가구가 아니에요')
    if (p.itemId !== 'desk' && p.itemId !== 'chair') throw new InvalidArgsError('기본 자리는 책상·의자만 옮길 수 있어요')
    return { uid: p.toUid, itemId: p.itemId, isOn: undefined, p }
  })
  if (new Set(resolved.map((r) => r.uid)).size !== resolved.length) throw new InvalidArgsError('같은 가구가 둘이에요')
  resolved.sort((a, b) => Number(specOf(b.itemId).kind === 'desk') - Number(specOf(a.itemId).kind === 'desk'))
  const moving = new Set(parts.map((p) => p.uid))
  let items = shop.grid.filter((g) => !moving.has(g.uid))
  const placed: GridItem[] = []
  for (const r of resolved) {
    const { gx, gy, rot } = r.p
    if (![floor, gx, gy].every(Number.isInteger) || ![0, 1, 2, 3].includes(rot)) throw new InvalidArgsError('층·칸은 정수, 방향은 0~3이어야 해요')
    if (floor < 1 || floor > isoLevelOf(level).floors) throw new BlockedError('out_of_bounds', '아직 없는 층이에요')
    const it: GridItem = { uid: r.uid, itemId: r.itemId, floor, gx, gy, rot: rot as Rot, ...(r.isOn ? { isOn: true } : {}) }
    const res = canPlace({ level, floor, items }, it)
    if (!res.ok) throw new BlockedError(res.reason)
    items = [...items, it]
    placed.push(it)
  }
  const byUid = new Map(placed.map((g) => [g.uid, g]))
  const old = new Map(parts.map((p, i) => [p.uid, resolved.find((r) => r.p === p)!.uid]))
  const next = shop.grid.map((g) => (old.has(g.uid) ? byUid.get(old.get(g.uid)!)! : g))
  return { ...shop, grid: [...next, ...placed.filter((g) => !next.includes(g))] }
}

/** 눌러서 켜고 끄는 소품(연출 B)의 켜짐 상태. 꺼짐은 필드를 지운다 (저장값을 작게) */
export function setGridItemOn(shop: ShopState, uid: string, isOn: boolean): ShopState {
  if (typeof isOn !== 'boolean') throw new InvalidArgsError('켜짐은 true·false여야 해요')
  const cur = shop.grid.find((g) => g.uid === uid)
  if (!cur) throw new InvalidArgsError('놓여 있는 가구가 아니에요')
  if (!isToggleable(cur.itemId)) throw new InvalidArgsError('켜고 끌 수 있는 가구가 아니에요')
  const grid = shop.grid.map((g) => {
    if (g.uid !== uid) return g
    const { isOn: _, ...rest } = g
    return isOn ? { ...rest, isOn: true } : rest
  })
  return { ...shop, grid }
}

/**
 * 예전 placeItem(itemId, x?, y?) (D2): 1층 첫 빈칸(gy, gx 순, 놓기 검사 통과, rot 0)에 자동으로 놓는다. x·y(예전 픽셀 좌표)는 쓰지 않는다.
 * 상점 가구가 아니거나 서랍에 없으면 예전처럼 아무것도 안 함(null). 빈칸이 없으면 BlockedError('no_space')
 */
export function placeLegacyItem(shop: ShopState, level: number, uid: string, itemId: string): ShopState | null {
  if (!isGridFurniture(itemId) || drawerCount(shop, itemId) <= 0) return null
  const state = floorState(shop, level, 1)
  const room = roomOf(level, 1)
  for (let gy = 0; gy < room.rows; gy++)
    for (let gx = 0; gx < room.cols; gx++) if (canPlace(state, { itemId, gx, gy, rot: 0 }).ok) return { ...shop, grid: [...shop.grid, { uid, itemId, floor: 1, gx, gy, rot: 0 }] }
  throw new BlockedError('no_space', '1층에 놓을 빈자리가 없어요')
}

/** 예전 moveItem(uid, x, y): 칸 배치 가구(grid uid)면 아무것도 안 하고 성공(null) — 예전 폰 화면이 엉뚱한 칸으로 옮기지 않게 */
export function moveLegacyItem(shop: ShopState, uid: string, x: number, y: number): ShopState | null {
  if (shop.grid.some((g) => g.uid === uid)) return null
  return { ...shop, placed: shop.placed.map((p) => (p.uid === uid ? { ...p, x: Math.round(x), y: Math.round(y) } : p)) }
}

/** 서랍으로 — grid·placed 둘 다에서 찾는다 */
export function storeItem(shop: ShopState, uid: string): ShopState {
  return { ...shop, grid: shop.grid.filter((g) => g.uid !== uid), placed: shop.placed.filter((p) => p.uid !== uid) }
}

/**
 * 평면·회의실이 바뀐 뒤 바닥 밖이거나 고정 칸(회의실·계단·출입구)에 걸린 가구를 grid에서 뺀다 (office-iso-spaces.md 3-2절).
 * 서랍 개수는 owned − grid라 따로 더하지 않아도 서랍으로 돌아간다. 같은 입력이면 같은 결과(멱등), 뺀 가구를 돌려준다.
 * 비워 둘 통로(정문 매트 칸·밖에 붙은 방 복도와 입구 안팎, place.ts passage)에만 걸린 가구는 빼지 않고 가까운 빈칸으로 비킨다(moved) — 놓을 곳이 없을 때만 서랍으로.
 * 겹침·길 막힘은 놓을 때 검사한 것이라 보지 않는다. 층이 없어진 가구(floor > floors)도 뺀다
 */
export function settleGrid(shop: ShopState, level: number): { shop: ShopState; removed: GridItem[]; moved: GridItem[] } {
  const floors = isoLevelOf(level).floors
  const fixedByFloor = new Map<number, Map<number, string>>()
  const fixedOf = (floor: number) => {
    let keys = fixedByFloor.get(floor)
    if (!keys) {
      const room = roomOf(level, floor)
      fixedByFloor.set(floor, (keys = new Map(fixedTiles(level, floor).map((t) => [cellKey(room, t.gx, t.gy), t.kind]))))
    }
    return keys
  }
  /** 걸린 고정 칸 종류들 (바닥 밖이면 'out') */
  const stuckOn = (g: GridItem): Set<string> => {
    if (g.floor < 1 || g.floor > floors) return new Set(['out'])
    const room = roomOf(level, g.floor)
    if (cellsOf(g).some((c) => !isInside(room, c.gx, c.gy))) return new Set(['out'])
    if (spotsOf(g).some((s) => !isInside(room, s.gx, s.gy))) return new Set(['out'])
    const keys = fixedOf(g.floor)
    return new Set(cellsOf(g).flatMap((c) => keys.get(cellKey(room, c.gx, c.gy)) ?? []))
  }
  const stuck = shop.grid.map((g) => ({ g, on: stuckOn(g) })).filter((x) => x.on.size)
  if (!stuck.length) return { shop, removed: [], moved: [] }
  let grid = shop.grid.filter((g) => !stuck.some((x) => x.g === g))
  const removed: GridItem[] = []
  const moved: GridItem[] = []
  for (const { g, on } of stuck) {
    const to = on.size === 1 && on.has('passage') ? nearestFreePose(level, grid, g) : null
    if (to) {
      grid = [...grid, to]
      moved.push(to)
    } else removed.push(g)
  }
  return { shop: { ...shop, grid }, removed, moved }
}

/**
 * 놓기 검사를 통과하는 가장 가까운 자리 (마름모 거리 순). 방향은 지금 방향 먼저, 그다음 r0·r3.
 * 먼저 통로에 붙지 않는 자리(통로 칸과 한 칸 띄움)에서 찾고, 없으면 붙어서라도 — 비킨 가구가 입구 바로 앞을 다시 막지 않게
 */
function nearestFreePose(level: number, items: readonly GridItem[], g: GridItem): GridItem | null {
  const room = roomOf(level, g.floor)
  const state: FloorState = { level, floor: g.floor, items }
  const rots = [...new Set<Rot>([g.rot, 0, 3])]
  const maxD = room.cols + room.rows - (room.x0 ?? 0) - (room.y0 ?? 0)
  const passage = fixedTiles(level, g.floor).filter((t) => t.kind === 'passage')
  const nearPassage = (c: { gx: number; gy: number }) => passage.some((t) => Math.abs(t.gx - c.gx) <= 1 && Math.abs(t.gy - c.gy) <= 1)
  for (const isLoose of [false, true])
    for (let d = 1; d <= maxD; d++)
      for (let dy = -d; dy <= d; dy++) {
        const rest = d - Math.abs(dy)
        for (const dx of rest ? [-rest, rest] : [0])
          for (const rot of rots) {
            const pose = { itemId: g.itemId, gx: g.gx + dx, gy: g.gy + dy, rot }
            if (!isLoose && [...cellsOf(pose), ...spotsOf(pose)].some(nearPassage)) continue
            if (canPlace(state, pose).ok) return { ...g, gx: pose.gx, gy: pose.gy, rot }
          }
      }
  return null
}

/**
 * 전부 치우기 — 대상 가구를 한 번에 grid에서 뺀다 (판매·삭제 아님, 서랍 개수 = owned − grid라 그만큼 늘어난다).
 * owned·gear·surfaces와 지급 기록(levelgrant·zonegrant 설정 키)은 건드리지 않아 다시 깔리지 않는다. 치운 가구를 돌려준다(되돌리기용)
 */
export function stowAll(shop: ShopState, floor: number | null, keepSeats: boolean): { shop: ShopState; stowed: GridItem[] } {
  const stowed = stowTargets(shop.grid, floor, keepSeats)
  if (!stowed.length) return { shop, stowed }
  return { shop: { ...shop, grid: shop.grid.filter((g) => !stowed.includes(g)) }, stowed }
}

/** 되돌리기 — 치우기 전 가구를 원래 자리에 다시 놓는다. 그사이 서랍이 모자라거나 자리가 막힌 가구는 건너뛴다 */
export function restoreGrid(shop: ShopState, level: number, items: readonly GridItem[]): ShopState {
  let cur = shop
  for (const it of items) {
    if (cur.grid.some((g) => g.uid === it.uid) || !isGridFurniture(it.itemId) || drawerCount(cur, it.itemId) <= 0) continue
    if (!Number.isInteger(it.floor) || it.floor < 1 || it.floor > isoLevelOf(level).floors) continue
    // 길 막힘은 보지 않는다 — 전체가 한 번 유효했던 배치이고, 하나씩 되놓는 중간에는 책상 없는 의자처럼 일시적으로 막혀 보일 수 있다
    const r = canPlace(floorState(cur, level, it.floor), it)
    if (!r.ok && r.reason !== 'blocks_path') continue
    cur = { ...cur, grid: [...cur.grid, { uid: it.uid, itemId: it.itemId, floor: it.floor, gx: it.gx, gy: it.gy, rot: it.rot, ...(it.isOn === true && isToggleable(it.itemId) ? { isOn: true } : {}) }] }
  }
  return cur
}
