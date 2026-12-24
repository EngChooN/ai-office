// 다이나믹 아일랜드(화면 위 가운데 알약 알림)의 순수 판정 — 화면 코드는 renderer 쪽
import type { Approval, PlanUsage, Staff, Task } from './types.ts'

export const USAGE_WARN = 80
export const USAGE_OVER = 95
export type UsageLevel = 'warn' | 'over'

/** 80 이상 'warn', 95 이상 'over', 그 밖·null·undefined는 null */
export function usageLevelOf(percent: number | null | undefined): UsageLevel | null {
  if (percent == null || Number.isNaN(percent)) return null
  if (percent >= USAGE_OVER) return 'over'
  if (percent >= USAGE_WARN) return 'warn'
  return null
}

/** percent가 null이 아닌 것 중 가장 큰 것(같으면 목록에서 앞의 것). 없으면 null */
export function topPlanUsage(list: readonly PlanUsage[]): PlanUsage | null {
  let top: PlanUsage | null = null
  for (const u of list) {
    if (u.percent == null) continue
    if (!top || u.percent > (top.percent as number)) top = u
  }
  return top
}

/** 아일랜드에서 [허용]을 못 하게 할 결재 — 삭제·밖으로 보내기·돈·확인 못 함. 질문은 false */
export function isRiskyApproval(a: Pick<Approval, 'questions' | 'impact' | 'waitReason'>): boolean {
  if (a.questions) return false
  if (a.waitReason === 'risky' || a.waitReason === 'danger-path') return true
  const im = a.impact
  if (!im) return true
  if (im.files === 'delete' || im.files === 'unknown') return true
  if (im.external === 'send' || im.external === 'unknown') return true
  // 받아오기만 하는 웹 읽기는 돈이 아님
  if (im.money === 'unknown' && im.external !== 'fetch') return true
  return false
}

export type IslandAlertKind = 'ask' | 'error' | 'usage' | 'done' | 'note'
export interface IslandAlert {
  /** 같은 알림을 가리키는 고정 이름 — 'ask:<approvalId>' · 'error:<staffId>:<statusSince>' · 'usage:<level>:<type>:<resetsAt ?? 0>' · 'done:<taskId>:<updatedAt>' · 'note:<id>' */
  key: string
  kind: IslandAlertKind
  /** 정렬·묶음용 시각(ms) */
  at: number
  staffId?: string
  approvalId?: string
  /** 질문(AskUserQuestion)이면 true */
  isQuestion?: boolean
  taskId?: string
  level?: UsageLevel
  percent?: number
  /** note(앱 안 일반 알림)의 색: 'ok' 초록 · 'err' 빨강 · undefined 파랑 */
  tone?: 'ok' | 'err'
  /** 저절로 닫히는 알림 — done·note(ok/없음)는 true, 나머지 false */
  isTransient: boolean
}

/** 겹칠 때 순서(작을수록 먼저): 결재·질문 0 → 오류·한도 95% 1 → 한도 80% 2 → 완료 3. note는 err면 1, 아니면 3 */
export function alertRank(a: Pick<IslandAlert, 'kind' | 'level' | 'tone'>): number {
  switch (a.kind) {
    case 'ask': return 0
    case 'error': return 1
    case 'usage': return a.level === 'over' ? 1 : 2
    case 'done': return 3
    case 'note': return a.tone === 'err' ? 1 : 3
  }
}

/** 데이터로 생기는 알림 목록(정렬 안 함). note는 부르는 쪽이 따로 붙인다 */
export function islandAlerts(input: {
  staff: readonly Pick<Staff, 'id' | 'status' | 'statusSince' | 'approvals'>[]
  planUsage: readonly PlanUsage[]
  doneTasks?: readonly Pick<Task, 'id' | 'assigneeId' | 'updatedAt'>[]
}): IslandAlert[] {
  const out: IslandAlert[] = []
  for (const s of input.staff) {
    // offline 직원도 결재는 넣는다
    for (const a of s.approvals) {
      out.push({ key: `ask:${a.id}`, kind: 'ask', at: a.createdAt, staffId: s.id, approvalId: a.id, isQuestion: !!a.questions, taskId: a.taskId, isTransient: false })
    }
    if (s.status === 'error') out.push({ key: `error:${s.id}:${s.statusSince}`, kind: 'error', at: s.statusSince, staffId: s.id, isTransient: false })
  }
  const top = topPlanUsage(input.planUsage)
  const level = top ? usageLevelOf(top.percent) : null
  if (top && level) out.push({ key: `usage:${level}:${top.type}:${top.resetsAt ?? 0}`, kind: 'usage', at: top.updatedAt, level, percent: top.percent as number, isTransient: false })
  for (const t of input.doneTasks ?? []) {
    out.push({ key: `done:${t.id}:${t.updatedAt}`, kind: 'done', at: t.updatedAt, taskId: t.id, staffId: t.assigneeId ?? undefined, isTransient: true })
  }
  return out
}

const isRecentFirst = (a: IslandAlert) => a.kind === 'done' || a.kind === 'note'

/** 순위 오름차순, 같으면 오래된 것 먼저(FIFO). done·note끼리는 최근 것 먼저.
 *  firstStaffIds: 이 직원들 알림을 맨 앞으로 — 연습 중 밀린 진짜 결재가 앞에 있으면 안내가 누르라는 [허용]이 뒷장에 숨는다 */
export function sortAlerts(alerts: readonly IslandAlert[], firstStaffIds?: ReadonlySet<string>): IslandAlert[] {
  const later = (a: IslandAlert) => (a.staffId && firstStaffIds?.has(a.staffId) ? 0 : 1)
  return [...alerts].sort((a, b) => {
    const f = later(a) - later(b)
    if (f !== 0) return f
    const r = alertRank(a) - alertRank(b)
    if (r !== 0) return r
    if (isRecentFirst(a) && isRecentFirst(b)) return b.at - a.at
    return a.at - b.at
  })
}

/** 한 줄 알림: 정렬 순서에서 닫지 않은 첫 알림. 저절로 닫히는 알림은 shownSince 이전 것 건너뜀 */
export function lineAlert(alerts: readonly IslandAlert[], dismissed: ReadonlySet<string>, shownSince: number, firstStaffIds?: ReadonlySet<string>): IslandAlert | null {
  for (const a of sortAlerts(alerts, firstStaffIds)) {
    if (dismissed.has(a.key)) continue
    if (a.isTransient && a.at < shownSince) continue
    return a
  }
  return null
}

/** 평소 알약 숫자: asks = 결재 수, more = 오류·한도 수 */
export function pillCounts(alerts: readonly IslandAlert[]): { asks: number; more: number } {
  let asks = 0
  let more = 0
  for (const a of alerts) {
    if (a.kind === 'ask') asks++
    else if (a.kind === 'error' || a.kind === 'usage') more++
  }
  return { asks, more }
}

/** 한 줄 알림 옆 '외 n건' — 보이는 알림이 셈에 든 종류면 1을 뺀다 */
export function lineMore(alerts: readonly IslandAlert[], shown: Pick<IslandAlert, 'kind'> | null): number {
  const { asks, more } = pillCounts(alerts)
  const counted = shown != null && (shown.kind === 'ask' || shown.kind === 'error' || shown.kind === 'usage')
  return Math.max(0, asks + more - (counted ? 1 : 0))
}

/** 펼친 카드 묶음 넘김: 지금 칸 i를 0..n-1로 맞춘다 (n=0이면 0) */
export function clampPage(i: number, n: number): number {
  if (n <= 0) return 0
  return Math.min(Math.max(0, Math.trunc(i)), n - 1)
}
