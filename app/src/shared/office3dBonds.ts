// 직원 사이 — 함께한 회의와 나눠 맡은 업무에서 셈한다. 저장하지 않고, 실제 일 배정에는 쓰지 않는다. 테스트: scripts/office3dWishes.test.mts
import type { Meeting, Task } from './types.ts'

/** 1 = 친한 사이, 2 = 단짝 */
export type BondLevel = 1 | 2
export interface Bond3d {
  a: string
  b: string
  level: BondLevel
  score: number
}
const MEETING = 3
/** 맡긴 직원과 맡은 직원 */
const HANDOFF = 2
/** 같은 업무를 나눠 맡은 직원끼리 */
const SHARED = 1
const CLOSE = 4
const BEST = 12

type TaskIn = Pick<Task, 'id' | 'parentId' | 'assigneeId'>
type MeetingIn = Pick<Meeting, 'participantIds'>

/** 친한 사이부터 순서대로 */
export function bondsOf(staffIds: readonly string[], tasks: readonly TaskIn[], meetings: readonly MeetingIn[]): Bond3d[] {
  const here = new Set(staffIds)
  const scores = new Map<string, Bond3d>()
  const add = (a: string | null | undefined, b: string | null | undefined, n: number) => {
    if (!a || !b || a === b || !here.has(a) || !here.has(b)) return
    const [p, q] = a < b ? [a, b] : [b, a]
    const key = JSON.stringify([p, q])
    const bond = scores.get(key) ?? { a: p, b: q, level: 1, score: 0 }
    bond.score += n
    scores.set(key, bond)
  }
  const addAll = (ids: readonly string[], n: number) => ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => add(a, b, n)))
  for (const m of meetings) addAll([...new Set(m.participantIds)], MEETING)
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const helpers = new Map<string, Set<string>>()
  for (const t of tasks) {
    if (!t.parentId || !t.assigneeId) continue
    add(byId.get(t.parentId)?.assigneeId, t.assigneeId, HANDOFF)
    const group = helpers.get(t.parentId) ?? new Set()
    helpers.set(t.parentId, group.add(t.assigneeId))
  }
  for (const group of helpers.values()) addAll([...group], SHARED)
  return [...scores.values()]
    .filter((x) => x.score >= CLOSE)
    .map((x): Bond3d => ({ ...x, level: x.score >= BEST ? 2 : 1 }))
    .sort((x, y) => y.score - x.score || (x.a + x.b < y.a + y.b ? -1 : 1))
}

/** 직원마다 친한 동료 */
export function friendsOf(bonds: readonly Bond3d[]): Map<string, Map<string, BondLevel>> {
  const out = new Map<string, Map<string, BondLevel>>()
  const put = (a: string, b: string, level: BondLevel) => out.set(a, (out.get(a) ?? new Map<string, BondLevel>()).set(b, level))
  for (const { a, b, level } of bonds) {
    put(a, b, level)
    put(b, a, level)
  }
  return out
}
