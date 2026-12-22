// 직원 업무 패널 기록: 날짜와 상관없이 최근 기록부터 보여 주고, 위로 올리면 이전 기록을 이어 불러온다.
// 기록 순서는 id(오름차순)다 — DB는 넣은 순서, 외부 세션은 기록 파일의 줄 순서라 둘 다 시간 순서와 같다

import type { LogEntry, RecordPage } from './types'

/** 패널을 열 때 처음 보여 주는 최근 기록 수 */
export const RECORD_RECENT = 300
/** 위로 올려 한 번에 더 불러오는 기록 수 */
export const RECORD_PAGE = 200
/** 한 번에 불러올 수 있는 최대 수 (원격에서 큰 수를 보내도 이만큼만) */
export const RECORD_PAGE_MAX = 500

export const clampRecordLimit = (limit: number | undefined, fallback: number) =>
  Math.max(1, Math.min(RECORD_PAGE_MAX, Math.floor(Number.isFinite(limit) ? (limit as number) : fallback)))

/** id 오름차순 기록에서 beforeId보다 앞선 마지막 limit개 (beforeId가 없으면 맨 끝 limit개) */
export function pageLogs(logs: readonly LogEntry[], limit: number, beforeId?: number): RecordPage {
  const end = beforeId === undefined ? logs.length : lowerBound(logs, beforeId)
  const start = Math.max(0, end - limit)
  return { logs: logs.slice(start, end), hasMore: start > 0 }
}

/** id가 처음으로 beforeId 이상이 되는 자리 */
function lowerBound(logs: readonly LogEntry[], beforeId: number) {
  let lo = 0
  let hi = logs.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (logs[mid].id < beforeId) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * 이미 가진 기록(a)에 새로 읽은 기록(b)을 합친다. 둘 다 id 오름차순, 같은 id는 a를 남기되 내용이 바뀌는 기록(단계 카드·취소 표시)은 새로 읽은 쪽으로 바꾼다.
 * 새로 더할 것이 없으면 a를 그대로 돌려줘 다시 그리지 않게 한다
 */
export function mergeLogs(a: readonly LogEntry[], b: readonly LogEntry[]): readonly LogEntry[] {
  if (b.length === 0) return a
  if (a.length === 0) return b
  // 흔한 경우: 뒤에 새 줄만 붙거나 앞에 이전 기록만 붙는다
  if (b[0].id > a[a.length - 1].id) return [...a, ...b]
  if (b[b.length - 1].id < a[0].id) return [...b, ...a]
  const have = new Set(a.map((l) => l.id))
  const changed = new Map(b.flatMap((l) => (have.has(l.id) && (l.steps || l.isCanceled) ? [[l.id, l]] : [])))
  if (changed.size && a.some((l) => changed.has(l.id) && JSON.stringify(changed.get(l.id)) !== JSON.stringify(l))) a = a.map((l) => changed.get(l.id) ?? l)
  const fresh = b.filter((l) => !have.has(l.id))
  if (fresh.length === 0) return a
  return [...a, ...fresh].sort((x, y) => x.id - y.id)
}

/**
 * 다시 읽은 최근 기록(r)을 이미 불러온 기록(prev)에 합친다.
 * 최근 기록이 이미 가진 마지막 줄과 겹치지 않는데 그 앞에 기록이 더 있으면(한 턴에 새 줄이 RECORD_RECENT개를 넘음)
 * 사이가 비므로 이어 붙이지 않고 최근 기록부터 새로 시작한다 — 이전 기록은 위로 올리면 다시 불러온다
 */
export type LoadedRecord = { logs: readonly LogEntry[]; hasMore: boolean }

export function mergeRecent(prev: LoadedRecord | null, r: LoadedRecord): LoadedRecord {
  const last = prev?.logs.at(-1)
  if (!prev || !last) return r
  if (r.hasMore && r.logs.length > 0 && r.logs[0].id > last.id) return { logs: r.logs, hasMore: true }
  const logs = mergeLogs(prev.logs, r.logs)
  return logs === prev.logs ? prev : { ...prev, logs }
}

/**
 * 불러온 기록에 실시간으로 온 기록을 얹는다: 뒤 기록은 이어 붙이고, 이미 있는 기록이 바뀌어 왔으면(단계 카드·취소) 제자리에서 갈아 끼우고, 회수한 말은 뺀다
 */
export function withLiveLogs(base: readonly LogEntry[], live: readonly LogEntry[]): readonly LogEntry[] {
  if (!live.length) return base
  const byId = new Map(live.map((l) => [l.id, l]))
  const lastId = base.at(-1)?.id ?? 0
  const isChanged = base.some((l) => byId.has(l.id) && (byId.get(l.id)!.steps || byId.get(l.id)!.isCanceled || byId.get(l.id)!.isRetracted))
  const head = isChanged ? base.map((l) => byId.get(l.id) ?? l).filter((l) => !l.isRetracted) : base
  const tail = live.filter((l) => l.id > lastId && !l.isRetracted)
  return tail.length ? [...head, ...tail] : head
}

/** 실시간 기록을 쌓는다 — 같은 id면 제자리에서 바꾼다 (회수한 말은 표시만 남겨 withLiveLogs가 불러온 기록에서도 빼게 한다) */
export function pushLiveLog(live: readonly LogEntry[], entry: LogEntry, max: number): LogEntry[] {
  if ((entry.steps || entry.isCanceled || entry.isRetracted) && live.some((l) => l.id === entry.id)) return live.map((l) => (l.id === entry.id ? entry : l))
  return [...live.slice(-max + 1), entry]
}

/** 날짜 구분선을 나눌 그 기기의 날짜 (YYYY-M-D) */
export const dayKey = (ts: number) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** 목록에서 날짜가 바뀌는 자리(앞 줄과 날짜가 다른 줄)의 id들 — 첫 줄도 포함한다 */
export function dayStarts(logs: readonly LogEntry[]): Set<number> {
  const starts = new Set<number>()
  let prev = ''
  for (const l of logs) {
    const key = dayKey(l.ts)
    if (key !== prev) starts.add(l.id)
    prev = key
  }
  return starts
}
