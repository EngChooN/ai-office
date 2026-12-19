import type { TaskHistoryNote, WorkState } from './types.ts'

export interface TaskDurations {
  line: number
  work: number
  owner: number
  review: number
  reworks: number
  isClipped: boolean
}

const HISTORY_MAX = 50

export function taskDurations(history: { state: WorkState; at: number; note?: TaskHistoryNote }[] | undefined, now: number): TaskDurations | null {
  if (!history || history.length === 0) return null
  const d: TaskDurations = { line: 0, work: 0, owner: 0, review: 0, reworks: 0, isClipped: history.length >= HISTORY_MAX && history[0].state !== 'queued' }
  for (let i = 0; i < history.length; i++) {
    const h = history[i]
    if (h.note === 'rework') d.reworks++
    const end = i + 1 < history.length ? history[i + 1].at : now
    const ms = Math.max(0, end - h.at)
    if (h.state === 'queued') d.line += ms
    else if (h.state === 'working') {
      if (h.note === 'started') d.work += ms
      else if (startsLater(history, i)) d.line += ms
      else d.work += ms
    } else if (h.state === 'awaitingUser') d.owner += ms
    else if (h.state === 'review') d.review += ms
  }
  return d
}

/** 이 working 줄 뒤, 다음 다른 상태 전에 'started' 줄이 오나 — 오면 이 줄은 줄 기다림 */
function startsLater(history: { state: WorkState; note?: TaskHistoryNote }[], i: number): boolean {
  const next = history[i + 1]
  return !!next && next.state === 'working' && next.note === 'started'
}

export function longestOf(d: TaskDurations): 'line' | 'work' | 'owner' | 'review' | null {
  let best: 'line' | 'work' | 'owner' | 'review' | null = null
  let max = 0
  for (const k of ['line', 'work', 'owner', 'review'] as const) {
    if (d[k] > max) { max = d[k]; best = k }
  }
  return best
}
