// 방 본뜨기 — 꾸민 방의 크기·벽지·바닥·가구 자리를 담아 두었다가 다른 곳에 놓는다. 이름과 방 단계는 담지 않는다.
// 본뜨기는 무료이고, 놓을 때 값은 하나씩 지어 놓을 때와 같다. 테스트: scripts/office3dPrints.test.mts
import { isInSeason, priceOf, shopItem } from './economy.ts'
import { BUILD_KINDS, cleanRoomName, extra3d, isPlaceable3d, ROOM_MAX, ROOM_MIN, roomCost, type BuildKind, type BuiltRoom3d, type Finish3d, type Placed3d, type Rot4, type Spot3d } from './office3d.ts'

export const PRINT_MAX = 12
const PRINT_ITEMS_MAX = 200
const PRINT_BASE_MAX = 100
/** x·z는 방의 북서쪽 모서리에서 잰다 */
export interface PrintItem3d extends Spot3d {
  itemId: string
}
export interface Print3d {
  id: string
  name: string
  kind: BuildKind
  /** 가로·세로 칸 */
  size: [w: number, d: number]
  finish: Finish3d
  items: PrintItem3d[]
  /** 처음부터 있던 가구 가운데 옮기거나 치운 것 */
  base?: Record<string, 'off' | Spot3d>
}

/** 처음부터 쓸 수 있는 본. 이름은 d3.print.<id> */
export const STARTERS = ['focus', 'rest', 'guest'] as const
const starter = (id: (typeof STARTERS)[number], size: [number, number], rows: readonly (readonly [itemId: string, x: number, z: number, rot?: Rot4])[]): Print3d => ({
  id, name: '', kind: 'free', size, finish: {}, items: rows.map(([itemId, x, z, rot = 0]) => ({ itemId, x, z, rot })),
})
export const STARTER_PRINTS: readonly Print3d[] = [
  starter('focus', [7, 6], [['d3-standDesk', 1.5, 1.5], ['d3-standDesk', 5.5, 1.5], ['d3-files', 0.75, 4.75, 1], ['d3-moonLamp', 6.25, 4.75], ['d3-planter', 5.5, 3.5]]),
  starter('rest', [7, 6], [['d3-armchair', 1.25, 1.25], ['d3-rocking', 5.75, 1.5, 3], ['d3-sideTable', 2.5, 1.25], ['d3-pouf', 1.5, 3.25], ['d3-plantShelf', 1.25, 4.75, 2], ['d3-moonLamp', 6.25, 4.5]]),
  starter('guest', [8, 6], [['d3-cornerSofa', 1.75, 1.75], ['d3-lowTable', 4.25, 1.75], ['d3-armchair', 6.5, 1.5, 3], ['d3-drinkCart', 7, 4.5, 3], ['d3-moonLamp', 0.75, 4.75], ['d3-planter', 5.25, 4.75]]),
]

/** 놓을 때의 값 */
export interface Quote3d {
  room: number
  /** 이미 가진 것으로 놓는 물건의 번째 */
  have: number[]
  /** 새로 사는 물건의 번째 */
  need: number[]
  needCost: number
  /** 살 수 없어 빠지는 물건의 번째 */
  locked: number[]
  /** 새로 사는 벽지·바닥 */
  finishes: string[]
  finishCost: number
}
interface QuoteInput {
  /** 가진 것 가운데 놓지 않은 개수 */
  leftOf: (itemId: string) => number
  hasFinish: (itemId: string) => boolean
  level: number
  tier: number
  /** 목표 이용권으로 짓는 방인지 */
  isFree: boolean
  /** 문 앞이라 빼는 물건의 번째 */
  out?: readonly number[]
}
/** 하나씩 살 때의 값. 지금 살 수 없으면 null */
export function priceNow3d(itemId: string, level: number, tier: number): number | null {
  const extra = extra3d(itemId)
  if (extra) return extra.from || level < extra.minLevel || tier < extra.minTier ? null : extra.price
  const item = shopItem(itemId)
  return item && isInSeason(item) && level >= item.minLevel ? priceOf(item) : null
}
export function quotePrint(print: Print3d, { leftOf, hasFinish, level, tier, isFree, out = [] }: QuoteInput): Quote3d {
  const [w, d] = print.size
  const q: Quote3d = { room: roomCost({ kind: print.kind, r: [0, 0, w, d], ...(isFree ? { isFree } : {}) }), have: [], need: [], needCost: 0, locked: [], finishes: [], finishCost: 0 }
  const left = new Map<string, number>()
  print.items.forEach(({ itemId }, i) => {
    if (out.includes(i)) return
    const n = left.get(itemId) ?? leftOf(itemId)
    left.set(itemId, n - 1)
    if (n > 0) return q.have.push(i)
    const price = priceNow3d(itemId, level, tier)
    if (price === null) return q.locked.push(i)
    q.need.push(i)
    q.needCost += price
  })
  for (const id of [print.finish.wall, print.finish.floor]) {
    const price = id && !hasFinish(id) ? priceNow3d(id, level, tier) : null
    if (!id || price === null) continue
    q.finishes.push(id)
    q.finishCost += price
  }
  return q
}
export const quoteTotal = (q: Quote3d) => q.room + q.needCost + q.finishCost

type Rect4 = readonly [number, number, number, number]
/** 방을 본뜬다. 마당 물건과 직원 자리는 담지 않고, 지을 수 없는 종류(업무 방·회의실…)는 빈 방에 가구만 담는다 */
export function takePrint(room: { kind: string; r: Rect4 }, floor: number, key: string, doc: { items: readonly Placed3d[]; surfaces: Record<string, Finish3d>; base: Record<string, 'off' | Spot3d> }, id: string, name: string): Print3d | null {
  const [a, b, c, d] = room.r
  const size: Print3d['size'] = [c - a, d - b]
  if (size.some((n) => n < ROOM_MIN || n > ROOM_MAX)) return null
  const isBuildable = (BUILD_KINDS as readonly string[]).includes(room.kind)
  const items = doc.items.filter((i) => i.floor === floor && i.x > a && i.x < c && i.z > b && i.z < d && !extra3d(i.itemId)?.isYard).slice(0, PRINT_ITEMS_MAX)
  const base = isBuildable ? Object.entries(doc.base).filter(([k]) => k.startsWith(`${key}/`)) : []
  // 다른 방으로 옮긴 기본 가구는 본뜬 방에서는 치운 것으로 둔다
  const moved = (v: 'off' | Spot3d) => (v !== 'off' && v.x > a && v.x < c && v.z > b && v.z < d ? { x: v.x - a, z: v.z - b, rot: v.rot } : ('off' as const))
  return {
    id, name: cleanRoomName(name), kind: isBuildable ? (room.kind as BuildKind) : 'free', size,
    finish: { ...doc.surfaces[key] },
    items: items.map(({ itemId, x, z, rot }) => ({ itemId, x: x - a, z: z - b, rot })),
    ...(base.length ? { base: Object.fromEntries(base.map(([k, v]) => [k.slice(key.length + 1), moved(v)])) } : {}),
  }
}
/** 본뜬 방을 그 자리에 놓은 모습. picked = 놓을 물건의 번째 */
export function layPrint(print: Print3d, floor: number, [a, b]: Rect4, picked: readonly number[], newId: () => string, isFree: boolean) {
  const [w, d] = print.size
  const room: BuiltRoom3d = { id: `built:${newId()}`, floor, kind: print.kind, r: [a, b, a + w, b + d], ...(isFree ? { isFree: true as const } : {}) }
  const items = picked.map((i): Placed3d => {
    const { itemId, x, z, rot } = print.items[i]
    return { uid: newId(), itemId, floor, x: x + a, z: z + b, rot }
  })
  const base = Object.fromEntries(Object.entries(print.base ?? {}).map(([k, v]) => [`${room.id}/${k}`, v === 'off' ? v : { x: v.x + a, z: v.z + b, rot: v.rot }]))
  return { room, items, base }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200 && v !== '__proto__'
/** 화면이 보낸 보관함을 다시 만든다. 이상하면 null */
export function checkPrints(input: unknown): Print3d[] | null {
  if (!Array.isArray(input) || input.length > PRINT_MAX) return null
  const out: Print3d[] = []
  for (const v of input as unknown[]) {
    if (!isObject(v) || !isId(v.id) || out.some((p) => p.id === v.id) || typeof v.name !== 'string' || !BUILD_KINDS.includes(v.kind as BuildKind)) return null
    if (!Array.isArray(v.size) || v.size.length !== 2 || !Array.from(v.size).every((n) => Number.isInteger(n) && n >= ROOM_MIN && n <= ROOM_MAX)) return null
    if (!Array.isArray(v.items) || v.items.length > PRINT_ITEMS_MAX || !isObject(v.finish)) return null
    const [w, d] = v.size as [number, number]
    const spotOf = (q: unknown): Spot3d | null => {
      if (!isObject(q)) return null
      const isIn = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isInteger(n * 4) && n >= 0 && n <= max
      return isIn(q.x, w) && isIn(q.z, d) && [0, 1, 2, 3].includes(q.rot as number) ? { x: q.x, z: q.z, rot: q.rot as Rot4 } : null
    }
    const items: PrintItem3d[] = []
    for (const q of v.items as unknown[]) {
      const spot = spotOf(q)
      const itemId = isObject(q) ? q.itemId : null
      if (!spot || !isId(itemId) || !isPlaceable3d(itemId) || extra3d(itemId)?.isYard) return null
      items.push({ itemId, ...spot })
    }
    const finish: Finish3d = {}
    for (const [slot, category] of [['wall', 'wallpaper'], ['floor', 'floor']] as const) {
      const id = v.finish[slot]
      if (id === undefined) continue
      if (!isId(id) || shopItem(id)?.category !== category) return null
      finish[slot] = id
    }
    const from = v.base ?? {}
    if (!isObject(from) || Object.keys(from).length > PRINT_BASE_MAX) return null
    const base: NonNullable<Print3d['base']> = {}
    for (const [k, q] of Object.entries(from)) {
      const spot = q === 'off' ? q : spotOf(q)
      if (!isId(k) || !spot) return null
      base[k] = spot
    }
    out.push({ id: v.id, name: cleanRoomName(v.name), kind: v.kind as BuildKind, size: [w, d], finish, items, ...(Object.keys(base).length ? { base } : {}) })
  }
  return out
}
