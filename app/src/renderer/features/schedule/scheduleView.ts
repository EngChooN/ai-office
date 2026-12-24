// 일정 화면이 쓰는 계산·글 (시안 report/a/schedule.js) — 요일 글, 다음 실행 글, 실행 결과·원인 쉬운 말, 거르기·정렬, 오늘 예정
import type { Schedule, ScheduleRun, ScheduleRunReason, ScheduleRunResult } from '@shared/types'
import { isBeforeActive, nextScheduleRun } from '@shared/schedule'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { hhmm } from '../today/parts'
import type { MarkKind } from '@/components/status-mark'

export const WEEKDAY_KEYS: TKey[] = ['schedule.day.sun', 'schedule.day.mon', 'schedule.day.tue', 'schedule.day.wed', 'schedule.day.thu', 'schedule.day.fri', 'schedule.day.sat']
const WORKDAYS = [1, 2, 3, 4, 5]

/** '매일' · '월–금' · '주말' · '화·목' */
export function daysText(weekdays: number[]): string {
  const d = [...new Set(weekdays)].sort()
  if (d.length === 7) return t('v3sched.days.every')
  if (d.length === 5 && WORKDAYS.every((x) => d.includes(x))) return t('v3sched.days.workdays')
  if (d.length === 2 && d[0] === 0 && d[1] === 6) return t('v3sched.days.weekend')
  if (d.length === 0) return t('v3sched.days.none')
  return d.map((x) => t(WEEKDAY_KEYS[x])).join('·')
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** 시각이 지났는데 오늘 아직 안 돌아 곧바로 도는 차례 (nextScheduleRun이 지금 시각을 준다) */
export const isNextSoon = (at: number, now: number) => at <= now

/** 앞으로의 시각: '곧 실행' · '오늘 09:00' · '내일 09:00' · '12월 4일(금) 09:00' */
export function fmtNext(at: number, now: number): string {
  if (isNextSoon(at, now)) return t('schedule.nextRunSoon')
  const d = new Date(at)
  const n = new Date(now)
  if (sameDay(d, n)) return t('pending.when.today', { time: hhmm(at) })
  const tm = new Date(now)
  tm.setDate(tm.getDate() + 1)
  if (sameDay(d, tm)) return t('v3sched.when.tomorrow', { time: hhmm(at) })
  return `${fmtDate(at, { month: 'short', day: 'numeric', weekday: 'short' })} ${hhmm(at)}`
}

/** '다음 {when}' 한 줄. 곧 돌 차례면 '다음 곧 실행'이 되지 않게 '곧 실행'만 */
export const nextLine = (key: TKey, at: number, now: number) => (isNextSoon(at, now) ? fmtNext(at, now) : t(key, { when: fmtNext(at, now) }))

/** 지난 시각: '오늘 09:00' · '어제 09:00' · '12월 2일 09:00' */
export function fmtPast(at: number, now: number): string {
  const d = new Date(at)
  const n = new Date(now)
  if (sameDay(d, n)) return t('pending.when.today', { time: hhmm(at) })
  const y = new Date(now)
  y.setDate(y.getDate() - 1)
  if (sameDay(d, y)) return t('pending.when.yesterday', { time: hhmm(at) })
  return `${fmtDate(at, { month: 'short', day: 'numeric' })} ${hhmm(at)}`
}

/** 다음 실행 시각 (꺼짐·요일 없음이면 null) */
export const nextAt = (s: Schedule, now: number) => nextScheduleRun(s, new Date(now))

/** 실행 결과 짧은 말 */
export const RESULT_LABEL: Record<ScheduleRunResult, TKey> = {
  running: 'v3sched.result.running',
  done: 'v3sched.result.done',
  failed: 'v3sched.result.failed',
  skipped: 'v3sched.result.skipped',
  missed: 'v3sched.result.missed',
  stopped: 'v3sched.result.stopped',
}
/** 원인 쉬운 말 (개발 용어 없이) */
export const REASON_LABEL: Record<ScheduleRunReason, TKey> = {
  no_staff: 'v3sched.reason.no_staff',
  held: 'v3sched.reason.held',
  // 놓침은 PC가 꺼졌다고 단정하지 않는다 — 처리 대기·폰과 같은 MISSED_TEXT (scheduleResult.missed)
  missed: 'scheduleResult.missed',
  error: 'v3sched.reason.error',
  not_started: 'v3sched.reason.not_started',
  user_stop: 'v3sched.reason.user_stop',
  app_quit: 'v3sched.reason.app_quit',
}

/** 못 돈 실행 (실패·놓침·건너뜀) */
export const isRunFailed = (r: Pick<ScheduleRun, 'result'> | undefined) => !!r && (r.result === 'failed' || r.result === 'missed' || r.result === 'skipped')
export const isRunning = (s: Schedule) => s.lastRun?.result === 'running'

/** 결과 배지 색 */
export const runTone = (r: ScheduleRunResult) => (r === 'running' ? 'info' : r === 'done' ? 'ok' : r === 'stopped' ? 'neutral' : 'err') as 'info' | 'ok' | 'neutral' | 'err'

/** 원인 한 줄 (원인 코드가 없으면 결과별 기본) */
export function reasonText(r: Pick<ScheduleRun, 'result' | 'reason'>): string {
  if (r.reason) return t(REASON_LABEL[r.reason])
  if (r.result === 'missed') return t(REASON_LABEL.missed)
  if (r.result === 'failed') return t(REASON_LABEL.error)
  return ''
}

/** 목록 '마지막' 글: 실행 기록이 있으면 시각, 없으면 마지막 실행 날짜 (결과 표시는 lastRunMark) */
export function lastRunWhen(s: Schedule, now: number): string {
  const r = s.lastRun
  if (r) return fmtPast(r.startedAt, now)
  return s.lastRunDate ?? ''
}

/** 목록 '마지막' 결과 표시 종류 — 그리는 쪽이 StatusMark로 (실행 기록이 없으면 없음) */
export function lastRunMark(s: Schedule): MarkKind | undefined {
  const r = s.lastRun
  if (!r) return undefined
  return r.result === 'done' ? 'done' : r.result === 'running' ? 'running' : isRunFailed(r) ? 'fail' : 'none'
}

export type StateFilter = 'all' | 'on' | 'off' | 'fail'
export type SortKey = 'next' | 'time' | 'name'

/** 찾기(이름·지시) · 켜짐/꺼짐/실패 · 담당 · 정렬 */
export function filterSchedules(list: Schedule[], o: { query: string; state: StateFilter; staffId: string; sort: SortKey; now: number }) {
  const q = o.query.trim().toLowerCase()
  const out = list.filter((s) => {
    if (o.state === 'on' && !s.enabled) return false
    if (o.state === 'off' && s.enabled) return false
    if (o.state === 'fail' && !isRunFailed(s.lastRun)) return false
    if (o.staffId && s.staffId !== o.staffId) return false
    return !q || s.label.toLowerCase().includes(q) || s.instruction.toLowerCase().includes(q)
  })
  return sortSchedules(out, o.sort, o.now)
}

/** 다음 실행 순(꺼진 예약은 뒤) · 시각 순 · 이름 순 */
export function sortSchedules(list: Schedule[], sort: SortKey, now: number) {
  const next = new Map(list.map((s) => [s.id, nextAt(s, now)]))
  return [...list].sort((a, b) => {
    if (sort === 'name') return a.label.localeCompare(b.label)
    if (sort === 'time') return a.time.localeCompare(b.time) || a.label.localeCompare(b.label)
    const na = next.get(a.id) ?? Infinity
    const nb = next.get(b.id) ?? Infinity
    return na - nb || a.time.localeCompare(b.time)
  })
}

export type TodayState = 'done' | 'fail' | 'running' | 'next' | 'later'
/** 오늘 예정: 오늘 요일에 켜진 예약을 시각 순으로, 상태(끝남·실패·실행 중·다음·남음) */
export function todayPlan(list: Schedule[], now: number): { s: Schedule; state: TodayState }[] {
  const d = new Date(now)
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const rows = list
    .filter((s) => s.enabled && s.weekdays.includes(d.getDay()))
    // 오늘 시각이 지난 뒤에 만들거나 켠 예약은 오늘 차례가 없다 (이미 돈 것은 남긴다)
    .filter((s) => s.lastRunDate === today || s.lastRun?.date === today || !isBeforeActive(s, d))
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((s): { s: Schedule; state: TodayState } => {
      const r = s.lastRun?.date === today ? s.lastRun : undefined
      const state: TodayState = r?.result === 'running' ? 'running' : r && isRunFailed(r) ? 'fail' : r || s.lastRunDate === today ? 'done' : 'later'
      return { s, state }
    })
  const firstLater = rows.find((x) => x.state === 'later')
  if (firstLater) firstLater.state = 'next'
  return rows
}
