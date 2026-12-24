// 사무실 배치 파일 저장·불러오기 (brief 11) — 가구 칸 배치(shop.grid)와 층별 벽지·바닥만 담는다.
// electron을 쓰지 않아 시험이 그대로 돌린다. 규칙: 내가 가진 가구만 놓는다(없는 가구는 빼고, 공짜로 생기지 않는다) · 종류가 다른 파일은 거절

import { drawerCount, isGridFurniture, shopItem, type ShopState, type Zone } from '../shared/economy.ts'
import { InvalidArgsError } from '../shared/errors.ts'
import { isoLevelOf } from '../shared/iso/levels.ts'
import { canPlace, type FloorState } from '../shared/iso/place.ts'
import { isToggleable } from '../shared/iso/propMotion.ts'
import type { GridItem, Rot } from '../shared/iso/furniture.ts'

export const LAYOUT_KIND = 'ai-office-layout'
export const LAYOUT_VERSION = 1
/** 파일 크기 상한 (글자) — 배치 파일은 작다 */
export const LAYOUT_FILE_MAX = 1_000_000
/** 파일에 담을 수 있는 가구 수 상한 */
export const LAYOUT_ITEMS_MAX = 2000
const ZONES: readonly Zone[] = ['work', 'meeting', 'lounge']

export interface LayoutItem {
  itemId: string
  floor: number
  gx: number
  gy: number
  rot: Rot
  isOn?: boolean
}

export interface LayoutFile {
  kind: typeof LAYOUT_KIND
  version: number
  savedAt: number
  /** 저장할 때의 사무실 레벨 — 더 작은 사무실로 불러오면 안 들어가는 가구가 생긴다 */
  level: number
  items: LayoutItem[]
  surfaces: Partial<Record<Zone, { wallpaper?: string; floor?: string }>>
}

/** 지금 배치를 파일 내용으로 */
export function layoutFileOf(shop: ShopState, level: number, now: number): LayoutFile {
  const surfaces: LayoutFile['surfaces'] = {}
  for (const z of ZONES) {
    const s = shop.surfaces[z]
    if (s && (s.wallpaper || s.floor)) surfaces[z] = { ...(s.wallpaper ? { wallpaper: s.wallpaper } : {}), ...(s.floor ? { floor: s.floor } : {}) }
  }
  return {
    kind: LAYOUT_KIND,
    version: LAYOUT_VERSION,
    savedAt: now,
    level,
    items: shop.grid.map((g) => ({ itemId: g.itemId, floor: g.floor, gx: g.gx, gy: g.gy, rot: g.rot, ...(g.isOn === true ? { isOn: true } : {}) })),
    surfaces,
  }
}

/** 파일 글을 읽어 검사한다. 다른 종류·깨진 파일·너무 큰 파일은 InvalidArgsError(화면에 그대로 보일 문장) */
export function parseLayoutFile(text: unknown): LayoutFile {
  const notLayout = () => new InvalidArgsError('사무실 배치 파일이 아니에요. 이 앱에서 저장한 배치 파일을 골라 주세요.')
  if (typeof text !== 'string' || text.length > LAYOUT_FILE_MAX) throw notLayout()
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw notLayout()
  }
  if (!raw || typeof raw !== 'object') throw notLayout()
  const o = raw as Record<string, unknown>
  if (o.kind !== LAYOUT_KIND || !Array.isArray(o.items)) throw notLayout()
  if (typeof o.version !== 'number' || o.version > LAYOUT_VERSION) throw new InvalidArgsError('더 새로운 버전의 앱에서 저장한 파일이에요. 앱을 새 버전으로 바꾼 뒤 열어 주세요.')
  if (o.items.length > LAYOUT_ITEMS_MAX) throw notLayout()
  const items: LayoutItem[] = []
  for (const x of o.items) {
    if (!x || typeof x !== 'object') continue
    const it = x as Record<string, unknown>
    if (typeof it.itemId !== 'string' || ![it.floor, it.gx, it.gy].every(Number.isInteger) || ![0, 1, 2, 3].includes(it.rot as number)) continue
    items.push({ itemId: it.itemId, floor: it.floor as number, gx: it.gx as number, gy: it.gy as number, rot: it.rot as Rot, ...(it.isOn === true ? { isOn: true } : {}) })
  }
  const surfaces: LayoutFile['surfaces'] = {}
  const sf = o.surfaces && typeof o.surfaces === 'object' ? (o.surfaces as Record<string, unknown>) : {}
  for (const z of ZONES) {
    const s = sf[z]
    if (!s || typeof s !== 'object') continue
    const { wallpaper, floor } = s as Record<string, unknown>
    surfaces[z] = { ...(typeof wallpaper === 'string' ? { wallpaper } : {}), ...(typeof floor === 'string' ? { floor } : {}) }
  }
  return { kind: LAYOUT_KIND, version: LAYOUT_VERSION, savedAt: typeof o.savedAt === 'number' ? o.savedAt : 0, level: typeof o.level === 'number' ? o.level : 1, items, surfaces }
}

/** 불러오기 결과(미리 보기와 적용이 같은 계산을 쓴다) */
export interface LayoutPlan {
  /** 적용했을 때의 상점 상태 (가구 배치·벽지·바닥만 바뀐다 — 산 물건·돈·직원 책상 지정은 그대로) */
  shop: ShopState
  /** 놓인 가구 수 */
  placed: number
  /** 파일에 있는 가구 수 */
  total: number
  /** 내가 안 가진(서랍에 없는) 가구 — 빼고 놓았다. 종류별 개수 */
  missing: { itemId: string; count: number }[]
  /** 층이 없거나(내 사무실이 더 작음) 그 자리를 쓸 수 없어 못 놓은 가구 수 */
  blocked: number
  /** 파일의 벽지·바닥 중 못 쓴(안 가진) 것 수 */
  surfacesSkipped: number
}

const floorState = (shop: ShopState, level: number, floor: number): FloorState => ({ level, floor, items: shop.grid, owned: shop.owned })

const countOf = (grid: readonly { itemId: string }[], itemId: string) => grid.reduce((n, g) => n + (g.itemId === itemId ? 1 : 0), 0)

/**
 * 산 개수보다 많이 놓여 있는 가구 수 (품목별). 예전 버전이 기본으로 깔아 준 책상·의자(desk·chair)는 owned에 없이 놓여 있다 —
 * 이것도 '가진 가구'로 쳐야 지금 배치를 저장했다 그대로 불러와도 빠지지 않는다. 놓여 있던 개수까지만이라 새로 생기는 가구는 없다
 */
export function extraPlaced(shop: ShopState): Record<string, number> {
  const out: Record<string, number> = {}
  for (const id of new Set(shop.grid.map((g) => g.itemId))) {
    const n = countOf(shop.grid, id) - (shop.owned[id] ?? 0)
    if (n > 0) out[id] = n
  }
  return out
}

/** 놓기 계산용 '가진 개수' = 산 개수 + 산 것 없이 놓여 있던 개수. 계산이 끝나면 owned는 원래 값으로 돌려놓는다 */
const ownedWith = (owned: ShopState['owned'], extra: Record<string, number>) => {
  const out = { ...owned }
  for (const [id, n] of Object.entries(extra)) out[id] = (out[id] ?? 0) + n
  return out
}

/**
 * 파일 배치를 내 사무실에 놓아 본다 (저장하지 않는다). 지금 놓인 가구는 모두 서랍으로 넣고(산 물건은 그대로),
 * 파일의 가구를 서랍에 있는 만큼만 같은 자리에 놓는다. 서랍에 없으면 건너뛴다 — 없는 가구가 생기지 않는다
 */
export function planLayout(shop: ShopState, level: number, file: LayoutFile, newUid: () => string): LayoutPlan {
  const floors = isoLevelOf(level).floors
  let cur: ShopState = { ...shop, grid: [], owned: ownedWith(shop.owned, extraPlaced(shop)) }
  const missing = new Map<string, number>()
  let blocked = 0
  let placed = 0
  for (const it of file.items) {
    if (!isGridFurniture(it.itemId)) {
      blocked++
      continue
    }
    if (drawerCount(cur, it.itemId) <= 0) {
      missing.set(it.itemId, (missing.get(it.itemId) ?? 0) + 1)
      continue
    }
    if (it.floor < 1 || it.floor > floors) {
      blocked++
      continue
    }
    const r = canPlace(floorState(cur, level, it.floor), it)
    // 길 막힘은 보지 않는다 — 하나씩 놓는 중간에는 책상 없는 의자처럼 일시적으로 막혀 보인다 (치우기 되돌리기와 같은 규칙)
    if (!r.ok && r.reason !== 'blocks_path') {
      blocked++
      continue
    }
    const g: GridItem = { uid: newUid(), itemId: it.itemId, floor: it.floor, gx: it.gx, gy: it.gy, rot: it.rot, ...(it.isOn === true && isToggleable(it.itemId) ? { isOn: true } : {}) }
    cur = { ...cur, grid: [...cur.grid, g] }
    placed++
  }
  // 벽지·바닥: 산 것만, 칸 종류가 맞을 때만
  const surfaces = { ...shop.surfaces }
  let surfacesSkipped = 0
  for (const z of ZONES) {
    const want = file.surfaces[z]
    if (!want) continue
    const next = { ...surfaces[z] }
    for (const slot of ['wallpaper', 'floor'] as const) {
      const id = want[slot]
      if (!id) continue
      if (shop.owned[id] && shopItem(id)?.category === slot) next[slot] = id
      else surfacesSkipped++
    }
    surfaces[z] = next
  }
  return { shop: { ...cur, owned: shop.owned, surfaces }, placed, total: file.items.length, missing: [...missing].map(([itemId, count]) => ({ itemId, count })), blocked, surfacesSkipped }
}

/** 되돌리기용 — 적용 직전의 배치 */
export interface LayoutBackup {
  at: number
  grid: GridItem[]
  surfaces: ShopState['surfaces']
  /** 그때 산 것 없이 놓여 있던 가구 수 (extraPlaced) — 되돌릴 때 이만큼은 가진 것으로 본다 */
  extra?: Record<string, number>
}

export const backupOf = (shop: ShopState, at: number): LayoutBackup => ({ at, grid: shop.grid.map((g) => ({ ...g })), surfaces: structuredClone(shop.surfaces), extra: extraPlaced(shop) })

/** 방금 전 배치로 되돌린 상태. 그사이 서랍이 모자란 가구는 건너뛴다(공짜 가구 없음) */
export function restoreLayout(shop: ShopState, level: number, backup: LayoutBackup): ShopState {
  let cur: ShopState = { ...shop, grid: [], owned: ownedWith(shop.owned, backup.extra ?? {}) }
  for (const it of backup.grid) {
    if (drawerCount(cur, it.itemId) <= 0 || it.floor < 1 || it.floor > isoLevelOf(level).floors) continue
    const r = canPlace(floorState(cur, level, it.floor), it)
    if (!r.ok && r.reason !== 'blocks_path') continue
    cur = { ...cur, grid: [...cur.grid, { ...it }] }
  }
  return { ...cur, owned: shop.owned, surfaces: backup.surfaces }
}
