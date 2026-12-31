// 3D 사무실의 공사 — 회사가 커지거나 방·땅이 늘면 바로 완성되지 않고 시간이 걸린다.
// 언제 시작해 얼마나 걸리는지만 적는다(메인이 기록). 공사 중에는 예전 모습 그대로 쓰므로 직원·업무·값·평판에는 영향이 없다.
// 테스트: scripts/office3dWorks.test.mts
import type { Grade3d, Land3d, Office3dDoc } from './office3d.ts'
import { levelRowOf, officeOf } from './officeLevel.ts'

/** 'level' · 'room:<방 id>' · 'grade:<roomKey>' · 'land:<번호>' */
export interface Work3d {
  /** 시작한 시각 */
  at: number
  /** 걸리는 시간 */
  ms: number
  /** 레벨 공사: 공사가 끝날 때까지 보일 레벨 */
  from?: number
}
export type Works3d = Record<string, Work3d>

const MIN = 60_000
export const WORK_MS = { level: 10 * MIN, building: 30 * MIN, land: 10 * MIN, room: 3 * MIN } as const
/** 기초 → 뼈대 → 벽 → 마감 */
export const WORK_STEPS = 4
export type WorkStep = 0 | 1 | 2 | 3

type DocIn = Pick<Office3dDoc, 'rooms' | 'land' | 'grades' | 'works'>

export const workOf = (doc: Pick<Office3dDoc, 'works'>, key: string, now: number): Work3d | null => {
  const w = doc.works?.[key]
  return w && now < w.at + w.ms ? w : null
}
/** 이어 보는 기기의 시계가 조금 늦어도 처음 단계부터 */
const partOf = (w: Work3d, now: number) => Math.min(1, Math.max(0, (now - w.at) / w.ms))
export const stepOf = (w: Work3d, now: number) => Math.min(WORK_STEPS - 1, Math.floor(partOf(w, now) * WORK_STEPS)) as WorkStep
export const percentOf = (w: Work3d, now: number) => Math.round(partOf(w, now) * 100)
export const leftMs = (w: Work3d, now: number) => Math.min(w.ms, Math.max(0, w.at + w.ms - now))

const liveOf = (works: Works3d | undefined, now: number): Works3d => Object.fromEntries(Object.entries(works ?? {}).filter(([, w]) => now < w.at + w.ms))
/** 모습이 다음으로 바뀌는 시각. 공사가 없으면 null */
export function nextChange(works: Works3d | undefined, now: number): number | null {
  const all = Object.values(liveOf(works, now)).map((w) => w.at + ((stepOf(w, now) + 1) * w.ms) / WORK_STEPS)
  return all.length ? Math.min(...all) : null
}

/** 지금 보일 레벨: 공사 중이면 아직 예전 레벨 */
export function shownLevel(level: number, doc: Pick<Office3dDoc, 'works'> | null | undefined, now: number): number {
  const from = doc && workOf(doc, 'level', now)?.from
  return from ? Math.min(level, from) : level
}
/** 지금 보일 문서: 공사가 끝나지 않은 땅과 방 단계는 아직 예전 모습 */
export function shownDoc<D extends DocIn>(doc: D, now: number): D {
  if (!nextChange(doc.works, now)) return doc
  let { land } = doc
  for (let n = 1; n <= doc.land; n++)
    if (workOf(doc, `land:${n}`, now)) {
      land = (n - 1) as Land3d
      break
    }
  const grades: Record<string, Grade3d> = {}
  for (const [key, g] of Object.entries(doc.grades)) {
    if (!workOf(doc, `grade:${key}`, now)) grades[key] = g
    else if (g === 3) grades[key] = 2
  }
  return { ...doc, land, grades }
}

/** 레벨이 올랐을 때. 공사 중에 또 오르면 처음 모습에서 한 번에 짓는다 */
export function withLevelWork<D extends Pick<Office3dDoc, 'works'>>(doc: D, was: number, level: number, now: number): D {
  const from = shownLevel(was, doc, now)
  const isBuilding = officeOf(from).floors !== officeOf(level).floors || levelRowOf(from).exterior !== levelRowOf(level).exterior
  return { ...doc, works: { ...liveOf(doc.works, now), level: { at: now, ms: isBuilding ? WORK_MS.building : WORK_MS.level, from } } }
}
/** 방·땅·방 단계가 바뀐 만큼 공사를 시작하고, 끝났거나 없어진 것은 지운다 */
export function withDocWorks(prev: DocIn, next: Office3dDoc, now: number): Office3dDoc {
  const works = liveOf(prev.works, now)
  // 끝난 이사는 아직 못 본 장면을 나중에 보여 주려고 다음 레벨까지 남긴다
  if (prev.works?.level) works.level = prev.works.level
  const start = (key: string, ms: number) => {
    works[key] = { at: now, ms }
  }
  const had = new Set(prev.rooms.map((r) => r.id))
  const has = new Set(next.rooms.map((r) => r.id))
  for (const id of has) if (!had.has(id)) start(`room:${id}`, WORK_MS.room)
  for (const [key, g] of Object.entries(next.grades)) if (g > (prev.grades[key] ?? 0)) start(`grade:${key}`, WORK_MS.room)
  for (let n = prev.land + 1; n <= next.land; n++) start(`land:${n}`, WORK_MS.land)
  for (const key of Object.keys(works)) {
    const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)]
    const isGone = kind === 'room' ? !has.has(id) : kind === 'grade' ? (next.grades[id] ?? 0) < (prev.grades[id] ?? 0) || !next.grades[id] : kind === 'land' && Number(id) > next.land
    if (isGone) delete works[key]
  }
  const { works: _, ...rest } = next
  return Object.keys(works).length ? { ...rest, works } : rest
}
