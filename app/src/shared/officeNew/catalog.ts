// 새 사무실 목록(JSON) 읽기 — 아이템·직원 파츠·레벨 확장·크기 값 (tech-design 4-1~4-3)
// 레벨 표는 shared/officeLevel.ts의 LEVEL_TABLE이 유일한 원본이고, 여기서는 새 필드만 붙인다

import { SHOP_ITEMS, shopItem, type ShopCategory } from '../economy.ts'
import { FURNITURE } from '../iso/furniture.ts'
import { LEVEL_TABLE, type LevelRow } from '../officeLevel.ts'
import itemsJson from './catalog/items.json' with { type: 'json' }
import levelsJson from './catalog/levels.json' with { type: 'json' }
import lookMapJson from './catalog/look-map.json' with { type: 'json' }
import partsJson from './catalog/parts.json' with { type: 'json' }
import styleJson from './catalog/style.json' with { type: 'json' }
import type { ItemDef, ItemKind, LevelExt, PartDef, PartSlot, StyleDef } from './types.ts'

export interface LookMap {
  fallback: Record<Exclude<PartSlot, 'head'>, string>
  look: { hairStyle: Record<string, string | null>; top: Record<string, string | null>; head: Record<string, string | null> }
  choice: {
    hair: Record<string, string | null>
    top: Record<string, string | null>
    bottoms: Record<string, string | null>
    shoes: Record<string, string | null>
    head: Record<string, string | null>
  }
}

export interface Catalog {
  items: ItemDef[]
  parts: PartDef[]
  requiredSlots: PartSlot[]
  levels: LevelExt[]
  lookMap: LookMap
  style: StyleDef
}

/** 앱에 들어 있는 목록 (JSON 그대로 — 검사는 validate.ts의 validateCatalog) */
export const CATALOG: Catalog = {
  items: itemsJson.items as ItemDef[],
  parts: partsJson.parts as PartDef[],
  requiredSlots: partsJson.requiredSlots as PartSlot[],
  levels: levelsJson.levels,
  lookMap: lookMapJson as LookMap,
  style: styleJson as unknown as StyleDef,
}

const KIND_OF_CATEGORY: Record<ShopCategory, ItemKind> = { wallpaper: 'wallpaper', floor: 'floor', furniture: 'furniture', level: 'furniture', desk: 'desk', chair: 'chair' }

/** 옛 사무실 품목 id 전체 (상점 품목 + 칸 규격표) */
export function legacyItemIds(): Set<string> {
  return new Set([...SHOP_ITEMS.map((i) => i.id), ...Object.keys(FURNITURE)])
}

/** 옛 품목을 서랍 전용(legacy) 아이템으로 — 이름은 기존 번역 키 item.<id>.name을 그대로 쓴다 */
export function legacyItemDef(id: string): ItemDef | undefined {
  const shop = shopItem(id)
  const spec = FURNITURE[id]
  if (!shop && !spec) return undefined
  return {
    id,
    kind: shop ? KIND_OF_CATEGORY[shop.category] : spec?.kind === 'desk' ? 'desk' : spec?.kind === 'chair' ? 'chair' : 'furniture',
    category: shop?.category ?? 'legacy',
    nameKey: `item.${id}.name`,
    size: spec ? [spec.size[0], spec.size[1]] : [1, 1],
    rotatable: true,
    art: { legacy: true },
    price: 0,
    unlockLevel: 1,
    acquire: { shop: false, legacy: true },
  }
}

/** 아이템 찾기: 새 목록에 있으면 그것(새 그림), 없으면 옛 품목을 legacy로. 둘 다 없으면 undefined */
export function resolveItem(id: string, catalog: Catalog = CATALOG): ItemDef | undefined {
  return catalog.items.find((i) => i.id === id) ?? legacyItemDef(id)
}

/** 상점에 파는 새 아이템 (legacy는 절대 들어가지 않는다) */
export function shopItemsV2(level: number, catalog: Catalog = CATALOG): ItemDef[] {
  return catalog.items.filter((i) => i.acquire.shop && i.unlockLevel <= level)
}

export type OfficeLevelRow = LevelRow & { level: number; unlockItems: string[]; unlockRooms: string[] }

/** LEVEL_TABLE 각 줄에 새 필드(unlockItems·unlockRooms)만 붙인 표. 값 복사본을 따로 두지 않는다 */
export function officeLevels(catalog: Catalog = CATALOG): OfficeLevelRow[] {
  return LEVEL_TABLE.map((row, i) => {
    const ext = catalog.levels.find((l) => l.level === i + 1)
    return { ...row, level: i + 1, unlockItems: ext?.unlockItems ?? [], unlockRooms: ext?.unlockRooms ?? [] }
  })
}

/** 그 레벨까지 열린 새 아이템 id */
export function unlockedItemIds(level: number, catalog: Catalog = CATALOG): Set<string> {
  return new Set(catalog.levels.filter((l) => l.level <= level).flatMap((l) => l.unlockItems))
}

/** 직원 한 칸(시트 행·열)의 발 기준점. 기본은 모든 칸 staffFoot — 장마다 다른 실제 발바닥 줄은 useMeasured일 때만(걷기 발 들림 허용 여부 미정) */
export function footOf(row: number, col: number, opts: { useMeasured?: boolean } = {}, style: StyleDef = CATALOG.style): [number, number] {
  const [x, y] = style.staffFoot
  if (!opts.useMeasured) return [x, y]
  return [x, style.footMeasured[String(row)]?.[String(col)] ?? y]
}
