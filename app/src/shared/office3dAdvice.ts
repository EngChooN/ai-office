// 조언 한 줄 — 지금 가장 도움이 되는 것 하나만 짚는다. 실제 업무 기록으로만 고르고, 직원이 허락을 묻는 일은 그 직원의 알림이 있어 되풀이하지 않는다.
// 같은 조언은 하루 한 번: 닫거나, 눌러서 갔거나, 해결되면 그날은 다시 나오지 않는다. 테스트: scripts/office3dPaper.test.mts
import type { Site3dInfo } from './office3dSites.ts'
import type { Starts3d } from './office3dStarts.ts'
import type { Staff, Task } from './types.ts'

export type Advice =
  | { key: 'stuck'; taskId: string; staffId: string | null; title: string; n: number }
  | { key: 'review'; staffId: string | null; n: number }
  | { key: 'load'; staffId: string; name: string; n: number; idle: number }
  | { key: 'budget'; percent: number }
  | { key: 'goal'; labId: string; name: string; step: string }
export type AdviceKey = Advice['key']

const DAY_MS = 86_400_000
export const REVIEW_MANY = 3
export const LOAD_MANY = 4
export const BUDGET_PART = 0.8

export interface AdviceIn {
  tasks: readonly Task[]
  staff: readonly Pick<Staff, 'id' | 'name' | 'status' | 'isPractice'>[]
  sites: readonly Pick<Site3dInfo, 'id' | 'name' | 'isEnded'>[]
  starts: Starts3d | undefined
  /** 대표가 정한 이번 달 예산에서 쓴 몫. 정하지 않았으면 null */
  budget: number | null
  now: number
}
/** 지금 할 만한 조언, 급한 순서대로 */
export function advicesOf({ tasks, staff, sites, starts, budget, now }: AdviceIn): Advice[] {
  const out: Advice[] = []
  const mine = tasks.filter((x) => !x.isPractice)
  const tops = mine.filter((x) => !x.parentId)
  const isIdle = (id: string | null) => !!id && staff.some((s) => s.id === id && s.status === 'idle')

  // 멈춘 일: 오류로 할 일에 돌아왔거나, 담당이 쉬는데 하루 넘게 그대로인 것. 대표 답을 기다리는 일은 뺀다
  const stuck = tops
    .filter((x) => x.work?.state !== 'awaitingUser' && ((x.status === 'todo' && x.failure && now - x.failure.at > DAY_MS) || (x.status === 'doing' && isIdle(x.assigneeId) && now - x.updatedAt > DAY_MS)))
    .sort((a, b) => a.updatedAt - b.updatedAt)
  if (stuck.length) out.push({ key: 'stuck', taskId: stuck[0].id, staffId: stuck[0].assigneeId, title: stuck[0].title, n: stuck.length })

  const review = tops.filter((x) => x.status === 'review' && x.work?.state !== 'awaitingUser').sort((a, b) => a.updatedAt - b.updatedAt)
  if (review.length >= REVIEW_MANY) out.push({ key: 'review', staffId: review[0].assigneeId, n: review.length })

  const crew = staff.filter((s) => !s.isPractice)
  const waiting = (id: string) => mine.filter((x) => x.assigneeId === id && x.status === 'todo').length
  const idle = crew.filter((s) => s.status === 'idle' && !waiting(s.id)).length
  const [busy] = crew.map((s) => ({ s, n: waiting(s.id) })).sort((a, b) => b.n - a.n)
  if (busy && busy.n >= LOAD_MANY && idle) out.push({ key: 'load', staffId: busy.s.id, name: busy.s.name, n: busy.n, idle })

  if (budget !== null && budget >= BUDGET_PART) out.push({ key: 'budget', percent: Math.round(budget * 100) })

  const byId = new Map(tasks.map((x) => [x.id, x]))
  const goals = Object.entries(starts ?? {}).sort((a, b) => b[1].at - a[1].at)
  for (const [labId, start] of goals) {
    const site = sites.find((s) => s.id === labId)
    const steps = start.steps.flatMap((id) => byId.get(id) ?? [])
    // 하고 있거나 확인할 단계가 있으면 다음을 재촉하지 않는다
    if (!site || site.isEnded || steps.some((x) => x.status === 'doing' || x.status === 'review')) continue
    const next = steps.find((x) => x.status === 'todo')
    if (!next) continue
    out.push({ key: 'goal', labId, name: site.name, step: next.title })
    break
  }
  return out
}

/** 이 기기에서 오늘 보인 조언 */
export interface AdviceLog {
  day: string
  now: AdviceKey | null
  done: AdviceKey[]
}
export const EMPTY_ADVICE: AdviceLog = { day: '', now: null, done: [] }
/** 보이던 조언은 해결될 때까지 두고, 없으면 오늘 아직 안 나온 것 하나를 고른다. 바뀐 것이 없으면 받은 것을 그대로 돌려준다 */
export function nextAdvice(log: AdviceLog, all: readonly Advice[], day: string): AdviceLog {
  const today: AdviceLog = log.day === day ? log : { day, now: null, done: [] }
  if (today.now && all.some((a) => a.key === today.now)) return today
  const done = today.now ? [...today.done, today.now] : today.done
  const next = all.find((a) => !done.includes(a.key))?.key ?? null
  return today === log && next === null && !today.now ? log : { day, now: next, done }
}
/** 닫았거나 눌러서 갔다. 다음 조언은 바로 잇지 않는다 */
export const closeAdvice = (log: AdviceLog): AdviceLog => (log.now ? { ...log, now: null, done: [...log.done, log.now] } : log)
