import type { Schedule, ScheduleRun } from './types.ts'
import { isBeforeActive } from './schedule.ts'

// 예약 업무 실행 기록의 규칙 (main/scheduleRunStore.ts가 저장, main/office.ts가 기록) — 화면도 같은 상수를 쓴다

/** 일정마다 남기는 최근 실행 기록 수 */
export const SCHEDULE_RUN_KEEP = 30
/** scheduleRuns()에서 limit을 안 주면 */
export const SCHEDULE_RUN_PAGE = 20
/** 앱이 꺼져 있던 동안 놓친 차례를 거슬러 보는 날 수 (그보다 오래 꺼져 있었으면 그 앞은 적지 않는다) */
export const SCHEDULE_MISSED_DAYS = 7
/** 실패 원인 글 길이 상한 */
export const SCHEDULE_RUN_DETAIL_MAX = 200

/** 받은 실행 기록에서 빈 값을 뺀다 — 원격 응답이 null·빈칸이어도 화면이 멈추지 않게 */
export const runList = (v: unknown): ScheduleRun[] => (Array.isArray(v) ? v.filter((r): r is ScheduleRun => !!r && typeof r === 'object') : [])

type ScheduleTiming = Pick<Schedule, 'time' | 'weekdays' | 'enabled' | 'lastRunDate' | 'activeFrom'>

const pad = (n: number) => String(n).padStart(2, '0')
export const scheduleDateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** limit을 1~SCHEDULE_RUN_KEEP로 (숫자가 아니면 기본값) */
export function clampScheduleRunLimit(limit: unknown): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) return SCHEDULE_RUN_PAGE
  return Math.min(SCHEDULE_RUN_KEEP, Math.max(1, Math.floor(limit)))
}

/**
 * 앱이 꺼져 있던 동안(lastAliveAt 뒤 ~ 오늘 0시 전) 돌았어야 할 차례 — '놓침'으로 적을 것.
 * 오늘 차례는 넣지 않는다: 오늘 시각이 지났으면 평소 규칙(isScheduleDue)대로 켜자마자 돈다.
 * 꺼진 일정·그날 이미 돈 차례(lastRunDate)·만들거나 켜기 전 차례(activeFrom)는 빼고, 최근 maxDays일만 본다. 오래된 것부터
 */
export function missedScheduleSlots(s: ScheduleTiming, lastAliveAt: number, now: Date, maxDays = SCHEDULE_MISSED_DAYS): { date: string; at: number }[] {
  if (!s.enabled || s.weekdays.length === 0) return []
  const [h, m] = s.time.split(':').map(Number)
  const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const out: { date: string; at: number }[] = []
  for (let i = maxDays; i >= 1; i--) {
    const slot = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, h || 0, m || 0)
    const at = slot.getTime()
    if (at <= lastAliveAt || at >= today0) continue
    if (!s.weekdays.includes(slot.getDay())) continue
    const date = scheduleDateKey(slot)
    if (s.lastRunDate === date || isBeforeActive(s, slot)) continue
    out.push({ date, at })
  }
  return out
}
