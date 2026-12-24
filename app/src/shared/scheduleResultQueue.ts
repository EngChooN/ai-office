import type { Schedule, ScheduleRun } from './types.ts'

// 예약 업무 결과(성공·실패·놓침)를 '처리 대기'에 올리는 규칙 — 화면 글자 없이 데이터만 (테스트 가능)

export type ScheduleResultKind = 'done' | 'failed' | 'missed'

/** '처리 대기'의 schedule-result 한 줄 — 확인했어요를 누르기 전까지 남는다 */
export interface ScheduleResultItem {
  runId: string
  scheduleId: string
  /** 예약 이름 */
  label: string
  staffId: string
  kind: ScheduleResultKind
  /** 끝난 시각 (놓침이면 돌았어야 할 시각) */
  at: number
  /** 실패 원인 글 */
  detail?: string
  reason?: ScheduleRun['reason']
  /** 보고가 올라간 말풍선·방 (결과 열기) */
  reportChatId?: number
  room?: string
  taskId?: string
}

/** 놓침 문구 — PC가 꺼졌다고 단정하지 않는다 (앱이 꺼졌든 잠들었든 그 시각에 못 돈 것만 안다) */
export const MISSED_TEXT = '그 시각에 실행되지 못했어요'

/** 처리 대기에 올릴 결과인가: 끝난 것(성공)·실패·놓침. 실행 중·한도 보류로 건너뜀·대표가 멈춘 것은 올리지 않는다 */
export function resultKindOf(run: Pick<ScheduleRun, 'result'>): ScheduleResultKind | null {
  if (run.result === 'done') return 'done'
  if (run.result === 'failed') return 'failed'
  if (run.result === 'missed') return 'missed'
  return null
}

/** 아직 확인하지 않은 올릴 결과인가 */
export const isUnacked = (run: ScheduleRun) => resultKindOf(run) !== null && !run.ackedAt

export function resultItemOf(run: ScheduleRun, schedule: Pick<Schedule, 'label'> | undefined): ScheduleResultItem | null {
  const kind = resultKindOf(run)
  if (!kind || run.ackedAt || !schedule) return null
  return {
    runId: run.id,
    scheduleId: run.scheduleId,
    label: schedule.label,
    staffId: run.staffId,
    kind,
    at: run.endedAt ?? run.startedAt,
    ...(run.detail ? { detail: run.detail } : {}),
    ...(run.reason ? { reason: run.reason } : {}),
    ...(run.reportChatId !== undefined ? { reportChatId: run.reportChatId } : {}),
    ...(run.room !== undefined ? { room: run.room } : {}),
    ...(run.taskId ? { taskId: run.taskId } : {}),
  }
}

/** 줄 설명 문구 (종류별) — 화면이 그대로 쓸 수 있는 한국어 기본 문구 */
export function resultLine(item: Pick<ScheduleResultItem, 'kind' | 'detail'>): string {
  if (item.kind === 'missed') return MISSED_TEXT
  if (item.kind === 'failed') return item.detail ? `실패했어요 · ${item.detail}` : '실패했어요'
  return '끝났어요'
}

/** 여러 건 묶음용 데이터 — 같은 시각대에 몰린 결과를 한 줄 "예약 결과 N건"으로 보일 때 쓴다 */
export interface ScheduleResultGroup {
  count: number
  done: number
  failed: number
  missed: number
  /** 가장 오래된 것의 시각 (묶음 줄의 '대기 시간' 기준) */
  since: number
  /** 오래된 것부터 */
  items: ScheduleResultItem[]
}

/** 두 건 이상이면 묶음, 한 건이면 null (한 줄로 그대로 보인다) — 건수 숫자 = 목록 */
export function groupScheduleResults(items: readonly ScheduleResultItem[]): ScheduleResultGroup | null {
  if (items.length < 2) return null
  const sorted = [...items].sort((a, b) => a.at - b.at)
  const n = (k: ScheduleResultKind) => sorted.filter((x) => x.kind === k).length
  return { count: sorted.length, done: n('done'), failed: n('failed'), missed: n('missed'), since: sorted[0].at, items: sorted }
}
