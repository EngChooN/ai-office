// 목표 고르기 — 목표를 고르면 프로젝트와 담당 직원, 할 일 카드가 준비된다. 일은 대표가 '시작'을 눌러야 시작한다.
// 보상은 할 일마다 한 번, 다 이루면 한 번. 세 가지를 끝내면 방 하나를 무료로 짓는다. 테스트: scripts/office3dSites.test.mts
import { roomCells, type BuildKind, type BuiltRoom3d, type Office3dDoc } from './office3d.ts'
import { isWorked, START_KEYS, type StartKey } from './office3dSites.ts'
import type { Task } from './types.ts'

const MAN = 10_000
export const START_STEP_COINS = 500 * MAN
export const START_DONE_COINS = 3000 * MAN
/** 할 일 보상을 주는 가장 많은 수 (할 일을 계속 더해 코인을 벌지 않게) */
export const PAID_STEPS_MAX = 5
export const PASS_AFTER = 3
/** 무료 방의 가장 긴 두 변 */
export const PASS_SIZE = [8, 6] as const
export const STEP_MAX = 12
export const STEP_TITLE_MAX = 60
export const TOPIC_MAX = 60
export const START_STEPS = [1, 2, 3, 4, 5] as const

export interface Start3d {
  key: StartKey
  /** 할 일 카드의 id, 차례대로 */
  steps: string[]
  /** 보상을 받은 할 일 */
  paid: string[]
  /** 다 이룬 보상을 받았다 */
  isDone?: true
  at: number
}
export type Starts3d = Record<string, Start3d>

/** 마켓 직원 id와, 이미 있으면 새로 뽑지 않을 직무. by = 다섯 할 일을 맡는 차례 */
export interface StartPlan {
  crew: readonly { market: string; roles: readonly string[] }[]
  by: readonly number[]
  room: BuildKind
}
const planner = { market: 'planner', roles: ['기획자'] }
const maker = { market: 'frontend', roles: ['프론트엔드 개발자', '백엔드 개발자'] }
const seller = { market: 'marketer', roles: ['마케터'] }
const artist = { market: 'designer', roles: ['디자이너'] }
const reader = { market: 'researcher', roles: ['리서처'] }
export const START_PLANS: Record<StartKey, StartPlan> = {
  app: { crew: [planner, maker], by: [0, 1, 1, 1, 0], room: 'lab' },
  shop: { crew: [seller, artist], by: [0, 0, 0, 1, 0], room: 'studio' },
  write: { crew: [reader, seller], by: [0, 0, 1, 1, 0], room: 'cafe' },
  study: { crew: [reader], by: [0, 0, 0, 0, 0], room: 'archive' },
  life: { crew: [reader], by: [0, 0, 0, 0, 0], room: 'garden' },
  free: { crew: [], by: [], room: 'lounge' },
}
export interface StartInput {
  key: StartKey
  what: string
  who: string
  /** 직접 정하기에서 적은 할 일 */
  steps?: string[]
  /** 직접 정하기에서 고른 담당 */
  staffId?: string | null
  /** 말로 적어 만들기에서 확인한 계획 — 있으면 정해 둔 담당·할 일 대신 이대로 만든다 */
  plan?: StartPlanInput
}
export interface StartPlanInput {
  goal: string
  /** 첫 사람이 리더 */
  memberIds: string[]
  tasks: { title: string; detail: string; doneWhen: string; staffId: string | null }[]
}
export interface StartResult {
  ok: boolean
  message: string
  labId?: string
}
export type StepEdit = { add: string } | { remove: string }

const clean = (v: unknown, max: number) => (typeof v === 'string' ? [...v.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').trim()].slice(0, max).join('').trim() : '')
export const cleanStep = (v: unknown) => clean(v, STEP_TITLE_MAX)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max).trim() : '')
function checkPlan(v: unknown): StartPlanInput | null {
  if (typeof v !== 'object' || v === null) return null
  const { goal, memberIds, tasks } = v as Record<string, unknown>
  const ids = Array.isArray(memberIds) ? memberIds.filter((x): x is string => typeof x === 'string').slice(0, STEP_MAX) : []
  const list = (Array.isArray(tasks) ? tasks : [])
    .slice(0, STEP_MAX)
    .map((x) => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {}))
    .map((x) => ({ title: cleanStep(x.title), detail: text(x.detail, 2000), doneWhen: text(x.doneWhen, 300), staffId: typeof x.staffId === 'string' ? x.staffId : null }))
    .filter((x) => x.title)
  return list.length ? { goal: text(goal, 300), memberIds: ids, tasks: list } : null
}
export function checkStart(v: unknown): StartInput | null {
  if (typeof v !== 'object' || v === null) return null
  const { key, what, who, steps, staffId, plan } = v as Record<string, unknown>
  if (!START_KEYS.includes(key as StartKey) || !clean(what, TOPIC_MAX)) return null
  if (plan !== undefined) {
    const ok = checkPlan(plan)
    return ok && { key: key as StartKey, what: clean(what, TOPIC_MAX), who: '', plan: ok }
  }
  const list = Array.isArray(steps) ? steps.map(cleanStep).filter(Boolean).slice(0, STEP_MAX) : []
  if (key === 'free' && !list.length) return null
  return { key: key as StartKey, what: clean(what, TOPIC_MAX), who: clean(who, TOPIC_MAX), ...(key === 'free' ? { steps: list, staffId: typeof staffId === 'string' ? staffId : null } : {}) }
}

/** 새로 받을 보상. 받을 것이 없으면 null */
export function payStarts(starts: Starts3d | undefined, tasks: ReadonlyMap<string, Task>): { starts: Starts3d; pays: { labId: string; taskId: string | null; coins: number }[] } | null {
  const pays: { labId: string; taskId: string | null; coins: number }[] = []
  const next: Starts3d = {}
  for (const [labId, s] of Object.entries(starts ?? {})) {
    const cards = s.steps.flatMap((id) => tasks.get(id) ?? [])
    const fresh = cards.filter((x) => isWorked(x) && !s.paid.includes(x.id)).slice(0, Math.max(0, PAID_STEPS_MAX - s.paid.length))
    pays.push(...fresh.map((x) => ({ labId, taskId: x.id, coins: START_STEP_COINS })))
    const paid = [...s.paid, ...fresh.map((x) => x.id)]
    // 할 일을 줄여서 바로 다 이룬 것으로 만들지 못하게 세 가지는 해야 한다
    const isDone = !s.isDone && paid.length >= PASS_AFTER && cards.length > 0 && cards.every((x) => x.status === 'done')
    if (isDone) pays.push({ labId, taskId: null, coins: START_DONE_COINS })
    next[labId] = { ...s, paid, ...(isDone ? { isDone: true } : {}) }
  }
  return pays.length ? { starts: next, pays } : null
}

/** 받은 무료 방 이용권 (방 종류마다) */
export const passesOf = (starts: Starts3d | undefined, kind: BuildKind) => Object.values(starts ?? {}).filter((s) => s.paid.length >= PASS_AFTER && START_PLANS[s.key].room === kind).length
/** 남은 이용권: 무료로 지은 방을 허물면 다시 쓸 수 있다 */
export const passesLeft = (doc: Pick<Office3dDoc, 'starts' | 'rooms'>, kind: BuildKind) => passesOf(doc.starts, kind) - doc.rooms.filter((r) => r.isFree && r.kind === kind).length
export function fitsPass(r: BuiltRoom3d['r']) {
  const [w, d] = [r[2] - r[0], r[3] - r[1]]
  return Math.max(w, d) <= PASS_SIZE[0] && Math.min(w, d) <= PASS_SIZE[1] && roomCells(r) <= PASS_SIZE[0] * PASS_SIZE[1]
}
export const arePassesOk = (doc: Pick<Office3dDoc, 'starts' | 'rooms'>) => doc.rooms.every((r) => !r.isFree || (fitsPass(r.r) && passesLeft(doc, r.kind) >= 0))
