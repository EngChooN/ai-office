// 직원의 취향 — 쉴 때 가는 곳·쓰는 기구·몸짓·혼잣말·소원만 달라진다. 업무를 시키는 글에는 절대 넣지 않는다 (직원끼리의 잡담을 쓸 때만 쓴다: officeLife.ts).
// 정하지 않은 직원은 번호로 두 가지가 저절로 정해지고, 대표가 바꾼 것만 저장한다. 테스트: scripts/office3dTastes.test.mts
import { hashOf } from './hash.ts'
import type { WishKind } from './office3dWishes.ts'

export const TASTES = ['plant', 'morning', 'night', 'chatty', 'quiet', 'sporty', 'coffee', 'game', 'book', 'music', 'tidy', 'nap'] as const
export type Taste = (typeof TASTES)[number]
export type TastePair = readonly [Taste, Taste]
export type Tastes3d = Record<string, TastePair>

/** 함께 가질 수 없는 취향 */
const CLASH: readonly TastePair[] = [['morning', 'night'], ['chatty', 'quiet']]
export const isClash = (a: Taste, b: Taste) => a === b || CLASH.some(([p, q]) => (p === a && q === b) || (p === b && q === a))

interface Like {
  /** 먼저 쓰러 가는 놀이 기구 모형 */
  toys?: readonly string[]
  /** 들르러 가는 곳 (furniture.ts Stop3d의 act) */
  stops?: readonly string[]
  /** 자주 하는 쉬는 몸짓 (acts3d.ts RestAct) */
  acts?: readonly string[]
  /** 새로 놓으면 반기는 물건: 갈래와 모형 */
  cats?: readonly string[]
  models?: readonly string[]
  wish: WishKind
  /** 이 시간에만 그 이야기를 한다 [부터, 까지) */
  hours?: readonly [number, number]
}
export const LIKES: Record<Taste, Like> = {
  plant: { stops: ['water'], acts: ['gaze'], cats: ['plant'], wish: 'plant' },
  morning: { stops: ['view'], acts: ['stretch'], models: ['floorLamp', 'lamp'], wish: 'light', hours: [6, 12] },
  night: { stops: ['view'], acts: ['gaze'], cats: ['light'], wish: 'light', hours: [18, 30] },
  chatty: { toys: ['boardGame', 'foosball', 'karaoke', 'photoBooth'], stops: ['cooler', 'snack'], acts: ['giggle'], models: ['lowTable', 'barTable'], wish: 'yard' },
  quiet: { toys: ['easel', 'footBath'], stops: ['view', 'shelf'], acts: ['gaze'], models: ['booth', 'armchair', 'eggChair'], wish: 'chair' },
  sporty: { toys: ['punch', 'yoga', 'climbWall', 'gymBike', 'golf', 'pingpong', 'hoopGame', 'miniTramp'], acts: ['stretch'], models: ['treadmill'], wish: 'fun' },
  coffee: { stops: ['coffee', 'vending'], acts: ['hum'], models: ['coffee', 'drinkCart'], wish: 'rest' },
  game: { toys: ['pool', 'dart', 'foosball', 'vrBooth', 'claw', 'boardGame', 'airHockey', 'danceMachine'], acts: ['phone'], models: ['arcade'], wish: 'fun' },
  book: { stops: ['shelf'], acts: ['gaze'], models: ['shelf', 'files'], wish: 'desk' },
  music: { toys: ['piano', 'drum', 'karaoke', 'danceMachine'], acts: ['hum', 'dance'], models: ['guitar', 'musicBox'], wish: 'fun' },
  tidy: { stops: ['printer', 'whiteboard'], acts: ['stretch'], cats: ['store'], wish: 'finish' },
  nap: { toys: ['massage'], acts: ['yawn'], models: ['sleepPod', 'beanbag', 'cornerSofa', 'rocking', 'tepee'], wish: 'rest' },
}

/** 그 직원의 취향 두 가지 */
export function tastesOf(id: string, saved?: Tastes3d): TastePair {
  if (saved && Object.hasOwn(saved, id)) return saved[id]
  const [a, ...rest] = [...TASTES].sort((p, q) => hashOf(`${id}/taste/${p}`) - hashOf(`${id}/taste/${q}`))
  return [a, rest.find((b) => !isClash(a, b))!]
}
/** 하나를 새로 고른다: 먼저 고른 것을 밀어내고, 어울리지 않는 것이 남으면 그것부터 뺀다. 이미 고른 것이면 그대로 */
export function withTaste(now: TastePair, pick: Taste): TastePair {
  if (now.includes(pick)) return now
  const keep = isClash(now[1], pick) ? now[0] : now[1]
  return [keep, pick]
}
export const likesToy = (tastes: readonly Taste[], model: string) => tastes.some((k) => LIKES[k].toys?.includes(model))
/** 새로 놓은 물건을 반길 만한지 */
export const likesItem = (tastes: readonly Taste[], model: string, cat: string | undefined) => likesToy(tastes, model) || tastes.some((k) => LIKES[k].models?.includes(model) || (!!cat && LIKES[k].cats?.includes(cat)))
/** 지금 이야기할 만한 취향 */
export const tasteAt = (tastes: readonly Taste[], hour: number) => tastes.filter((k) => {
  const { hours } = LIKES[k]
  return !hours || (hour >= hours[0] && hour < hours[1]) || hour + 24 < hours[1]
})

const MAX_TASTES = 300
/** 화면이 보낸 것을 다시 만든다. 이상하면 null */
export function checkTastes(input: unknown): Tastes3d | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input) || Object.keys(input).length > MAX_TASTES) return null
  const out: Tastes3d = {}
  for (const [id, v] of Object.entries(input)) {
    if (!id || id.length > 200 || id === '__proto__' || !Array.isArray(v) || v.length !== 2 || !v.every((k) => (TASTES as readonly unknown[]).includes(k))) return null
    const [a, b] = v as [Taste, Taste]
    if (isClash(a, b)) return null
    out[id] = [a, b]
  }
  return out
}
