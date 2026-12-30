// 자리를 비운 동안 — 끝난 일 · 막힌 일 · 정해 줄 일을 실제 자료로만 센다 (화면 글자 없음). 셋은 서로 겹치지 않는다
import type { PendingItem } from './todayQueue.ts'
import { isDoneNotQuit } from './taskQuit.ts'
import type { Task } from './types'

/** 이만큼 아무것도 만지지 않았으면 자리를 비운 것으로 본다 */
export const AWAY_MIN_MS = 2 * 60 * 60_000

export interface AwaySpan {
  from: number
  to: number
}
export interface AwayReport {
  /** 비운 동안 끝나 보고가 올라온 일 (최근 것부터) */
  done: Task[]
  stuck: PendingItem[]
  decide: PendingItem[]
}

/** 마지막으로 만진 때와 지금 사이가 길면 그 사이. 처음 켠 앱(기록 없음)·시계가 뒤로 간 때는 null */
export const awaySpan = (last: number | null, now: number): AwaySpan | null => (last !== null && now - last >= AWAY_MIN_MS ? { from: last, to: now } : null)

const finishedAt = (task: Task) => task.history?.findLast((h) => h.state === 'review' || h.state === 'done')?.at ?? task.updatedAt

/** 비운 동안 새로 생긴 것이 하나도 없으면 null — 예전부터 있던 대기만으로는 보고하지 않는다 */
export function awayReport({ from, to }: AwaySpan, tasks: readonly Task[], pending: readonly PendingItem[]): AwayReport | null {
  const isIn = (at: number) => at >= from && at <= to
  const done = tasks
    // 나눠 맡긴 단계는 부모 업무 하나로 센다
    .filter((x) => !x.isPractice && !x.parentId && (x.status === 'review' || (x.status === 'done' && isDoneNotQuit(x))) && isIn(finishedAt(x)))
    .sort((a, b) => finishedAt(b) - finishedAt(a))
  const stuck = pending.filter((x) => x.kind === 'failed')
  const decide = pending.filter((x) => x.kind !== 'failed' && x.kind !== 'review' && x.kind !== 'schedule-result')
  if (!done.length && ![...stuck, ...decide].some((x) => isIn(x.since))) return null
  return { done, stuck, decide }
}
