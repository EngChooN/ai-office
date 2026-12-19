// 줄 긴 직원 알림·옮기기 제안 (순수 함수)

export const LINE_ALERT_COUNT = 3
export const LINE_ALERT_WAIT_MS = 30 * 60_000
export const LINE_ALERT_COOLDOWN_MS = 30 * 60_000
export const MAX_CANDIDATES = 2

export interface LineItem {
  taskId: string
  queuedAt: number
  isAggregate?: boolean
}

/** 줄 계산용 전체 줄 — 인터넷 끊김 보관 줄이 앞, 담당 줄(taskQueue)이 뒤. 보관 줄이 없으면 담당 줄 그대로 */
export function fullLine<T>(parked: readonly T[] | undefined, queue: readonly T[] | undefined): T[] {
  return [...(parked ?? []), ...(queue ?? [])]
}

/** 알림·건수에 쓰는 줄 — 보관 줄 + 담당 줄에서 취합 차례를 뺀 것 */
export function countedLine<T extends { isAggregate?: boolean }>(parked: readonly T[] | undefined, queue: readonly T[] | undefined): T[] {
  return fullLine(parked, queue).filter((q) => !q.isAggregate)
}

export interface LineAlertInput {
  queue: LineItem[]
  now: number
  lastAlertAt: number | null
  /** 지난번 확인 때 줄이 길었나 (조건 A는 false → true일 때만) */
  wasLong: boolean
  alertedTaskIds: ReadonlySet<string>
}

export function lineAlertOf(i: LineAlertInput): { kind: 'count' | 'slow' | null; isLong: boolean; slowTaskId?: string } {
  const line = i.queue.filter((q) => !q.isAggregate)
  const isLong = line.length >= LINE_ALERT_COUNT
  if (i.lastAlertAt !== null && i.now - i.lastAlertAt < LINE_ALERT_COOLDOWN_MS) return { kind: null, isLong }
  if (isLong && !i.wasLong) return { kind: 'count', isLong }
  const head = line[0]
  if (head && !i.alertedTaskIds.has(head.taskId) && i.now - head.queuedAt > LINE_ALERT_WAIT_MS) {
    return { kind: 'slow', isLong, slowTaskId: head.taskId }
  }
  return { kind: null, isLong }
}

export interface MoveStaff {
  id: string
  role: string
  teamId?: string | null
  isPractice?: boolean
  isTemp?: boolean
  isBusy: boolean
  queueLength: number
}

export function moveCandidates(
  card: { taskId: string; staffId: string; isPlanChild: boolean },
  staff: MoveStaff[],
  teamId?: string | null
): { candidates: string[]; blocked?: 'plan' } {
  if (card.isPlanChild) return { candidates: [], blocked: 'plan' }
  const role = staff.find((s) => s.id === card.staffId)?.role.trim()
  if (!role) return { candidates: [] }
  const ok = staff.filter((s) => s.id !== card.staffId && s.role.trim() === role && !s.isBusy && s.queueLength === 0 && !s.isPractice && !s.isTemp)
  const same = teamId ? ok.filter((s) => s.teamId === teamId) : []
  const rest = ok.filter((s) => !same.includes(s))
  return { candidates: [...same, ...rest].slice(0, MAX_CANDIDATES).map((s) => s.id) }
}
