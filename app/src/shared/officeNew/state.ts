// 새 사무실 저장 상태(OfficeState) 만들기·읽기·서랍 계산, 그리고 서랍 이전의 순수 계산 (tech-design 4-4, 4-6)
// DB에 쓰는 쪽은 main/officeV2Migrate.ts

import type { ShopState } from '../economy.ts'
import type { Partition } from '../iso/partitionJoin.ts'
import { CATALOG, resolveItem, type Catalog } from './catalog.ts'
import type { LookV2, OfficeState, PlacedV2, RoomV2 } from './types.ts'

export const OFFICE_STATE_VERSION = 1

export function emptyOfficeState(): OfficeState {
  return { v: 1, rev: 0, rooms: [], placed: [], surfaces: { floorTiles: {}, wallpaper: {} }, staffLook: {}, unlockedParts: [] }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown): v is number => Number.isInteger(v)
const isStrRecord = (v: unknown): v is Record<string, string> => isObj(v) && Object.values(v).every((x) => typeof x === 'string')

/**
 * 저장된 JSON → OfficeState. 빠진 칸은 기본값으로 채우고, 모양이 틀리면 Error(문제 목록)를 던진다.
 * 모르는 형식 버전(v ≠ 1)도 던진다 — 나중 버전이 쓴 데이터를 옛 코드가 덮어쓰지 않게
 */
export function parseOfficeState(raw: unknown): OfficeState {
  if (!isObj(raw)) throw new Error('officeV2: 객체가 아님')
  if (raw.v !== OFFICE_STATE_VERSION) throw new Error(`officeV2: 모르는 형식 버전 ${String(raw.v)}`)
  const s = { ...emptyOfficeState(), ...raw } as OfficeState
  const errs: string[] = []
  if (!isInt(s.rev) || s.rev < 0) errs.push('rev')
  if (!Array.isArray(s.placed)) errs.push('placed')
  else
    s.placed.forEach((p: PlacedV2, i) => {
      if (!isObj(p) || typeof p.uid !== 'string' || typeof p.itemId !== 'string' || !isInt(p.floor) || p.floor < 1 || !isInt(p.x) || !isInt(p.y) || ![0, 1, 2, 3].includes(p.rot)) errs.push(`placed[${i}]`)
    })
  if (Array.isArray(s.placed) && new Set(s.placed.map((p) => p?.uid)).size !== s.placed.length) errs.push('placed uid 중복')
  if (!Array.isArray(s.rooms)) errs.push('rooms')
  else
    s.rooms.forEach((r: RoomV2, i) => {
      if (!isObj(r) || typeof r.id !== 'string' || typeof r.kind !== 'string' || !isInt(r.floor) || !Array.isArray(r.rect) || r.rect.length !== 4 || !r.rect.every(isInt)) errs.push(`rooms[${i}]`)
    })
  if (!isObj(s.surfaces) || !isStrRecord(s.surfaces.floorTiles) || !isStrRecord(s.surfaces.wallpaper)) errs.push('surfaces')
  if (!isObj(s.staffLook) || !Object.values(s.staffLook).every((l: LookV2) => isObj(l) && isStrRecord(l.parts) && isStrRecord(l.colors))) errs.push('staffLook')
  if (!Array.isArray(s.unlockedParts) || !s.unlockedParts.every((x) => typeof x === 'string')) errs.push('unlockedParts')
  if (errs.length) throw new Error(`officeV2: 모양이 틀림 — ${errs.join(', ')}`)
  return s
}

/** 서랍 개수 = owned − 새 사무실에 놓인 수. owned는 'shop'의 것 하나만 원본(지금 drawerCount와 같은 계산) */
export function drawerCountV2(owned: Record<string, number>, office: OfficeState, itemId: string): number {
  return (owned[itemId] ?? 0) - office.placed.filter((p) => p.itemId === itemId).length
}

/** 서랍 목록: 개수가 1 이상인 품목과 legacy 여부 (legacy = 새 그림 없음 → 서랍 전용 표시) */
export function drawerV2(owned: Record<string, number>, office: OfficeState, catalog: Catalog = CATALOG): { itemId: string; count: number; legacy: boolean }[] {
  return Object.keys(owned)
    .map((itemId) => ({ itemId, count: drawerCountV2(owned, office, itemId), legacy: resolveItem(itemId, catalog)?.acquire.legacy === true }))
    .filter((d) => d.count > 0)
}

/** 놓인 파티션 → 이음 규칙(partitionJoin.ts)이 읽는 칸 목록. 파티션은 한 칸짜리라 놓인 것 하나 = 칸 하나 */
export function partitionsOf(office: OfficeState, floor: number, catalog: Catalog = CATALOG): Partition[] {
  const out: Partition[] = []
  for (const p of office.placed) {
    if (p.floor !== floor) continue
    const def = catalog.items.find((i) => i.id === p.itemId)
    if (def?.kind !== 'partition' || !def.partition) continue
    out.push({ gx: p.x, gy: p.y, height: def.partition.height, material: def.partition.material, rot: (p.rot % 2) as 0 | 1 })
  }
  return out
}

/**
 * 서랍 이전(순수 계산): 옛 배치(grid·옛 픽셀 placed)를 모두 비워 서랍으로 보내고, 새 사무실은 빈 배치로 시작.
 * owned·surfaces·gear·schema는 손대지 않는다 → 산 가구는 하나도 사라지지 않고 서랍 개수 = owned가 된다
 */
export function migrateShopToOffice(shop: ShopState): { shop: ShopState; office: OfficeState } {
  return { shop: { ...shop, grid: [], placed: [] }, office: emptyOfficeState() }
}
