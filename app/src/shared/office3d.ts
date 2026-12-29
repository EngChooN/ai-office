// 3D 사무실 꾸미기 자료 — 놓은 가구·지은 방·벽지와 바닥·산 땅을 한 문서(Office3dDoc)로 저장한다.
// 예전 사무실의 칸 배치(shop.grid)와는 따로 둔다: 산 가구(shop.owned)는 함께 쓰지만 어느 쪽에 놓았는지는 서로 모른다.
// 화면(놓기 규칙)과 메인(저장·값 치르기)이 함께 쓰는 계산만 둔다. 테스트: scripts/office3dDecor.test.mts
import { isGridFurniture, shopItem, type ShopState } from './economy.ts'
import { tx } from './i18n/index.ts'

export type Rot4 = 0 | 1 | 2 | 3
export interface Spot3d {
  x: number
  z: number
  rot: Rot4
}
/** 놓은 물건. floor 0 = 건물 밖 마당 */
export interface Placed3d extends Spot3d {
  uid: string
  itemId: string
  floor: number
}
export const BUILD_KINDS = ['lounge', 'cafe', 'play', 'archive', 'free'] as const
export type BuildKind = (typeof BUILD_KINDS)[number]
export interface BuiltRoom3d {
  id: string
  floor: number
  kind: BuildKind
  /** [서, 북, 동, 남] 칸 */
  r: [number, number, number, number]
}
export interface Finish3d {
  wall?: string
  floor?: string
}
export interface Office3dDoc {
  v: 1
  items: Placed3d[]
  /** 처음부터 있던 물건: 치웠거나(off) 옮긴 자리 */
  base: Record<string, 'off' | Spot3d>
  rooms: BuiltRoom3d[]
  surfaces: Record<string, Finish3d>
  /** 옆 땅을 샀으면 1 */
  land: 0 | 1
  /** 3D에서만 파는 물건 (산 개수) — 메인만 바꾼다 */
  owned: Record<string, number>
  /** 마지막으로 손님 선물을 받은 날 (YYYY-MM-DD) — 메인만 바꾼다 */
  giftDay?: string
}
export const EMPTY_OFFICE_3D: Office3dDoc = { v: 1, items: [], base: {}, rooms: [], surfaces: {}, land: 0, owned: {} }

const MAN = 10_000
/** 방 값 (한 칸) */
export const ROOM_PRICE: Record<BuildKind, number> = { lounge: 120 * MAN, cafe: 160 * MAN, play: 160 * MAN, archive: 120 * MAN, free: 80 * MAN }
export const LAND_PRICE = 100_000_000
export const GIFT_COINS = 1_000_000
/** 방 한 변의 가장 짧은·긴 칸 */
export const ROOM_MIN = 3
export const ROOM_MAX = 14
/** 지을 수 있는 칸의 끝 (땅 전체) */
const BOUNDS = [-26, -14, 33, 13] as const
const MAX_ITEMS = 1200
const MAX_ROOMS = 40
const MAX_BASE = 3000

export const roomCost = (r: Pick<BuiltRoom3d, 'kind' | 'r'>) => (r.r[2] - r.r[0]) * (r.r[3] - r.r[1]) * ROOM_PRICE[r.kind]
/** 방과 땅에 들어간 코인 */
export const docCost = (d: Pick<Office3dDoc, 'rooms' | 'land'>) => d.rooms.reduce((a, r) => a + roomCost(r), 0) + (d.land ? LAND_PRICE : 0)

// ── 3D에서만 파는 물건 ──

export const INDOOR_CATS = ['rest', 'work', 'store', 'plant', 'light', 'fun', 'deco'] as const
export const YARD_CATS = ['tree', 'flower', 'seat', 'play', 'use', 'path'] as const
export type Cat3d = (typeof INDOOR_CATS)[number] | (typeof YARD_CATS)[number]
export interface Extra3d {
  id: string
  /** 3D 모형 이름 */
  model: string
  price: number
  minLevel: number
  cat: Cat3d
  isYard: boolean
}
const extras = (isYard: boolean, cat: Cat3d, rows: readonly (readonly [model: string, man: number, level?: number])[]): Extra3d[] =>
  rows.map(([model, man, minLevel = 1]) => ({ id: `d3-${isYard ? 'yard-' : ''}${model}`, model, price: man * MAN, minLevel, cat, isYard }))

export const EXTRAS_3D: readonly Extra3d[] = [
  ...extras(false, 'rest', [['armchair', 500], ['cornerSofa', 1400], ['pouf', 180], ['eggChair', 1100], ['rocking', 600], ['sideTable', 220], ['barTable', 400], ['lowTable', 350], ['tepee', 1000]]),
  ...extras(false, 'work', [['standDesk', 900], ['drafting', 850], ['printer', 550], ['rack', 1400], ['backdrop', 750], ['booth', 2400, 5], ['monitors', 2900, 7], ['printer3d', 2100, 7]]),
  ...extras(false, 'store', [['lockers', 650], ['files', 400], ['cabinet', 600], ['snackBar', 850], ['drinkCart', 700]]),
  ...extras(false, 'plant', [['plantShelf', 680], ['planter', 320]]),
  ...extras(false, 'light', [['moonLamp', 320]]),
  ...extras(false, 'fun', [['golf', 620], ['guitar', 900], ['gymBike', 1500], ['drum', 2600, 7]]),
  ...extras(false, 'deco', [['balloons', 140], ['flags', 340], ['banner', 220], ['cake', 260]]),
  ...extras(true, 'tree', [['oak', 180], ['birch', 210], ['blossom', 450], ['maple', 360], ['ginkgo', 360], ['pine', 240], ['palm', 600], ['fruit', 540], ['topiary', 300]]),
  ...extras(true, 'flower', [['flowers', 90], ['tulips', 90], ['lavender', 90], ['bush', 75], ['hedge', 150], ['planter', 270], ['gardenBed', 330], ['roseArch', 700]]),
  ...extras(true, 'seat', [['bench', 270], ['parasol', 720], ['picnic', 510], ['hammock', 570], ['campTent', 1050], ['campfire', 360], ['bbq', 630], ['gazebo', 2700, 5], ['pergola', 1800, 5]]),
  ...extras(true, 'play', [['swing', 960], ['slide', 1170], ['seesaw', 540], ['hoop', 840], ['trampoline', 900], ['sandbox', 420], ['telescope', 750]]),
  ...extras(true, 'use', [['lamp', 330], ['mailbox', 150], ['bikeRack', 480], ['dogHouse', 660], ['kiosk', 2250], ['foodTruck', 3900, 5], ['busStop', 1200, 7], ['charger', 1350, 7], ['solar', 1050, 7]]),
  ...extras(true, 'path', [['stepStone', 45], ['pathTile', 30], ['woodDeck', 120], ['fence', 120], ['garland', 450], ['snowman', 270], ['balloonArch', 720], ['statue', 1200], ['windmill', 1650], ['smallFountain', 1800], ['pond', 1350]]),
]
const EXTRA_BY_ID = new Map(EXTRAS_3D.map((e) => [e.id, e]))
export const extra3d = (id: string) => EXTRA_BY_ID.get(id)

export const extraName = (e: Extra3d) => tx(`d3.item.${e.model}`, e.model)

/** 장부에 남기는 글 (화면에서는 ledgerText가 지금 언어로 바꾼다) */
export const BUILD_LABEL = '사무실 공사'
export const UNBUILD_LABEL = '사무실 공사 되돌림'
export const GIFT_LABEL = '손님 선물'

export const isPlaceable3d = (itemId: string) => EXTRA_BY_ID.has(itemId) || isGridFurniture(itemId)
/** 가진 개수 (3D 전용은 문서에, 상점 가구는 상점에) */
export const ownedOf = (doc: Office3dDoc, shop: Pick<ShopState, 'owned'>, itemId: string) => (EXTRA_BY_ID.has(itemId) ? doc.owned[itemId] : shop.owned[itemId]) ?? 0

// ── 저장 전 확인 ──

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isQuarter = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v * 4)
const isRot = (v: unknown): v is Rot4 => v === 0 || v === 1 || v === 2 || v === 3
const isId = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && v !== '__proto__'
const isFloor = (v: unknown, min: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= 6
const spotOf = (v: Record<string, unknown>): Spot3d | null => (isQuarter(v.x) && isQuarter(v.z) && isRot(v.rot) && v.x >= BOUNDS[0] && v.x <= BOUNDS[2] && v.z >= BOUNDS[1] && v.z <= BOUNDS[3] ? { x: v.x, z: v.z, rot: v.rot } : null)

function roomOf(v: unknown): BuiltRoom3d | null {
  if (!isObject(v) || !isId(v.id) || !v.id.startsWith('built:') || !isFloor(v.floor, 1) || !BUILD_KINDS.includes(v.kind as BuildKind)) return null
  if (!Array.isArray(v.r) || v.r.length !== 4 || !Array.from(v.r).every((n) => Number.isInteger(n))) return null
  const [a, b, c, d] = v.r as [number, number, number, number]
  if (a < BOUNDS[0] || b < BOUNDS[1] || c > BOUNDS[2] || d > BOUNDS[3]) return null
  if ([c - a, d - b].some((n) => n < ROOM_MIN || n > ROOM_MAX)) return null
  return { id: v.id, floor: v.floor, kind: v.kind as BuildKind, r: [a, b, c, d] }
}

/** 화면이 보낸 문서를 다시 만든다: 모르는 값·안 산 물건이 있으면 null. 산 개수·선물 받은 날은 늘 저장된 값을 쓴다 */
export function checkDoc(input: unknown, prev: Office3dDoc, shop: Pick<ShopState, 'owned'>): Office3dDoc | null {
  if (!isObject(input) || !Array.isArray(input.items) || !Array.isArray(input.rooms) || !isObject(input.base) || !isObject(input.surfaces)) return null
  if (input.items.length > MAX_ITEMS || input.rooms.length > MAX_ROOMS || Object.keys(input.base).length > MAX_BASE) return null
  const used = new Map<string, number>()
  const uids = new Set<string>()
  const items: Placed3d[] = []
  for (const v of input.items as unknown[]) {
    if (!isObject(v) || !isId(v.uid) || uids.has(v.uid) || !isId(v.itemId) || !isFloor(v.floor, 0) || !isPlaceable3d(v.itemId)) return null
    const spot = spotOf(v)
    const n = (used.get(v.itemId) ?? 0) + 1
    if (!spot || n > ownedOf(prev, shop, v.itemId)) return null
    used.set(v.itemId, n)
    uids.add(v.uid)
    items.push({ uid: v.uid, itemId: v.itemId, floor: v.floor, ...spot })
  }
  const rooms: BuiltRoom3d[] = []
  for (const v of input.rooms as unknown[]) {
    const room = roomOf(v)
    if (!room || rooms.some((q) => q.id === room.id || (q.floor === room.floor && q.r[0] < room.r[2] && room.r[0] < q.r[2] && q.r[1] < room.r[3] && room.r[1] < q.r[3]))) return null
    rooms.push(room)
  }
  const base: Office3dDoc['base'] = {}
  for (const [key, v] of Object.entries(input.base)) {
    const spot = v === 'off' ? 'off' : isObject(v) ? spotOf(v) : null
    if (!isId(key) || !spot) return null
    base[key] = spot
  }
  const surfaces: Office3dDoc['surfaces'] = {}
  for (const [key, v] of Object.entries(input.surfaces)) {
    if (!isId(key) || !isObject(v)) return null
    const out: Finish3d = {}
    for (const [slot, category] of [['wall', 'wallpaper'], ['floor', 'floor']] as const) {
      const id = v[slot]
      if (id === undefined) continue
      if (!isId(id) || shopItem(id)?.category !== category || !shop.owned[id]) return null
      out[slot] = id
    }
    if (out.wall || out.floor) surfaces[key] = out
  }
  return { v: 1, items, base, rooms, surfaces, land: input.land === 1 ? 1 : 0, owned: prev.owned, ...(prev.giftDay ? { giftDay: prev.giftDay } : {}) }
}
