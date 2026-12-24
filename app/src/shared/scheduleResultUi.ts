// 예약 결과(처리 대기 schedule-result)의 화면 글자·묶음 판단 — 오늘의 업무 목록·상세가 같이 쓴다 (electron 없이 테스트한다)
import { fmtDate, t, type TKey } from './i18n/index.ts'
import { groupScheduleResults, type ScheduleResultGroup, type ScheduleResultItem, type ScheduleResultKind } from './scheduleResultQueue.ts'
import type { PendingItem } from './todayQueue.ts'

/** 묶음 줄·묶음 상세의 고르기 키 (각 결과 줄은 sr:<runId>) */
export const SCHEDULE_GROUP_KEY = 'sr:group'

/** '07:00' (24시간) */
export const resultTime = (at: number) => fmtDate(at, { hour: '2-digit', minute: '2-digit', hour12: false })

const STATUS_KEY: Record<ScheduleResultKind, TKey> = { done: 'scheduleResult.status.done', failed: 'scheduleResult.status.failed', missed: 'scheduleResult.status.missed' }
/** 종류 배지 글 (끝남·실패·놓침) */
export const RESULT_BADGE_KEY: Record<ScheduleResultKind, TKey> = { done: 'scheduleResult.badge.done', failed: 'scheduleResult.badge.failed', missed: 'scheduleResult.badge.missed' }

/** '07:00 끝남' · '07:00 실패' · '07:00 놓침' */
export const resultStatus = (item: Pick<ScheduleResultItem, 'kind' | 'at'>) => t(STATUS_KEY[item.kind], { time: resultTime(item.at) })

/** 원인 한 줄: 실패면 남은 원인 글, 놓침이면 '그 시각에 실행되지 못했어요'(PC가 꺼졌다고 단정하지 않는다), 끝남이면 없음 */
export function resultReason(item: Pick<ScheduleResultItem, 'kind' | 'detail'>): string {
  if (item.kind === 'missed') return t('scheduleResult.missed')
  if (item.kind === 'failed') return item.detail?.trim() ?? ''
  return ''
}

/** 목록 줄 제목: '휴무 안내 메일 정리 · 07:00 끝남' / '메일함 정리 · 07:00 실패 · 메일을 읽지 못했어요' */
export function resultTitle(item: Pick<ScheduleResultItem, 'label' | 'kind' | 'at' | 'detail'>): string {
  return [item.label, resultStatus(item), item.kind === 'failed' ? resultReason(item) : ''].filter(Boolean).join(' · ')
}

/** 밤사이: 가장 이른 결과가 그날 새벽(전날 18시 ~ 그날 9시 전)이고 모두 그 안에 있을 때 */
export function isOvernight(items: readonly Pick<ScheduleResultItem, 'at'>[]): boolean {
  if (items.length === 0) return false
  const ats = items.map((x) => x.at)
  const last = new Date(Math.max(...ats))
  const nineAm = new Date(last)
  nineAm.setHours(9, 0, 0, 0)
  if (last.getTime() >= nineAm.getTime()) return false
  const eveningBefore = new Date(nineAm)
  eveningBefore.setDate(eveningBefore.getDate() - 1)
  eveningBefore.setHours(18, 0, 0, 0)
  return Math.min(...ats) >= eveningBefore.getTime()
}

/** 묶음 요약: 한 종류면 '밤사이 끝남'·'모두 끝남'·'모두 실패'·'모두 놓침', 섞이면 '끝남 3 · 실패 1 · 놓침 1' (0건은 뺀다) */
export function groupSummary(g: Pick<ScheduleResultGroup, 'count' | 'done' | 'failed' | 'missed' | 'items'>): string {
  if (g.done === g.count) return t(isOvernight(g.items) ? 'scheduleResult.group.overnight' : 'scheduleResult.group.allDone')
  if (g.failed === g.count) return t('scheduleResult.group.allFailed')
  if (g.missed === g.count) return t('scheduleResult.group.allMissed')
  const parts: [number, TKey][] = [
    [g.done, 'scheduleResult.group.n.done'],
    [g.failed, 'scheduleResult.group.n.failed'],
    [g.missed, 'scheduleResult.group.n.missed'],
  ]
  return parts
    .filter(([n]) => n > 0)
    .map(([n, key]) => t(key, { n }))
    .join(' · ')
}

/** 묶음 제목(상세 머리 등 한 줄): '예약 결과 5건 · 밤사이 끝남' · '예약 결과 5건 · 끝남 3 · 실패 1 · 놓침 1' */
export const groupTitle = (g: ScheduleResultGroup) => t('scheduleResult.group.title', { n: g.count, summary: groupSummary(g) })

/**
 * 목록 묶음 줄 (시안 after-many): 한 종류면 제목 '예약 결과 5건 · 밤사이 끝남' + 보조 '07:00 ~ 08:10'.
 * 섞이면 제목이 두 줄로 꺾이지 않게 '예약 결과 5건'만 두고, 보조 줄에 '07:00 ~ 08:10 · 끝남 3 · 실패 1 · 놓침 1'
 */
export function groupLine(g: ScheduleResultGroup): { title: string; meta: string } {
  const kinds = [g.done, g.failed, g.missed].filter((n) => n > 0).length
  if (kinds <= 1) return { title: groupTitle(g), meta: groupRange(g) }
  return { title: t('scheduleResult.group.detailTitle', { n: g.count }), meta: `${groupRange(g)} · ${groupSummary(g)}` }
}

/** 묶음 시각 범위: '07:00 ~ 08:10' (모두 같은 분이면 '07:00') */
export function groupRange(g: Pick<ScheduleResultGroup, 'items'>): string {
  const ats = g.items.map((x) => x.at)
  const from = resultTime(Math.min(...ats))
  const to = resultTime(Math.max(...ats))
  return from === to ? from : t('scheduleResult.group.range', { from, to })
}

export type QueueRow<T extends PendingItem = PendingItem> = { type: 'item'; key: string; item: T } | { type: 'group'; key: string; group: ScheduleResultGroup; items: T[] }

/**
 * 처리 대기 목록 줄: 예약 결과가 2건 이상이면 첫 예약 결과 자리에 묶음 한 줄로 (각 결과는 펼쳐야 보인다).
 * 1건이면 그대로 한 줄, 없으면 묶음도 없다. 순서는 그대로 둔다
 */
export function collapseScheduleResults<T extends PendingItem>(items: readonly T[]): QueueRow<T>[] {
  const results = items.filter((it) => it.kind === 'schedule-result')
  const group = groupScheduleResults(results.map((it) => (it as Extract<PendingItem, { kind: 'schedule-result' }>).result))
  const rows: QueueRow<T>[] = []
  for (const it of items) {
    if (it.kind !== 'schedule-result' || !group) rows.push({ type: 'item', key: it.key, item: it })
    else if (it === results[0]) rows.push({ type: 'group', key: SCHEDULE_GROUP_KEY, group, items: group.items.map((r) => results.find((x) => x.key === `sr:${r.runId}`)!) })
  }
  return rows
}

/** 줄이 품은 처리 대기 수 (묶음은 그 건수) — '모두 보기 N건'이 숫자 = 목록이 되게 */
export const rowCount = (row: QueueRow) => (row.type === 'group' ? row.group.count : 1)

/** 마지막 남은 예약 결과까지 확인하는가 (확인할 runId들을 빼면 남는 것이 없을 때) — '기록은 일정에 남아요' 알림 */
export function isLastAck(all: readonly Pick<ScheduleResultItem, 'runId'>[] | undefined, acking: readonly string[]): boolean {
  const gone = new Set(acking)
  return (all ?? []).every((x) => gone.has(x.runId))
}
