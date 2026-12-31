// 프로젝트 건물 — 프로젝트 하나가 회사 옆 건물 한 채로 자란다. 끝낸 업무의 크기를 벽돌로 세고, 모두 업무 기록에서 계산한다(AI를 부르지 않는다).
// 화면과 메인이 함께 쓰는 계산만 둔다. 테스트: scripts/office3dSites.test.mts
import type { Office3dDoc } from './office3d.ts'
import type { Lab, Task } from './types.ts'

export const SITE_KINDS = ['rocket', 'market', 'books', 'stars', 'garden', 'park'] as const
export type SiteKind = (typeof SITE_KINDS)[number]
export const SITE_COLORS = ['blue', 'coral', 'yellow', 'green', 'violet'] as const
export type SiteColor = (typeof SITE_COLORS)[number]
export const SITE_DECOS = ['flowers', 'bench', 'flags', 'lamps'] as const
export type SiteDeco = (typeof SITE_DECOS)[number]

/** 색을 고르지 않았을 때 */
export const COLOR_OF_KIND: Record<SiteKind, SiteColor> = { rocket: 'blue', market: 'coral', books: 'coral', stars: 'violet', garden: 'green', park: 'yellow' }

/** 대표가 고른 건물 모습 */
export interface SiteLook {
  kind?: SiteKind
  color?: SiteColor
  deco?: SiteDeco
  /** 간판을 떼었다 */
  noSign?: true
}
export interface Sites3d {
  look: Record<string, SiteLook>
  /** 직접 세우기로 고른 프로젝트. 남는 자리는 최근 순서로 채운다 */
  pins?: string[]
  /** 길가에서 뺀 프로젝트 */
  off?: string[]
  /** 이름표에 프로젝트 이름을 보이지 않는다 */
  isNameHidden?: true
  /** 자라는 장면을 이미 보여 준 단계. 한 번 자란 건물은 작아지지 않는다 */
  seen: Record<string, number>
}

/** 길가에 서는 건물 수 */
export const SITE_SLOTS = 6
/** 끝낸 업무 하나의 벽돌: 간단한 일 / 결과물이 나온 일 / 기획안을 세우거나 여러 직원이 나눈 일 */
export const BRICKS = { small: 1, normal: 3, big: 10 } as const
export type TaskSize = keyof typeof BRICKS
/** 표지판, 1단계 … 5단계에 드는 벽돌 */
export const SITE_STEPS = [3, 5, 15, 35, 70, 120] as const
export const SITE_TOP = 5
/** 프로젝트를 끝내면 마지막 장면(6)이 되는 가장 낮은 단계 */
export const FINALE_FROM = 3
export const FINALE = 6

type SiteTask = Pick<Task, 'id' | 'status' | 'labId' | 'assigneeId' | 'result' | 'updatedAt'> & Partial<Pick<Task, 'parentId' | 'plan' | 'artifacts' | 'resultFiles' | 'reworkAt' | 'isPractice'>>
type SiteLab = Pick<Lab, 'id' | 'name' | 'memberIds'> & Partial<Pick<Lab, 'endedAt' | 'isPractice'>>

/** kids = 나눠 맡긴 하위 업무 */
export function sizeOf(task: SiteTask, kids: readonly SiteTask[] = []): TaskSize {
  if (task.plan || new Set(kids.map((k) => k.assigneeId)).size > 1) return 'big'
  return task.artifacts?.length || task.resultFiles?.length ? 'normal' : 'small'
}
/** 손으로 완료 칸에 옮긴 카드는 직원이 한 일이 아니라 세지 않는다 */
export const isWorked = (task: Pick<SiteTask, 'status' | 'result' | 'isPractice'>) => task.status === 'done' && !!task.result && !task.isPractice

/** 벽돌로 정한 단계. -1 = 아직 표지판도 없다 */
export const stageOfBricks = (bricks: number) => SITE_STEPS.filter((n) => bricks >= n).length - 1

export interface Site3dInfo {
  id: string
  name: string
  kind: SiteKind
  color: SiteColor
  deco: SiteDeco | null
  hasSign: boolean
  /** 0 표지판, 1~5 단계, 6 마지막 장면 */
  stage: number
  bricks: number
  /** 다음 단계까지 남은 벽돌. 다 자랐거나 끝낸 프로젝트면 null */
  left: number | null
  /** 목표로 시작한 프로젝트의 할 일 */
  steps: { done: number; total: number } | null
  /** 다시 요청해서 고치는 중 */
  isRedo: boolean
  isEnded: boolean
  /** 함께한 직원, 많이 한 순서 */
  staffIds: string[]
  /** 결과물이 나온 업무, 최근 것부터 */
  resultIds: string[]
  /** 마지막으로 일이 끝난 때 */
  at: number
}

export function sitesOf(labs: readonly SiteLab[], tasks: readonly SiteTask[], doc: Pick<Office3dDoc, 'sites' | 'starts'>): Site3dInfo[] {
  const byLab = new Map<string, SiteTask[]>()
  const kids = new Map<string, SiteTask[]>()
  const push = (map: Map<string, SiteTask[]>, key: string, x: SiteTask) => {
    const list = map.get(key)
    if (list) list.push(x)
    else map.set(key, [x])
  }
  for (const x of tasks) {
    if (x.parentId) push(kids, x.parentId, x)
    if (x.labId) push(byLab, x.labId, x)
  }
  const out: Site3dInfo[] = []
  for (const lab of labs) {
    if (lab.isPractice) continue
    const all = byLab.get(lab.id) ?? []
    const done = all.filter(isWorked)
    // 나눠 맡긴 일은 맨 위 업무 하나로만 센다
    const tops = done.filter((x) => !x.parentId)
    const bricks = tops.reduce((n, x) => n + BRICKS[sizeOf(x, kids.get(x.id))], 0)
    const start = doc.starts?.[lab.id]
    const cards = start ? all.filter((x) => start.steps.includes(x.id)) : []
    // 직접 적은 할 일이 간단한 일이면 벽돌로만 센다
    const ups = cards.filter((x) => x.status === 'done' && (start?.key !== 'free' || (isWorked(x) && sizeOf(x, kids.get(x.id)) !== 'small')))
    const byStep = start ? (cards.length ? Math.floor((ups.length / cards.length) * SITE_TOP) : 0) : -1
    const look = doc.sites?.look[lab.id]
    const kind = look?.kind ?? (start ? KIND_OF_START[start.key] : 'park')
    const seen = Math.min(SITE_TOP, doc.sites?.seen[lab.id] ?? -1)
    let stage = Math.max(byStep, stageOfBricks(bricks), seen)
    if (stage < 0) continue
    const isEnded = !!lab.endedAt
    if (isEnded && stage >= FINALE_FROM) stage = FINALE
    const count = new Map<string, number>()
    for (const x of done) if (x.assigneeId) count.set(x.assigneeId, (count.get(x.assigneeId) ?? 0) + 1)
    out.push({
      id: lab.id,
      name: lab.name,
      kind,
      color: look?.color ?? COLOR_OF_KIND[kind],
      deco: look?.deco ?? null,
      hasSign: !look?.noSign,
      stage,
      bricks,
      left: isEnded || stage >= SITE_TOP ? null : Math.max(1, SITE_STEPS[stage + 1] - bricks),
      steps: start ? { done: cards.filter((x) => x.status === 'done').length, total: cards.length } : null,
      isRedo: all.some((x) => x.reworkAt && (x.status === 'todo' || x.status === 'doing')),
      isEnded,
      staffIds: [...count].sort((a, b) => b[1] - a[1]).map(([id]) => id),
      resultIds: done.filter((x) => x.artifacts?.length || x.resultFiles?.length).sort((a, b) => b.updatedAt - a.updatedAt).map((x) => x.id),
      at: Math.max(start?.at ?? 0, ...done.map((x) => x.updatedAt)),
    })
  }
  return out.sort((a, b) => b.at - a.at)
}

/** 길가에 세울 건물: 직접 고른 것, 남는 자리는 최근 것 */
export function shownSites(all: readonly Site3dInfo[], doc: Pick<Office3dDoc, 'sites'>): Site3dInfo[] {
  const { pins = [], off = [] } = doc.sites ?? {}
  const picked = pins.flatMap((id) => all.find((s) => s.id === id) ?? [])
  return [...picked, ...all.filter((s) => !pins.includes(s.id) && !off.includes(s.id))].slice(0, SITE_SLOTS)
}

/** 자라는 장면을 보여 줄 건물. 처음 켠 날은 이미 있던 기록을 한꺼번에 보여 주지 않는다 */
export const grownSites = (sites: readonly Site3dInfo[], doc: Pick<Office3dDoc, 'sites'>): Site3dInfo[] => (doc.sites ? sites.filter((s) => s.stage > (doc.sites?.seen[s.id] ?? 0)) : [])

export const START_KEYS = ['app', 'shop', 'write', 'study', 'life', 'free'] as const
export type StartKey = (typeof START_KEYS)[number]
export const KIND_OF_START: Record<StartKey, SiteKind> = { app: 'rocket', shop: 'market', write: 'books', study: 'stars', life: 'garden', free: 'park' }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isOneOf = <V extends string>(list: readonly V[], v: unknown): v is V => list.includes(v as V)
const MAX_SITES = 500
const isKey = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200 && v !== '__proto__'
/** 화면이 보낸 건물 모습을 다시 만든다. 모르는 값이 있으면 null */
export function checkSites(v: unknown): Sites3d | null {
  if (!isRecord(v) || !isRecord(v.look) || !isRecord(v.seen) || Object.keys(v.look).length > MAX_SITES || Object.keys(v.seen).length > MAX_SITES) return null
  const look: Sites3d['look'] = {}
  for (const [id, x] of Object.entries(v.look)) {
    if (!isKey(id) || !isRecord(x)) return null
    if ((x.kind !== undefined && !isOneOf(SITE_KINDS, x.kind)) || (x.color !== undefined && !isOneOf(SITE_COLORS, x.color)) || (x.deco !== undefined && !isOneOf(SITE_DECOS, x.deco))) return null
    look[id] = { ...(x.kind ? { kind: x.kind } : {}), ...(x.color ? { color: x.color } : {}), ...(x.deco ? { deco: x.deco } : {}), ...(x.noSign === true ? { noSign: true } : {}) }
  }
  const seen: Sites3d['seen'] = {}
  for (const [id, n] of Object.entries(v.seen)) {
    if (!isKey(id) || typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > FINALE) return null
    seen[id] = n
  }
  if (v.pins !== undefined && (!Array.isArray(v.pins) || v.pins.length > SITE_SLOTS || !v.pins.every(isKey))) return null
  if (v.off !== undefined && (!Array.isArray(v.off) || v.off.length > MAX_SITES || !v.off.every(isKey))) return null
  return { look, seen, ...(Array.isArray(v.off) && v.off.length ? { off: [...new Set(v.off as string[])] } : {}), ...(Array.isArray(v.pins) && v.pins.length ? { pins: [...new Set(v.pins as string[])] } : {}), ...(v.isNameHidden === true ? { isNameHidden: true } : {}) }
}
