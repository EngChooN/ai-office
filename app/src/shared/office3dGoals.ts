// 도전 과제 — 3D 사무실에서 이룬 것(도감·소원·방·땅·마당·친한 사이·계절·동네)을 세어 단계마다 코인을 준다.
// 상점의 업적은 일한 기록을 세고, 여기서는 사무실만 센다. 기한도 벌칙도 없다. 테스트: scripts/office3dGrowth.test.mts
import { EXTRAS_3D, type Office3dDoc } from './office3d.ts'
import { grantedOf } from './office3dWishes.ts'

const MAN = 10_000
export const GOAL_KEYS = ['dex', 'wish', 'pal', 'yard', 'room', 'grade', 'land', 'season', 'town'] as const
export type GoalKey = (typeof GOAL_KEYS)[number]
/** 팔지 않는 가구의 수 (도전 과제 보상은 빼고) */
export const DEX_TOTAL = EXTRAS_3D.filter((e) => e.from && e.from !== 'goal').length
/** [이만큼, 보상] */
const STEPS: Record<GoalKey, readonly (readonly [need: number, coins: number])[]> = {
  dex: [[3, 300 * MAN], [8, 800 * MAN], [DEX_TOTAL, 2000 * MAN]],
  wish: [[1, 100 * MAN], [10, 500 * MAN], [30, 1500 * MAN]],
  pal: [[1, 100 * MAN], [5, 500 * MAN]],
  yard: [[5, 200 * MAN], [20, 800 * MAN]],
  room: [[1, 300 * MAN], [3, 1000 * MAN]],
  grade: [[1, 300 * MAN], [5, 1500 * MAN]],
  land: [[1, 500 * MAN], [3, 2000 * MAN]],
  season: [[1, 200 * MAN], [4, 1500 * MAN]],
  town: [[2, 500 * MAN], [4, 2000 * MAN]],
}
export interface Goal3d {
  /** wish.10 */
  id: string
  key: GoalKey
  need: number
  coins: number
}
export const GOALS_3D: readonly Goal3d[] = GOAL_KEYS.flatMap((key) => STEPS[key].map(([need, coins]) => ({ id: `${key}.${need}`, key, need, coins })))
export const goal3d = (id: string) => GOALS_3D.find((g) => g.id === id)

type Doc = Pick<Office3dDoc, 'items' | 'rooms' | 'grades' | 'land' | 'owned' | 'wishes' | 'seasons' | 'goals'>
export type GoalCounts = Record<GoalKey, number>
/** 지금까지 이룬 수. pals = 친한 사이의 수, town = 동네 단계 */
export function goalCounts(doc: Doc, { pals, town }: { pals: number; town: number }): GoalCounts {
  return {
    dex: EXTRAS_3D.filter((e) => e.from && e.from !== 'goal' && doc.owned[e.id]).length,
    wish: grantedOf(doc.wishes),
    pal: pals,
    yard: doc.items.filter((i) => i.floor === 0).length,
    room: doc.rooms.length,
    grade: Object.keys(doc.grades).length,
    land: doc.land,
    season: new Set(doc.seasons).size,
    town,
  }
}
export const isGoalDone = (doc: Pick<Office3dDoc, 'goals'>, id: string) => !!doc.goals?.includes(id)
export const canClaim = (doc: Doc, goal: Goal3d, counts: GoalCounts) => !isGoalDone(doc, goal.id) && counts[goal.key] >= goal.need
/** 갈래마다 지금 할 단계 하나. 다 이뤘으면 마지막 단계 */
export const goalsNow = (doc: Pick<Office3dDoc, 'goals'>): Goal3d[] =>
  GOAL_KEYS.map((key) => {
    const steps = GOALS_3D.filter((g) => g.key === key)
    return steps.find((g) => !isGoalDone(doc, g.id)) ?? steps[steps.length - 1]
  })

/** 과제를 이만큼 이루면 오는 가구 */
export const GOAL_ITEMS: readonly (readonly [done: number, itemId: string])[] = [[5, 'd3-starLamp'], [12, 'd3-crystalGlobe'], [GOALS_3D.length, 'd3-crown']]
/** 보상을 받은 것으로 적고, 이번에 함께 오는 가구를 알려 준다 */
export function withGoalDone<D extends Doc>(doc: D, id: string): { doc: D; itemId: string | null } {
  if (isGoalDone(doc, id)) return { doc, itemId: null }
  const goals = [...(doc.goals ?? []), id]
  const itemId = GOAL_ITEMS.find(([n]) => n === goals.length)?.[1] ?? null
  return { doc: { ...doc, goals, ...(itemId ? { owned: { ...doc.owned, [itemId]: (doc.owned[itemId] ?? 0) + 1 } } : {}) }, itemId }
}
export const nextGoalItem = (doc: Pick<Office3dDoc, 'goals'>) => GOAL_ITEMS.find(([n]) => n > (doc.goals?.length ?? 0)) ?? null
