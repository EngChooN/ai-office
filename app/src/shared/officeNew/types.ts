// 새 사무실 1단계 데이터 뼈대 — 타입 (docs/office-new/tech-design.md 4절). 화면·electron 없이 쓰는 순수 데이터.
// 앱 본 화면은 아직 이 폴더를 쓰지 않는다(실험 스위치 AI_OFFICE_V2 뒤 — main/officeV2Migrate.ts)

import type { PartHeight } from '../iso/partitionJoin.ts'

export type ItemKind = 'furniture' | 'partition' | 'wallpaper' | 'floor' | 'desk' | 'chair'
export const ITEM_KINDS: readonly ItemKind[] = ['furniture', 'partition', 'wallpaper', 'floor', 'desk', 'chair']

/** 아이템 공통 틀 (4-3). 종류별 추가 필드만 다르다 */
export interface ItemDef {
  id: string
  kind: ItemKind
  category: string
  nameKey: string
  size: [number, number]
  rotatable: boolean
  art: { sheet: string; frame: string } | { legacy: true }
  /** kind = partition일 때만 — 이음 규칙(shared/iso/partitionJoin.ts)이 그대로 읽는 값 */
  partition?: { height: PartHeight; material: string }
  price: number
  unlockLevel: number
  /** legacy = 옛 사무실에서 넘어온, 새 그림이 없는 가구. 서랍에만 보이고 상점에 팔지 않는다 */
  acquire: { shop: true; legacy?: false } | { shop: false; legacy: true }
}

export type PartSlot = 'body' | 'hair' | 'top' | 'bottoms' | 'shoes' | 'head'
export const PART_SLOTS: readonly PartSlot[] = ['body', 'hair', 'top', 'bottoms', 'shoes', 'head']
/** 색을 고르는 자리 (해금 대상 아님) */
export type PaletteSlot = 'skin' | 'hair' | 'top' | 'bottoms' | 'shoes' | 'head'

export type PartAcquire = { type: 'default' } | { type: 'shop'; price: number; minLevel?: number } | { type: 'level'; level: number }

export interface PartDef {
  id: string
  slot: PartSlot
  nameKey: string
  /** sheet = 시트 묶음 이름, part = 그 시트 manifest의 parts 이름. 파츠마다 그림 파일이 따로라 쓰는 것만 불러온다 */
  art: { sheet: string; part: string }
  paletteSlot?: PaletteSlot
  hidesHair?: 'front' | 'top' | 'all'
  acquire: PartAcquire
}

/** 새 직원 외형 (4-4). parts에 없는 선택 부위(head)는 비움 */
export interface LookV2 {
  parts: Partial<Record<PartSlot, string>>
  colors: Partial<Record<PaletteSlot, string>>
}

export interface LevelExt {
  level: number
  unlockItems: string[]
  unlockRooms: string[]
}

export interface StyleDef {
  tileW: number
  tileH: number
  staffH: number
  staffCell: number
  staffFoot: [number, number]
  pxScale: number
  staffSheetRows: number
  staffSheetCols: number
  /** 시트 행 → 열 → 실제 발바닥 y (기준 57과 다른 칸만) */
  footMeasured: Record<string, Record<string, number>>
}

/** 놓인 물건 하나 (가구·파티션·책상 모두). floor는 1부터 — 옛 GridItem과 같다 */
export interface PlacedV2 {
  uid: string
  itemId: string
  floor: number
  x: number
  y: number
  rot: 0 | 1 | 2 | 3
}

export interface RoomV2 {
  id: string
  kind: string
  floor: number
  rect: [number, number, number, number]
}

/**
 * 사무실 한 곳의 저장 상태 (4-4). 'officeV2' 키에 JSON 한 덩어리.
 * - 산 개수(owned)는 지금처럼 'shop'의 owned 하나만 원본이다 — 여기 복사하지 않는다(서랍 = owned − placed 수).
 * - 층 수·바닥 넓이는 레벨(LEVEL_TABLE)로 매번 계산하고 저장하지 않는다.
 * - 파티션 모양·막힘 지도·직원 위치·자리 배정도 저장하지 않고 불러올 때 계산한다.
 * - staffLook은 사용자가 새로 고른 직원만. 없으면 옛 avatar 번호를 변환 표로 읽는다(lookMap.ts).
 */
export interface OfficeState {
  v: 1
  /** 판 번호 — PC·휴대폰 동시 꾸미기 충돌 막기(7-2 baseRev)용. 바뀔 때마다 +1 */
  rev: number
  rooms: RoomV2[]
  placed: PlacedV2[]
  surfaces: { floorTiles: Record<string, string>; wallpaper: Record<string, string> }
  staffLook: Record<string, LookV2>
  /** 상점에서 산 직원 파츠만 (default·level은 저장하지 않음) */
  unlockedParts: string[]
}
