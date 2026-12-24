// 비서 화면 오른쪽 '카드 모음' 계산 (시안 secretary.js side): 확인 대기 / 완료·보관. electron·React 없음 (scripts/secretaryShelf.test.mts)
import { CARD_TTL_MS } from './secretaryTools.ts'
import type { Approval, SecretaryCard, SecretaryMessage, Staff, Task, TaskStatus } from './types.ts'
import { countsAsStaff } from './quickChat.ts'
import { roleLabel } from './roleLabel.ts'

export type CardPhase = 'wait' | 'run' | 'ok' | 'err' | 'old' | 'stale' | 'cancelled' | 'replaced' | 'closed'

/** 오래된 제안도 이 시간 안이면 '확인 대기'에 남겨 '다시 확인할까요?'를 묻는다 — 더 지나면 완료·보관으로 */
export const OLD_KEEP_MS = 60 * 60_000

/** 10분이 지났거나 main이 만료로 바꾼 확인 대기 카드 */
export const isCardExpired = (card: Pick<SecretaryCard, 'status' | 'createdAt'>, now: number) => card.status === 'expired' || (card.status === 'pending' && now - card.createdAt > CARD_TTL_MS)

/** 카드 상태 → 화면 단계. closed = 멈춘 카드를 대표가 [취소]로 닫음(이 기기 기억) */
export function cardPhase(card: Pick<SecretaryCard, 'id' | 'status' | 'createdAt'>, now: number, closed: readonly string[]): CardPhase {
  if (isCardExpired(card, now)) return 'old'
  if (card.status === 'pending') return 'wait'
  if (card.status === 'running') return 'run'
  if (card.status === 'done') return 'ok'
  if (card.status === 'failed') return closed.includes(card.id) ? 'closed' : 'err'
  if (card.status === 'stale') return 'stale'
  // 남은 것: cancelled·replaced (expired는 위 isCardExpired에서 old)
  return card.status === 'replaced' ? 'replaced' : 'cancelled'
}

/**
 * 카드에 보일 시각 — 끝난(done) 카드는 끝난 시각, 나머지(그리고 끝난 시각이 없는 예전 카드)는 만든 시각.
 * 대화 속 카드 머리(cardView CardHead)와 오른쪽 카드 모음 '완료·보관' 줄이 같은 값을 쓴다 (메시지 시각 m.ts와 다를 수 있다)
 */
export const cardShownAt = (card: Pick<SecretaryCard, 'status' | 'createdAt' | 'finishedAt'>): number => (card.status === 'done' && card.finishedAt ? card.finishedAt : card.createdAt)

/** 대표가 무언가 해야 하는 카드 */
export const isCardWaiting = (phase: CardPhase) => phase === 'wait' || phase === 'run' || phase === 'err' || phase === 'stale'

/** 멈춘 단계 번호 (1부터, 없으면 0) */
export const failedStepNo = (card: Pick<SecretaryCard, 'steps'>) => card.steps.findIndex((s) => s.status === 'failed') + 1

export type ShelfRow =
  | { kind: 'card'; msgId: number; ts: number; card: SecretaryCard; phase: CardPhase }
  | { kind: 'ask'; msgId: number; ts: number; approval: Approval }

/**
 * 확인 대기 줄: 기다리는·실행 중·멈춘·원문이 바뀐 카드, 한 시간 안의 오래된 제안, 비서 답 안의 아직 처리 안 된 결재 요청.
 * 오래된 것부터 (먼저 처리할 것이 위). 같은 결재가 여러 답에 있으면 처음 한 번만
 */
export function waitingRows(messages: readonly SecretaryMessage[], approvals: ReadonlyMap<string, Approval>, now: number, closed: readonly string[]): ShelfRow[] {
  const rows: ShelfRow[] = []
  const seen = new Set<string>()
  for (const m of messages) {
    if (m.card) {
      const phase = cardPhase(m.card, now, closed)
      if (isCardWaiting(phase) || (phase === 'old' && now - m.card.createdAt < OLD_KEEP_MS)) rows.push({ kind: 'card', msgId: m.id, ts: m.ts, card: m.card, phase })
    }
    for (const id of m.approvalIds ?? []) {
      const a = approvals.get(id)
      if (!a || seen.has(id)) continue
      seen.add(id)
      rows.push({ kind: 'ask', msgId: m.id, ts: m.ts, approval: a })
    }
  }
  return rows
}

/**
 * 완료·보관 줄: 카드 모음 전체(secretaryCardHistory, 최근 먼저) — 아직 받지 못했으면(옛 PC 등) 화면에 있는 대화의 끝난 카드.
 * 확인 대기에 있는 카드는 빼고, 같은 메시지가 겹치면 한 번만
 */
export function doneRows(history: readonly SecretaryMessage[] | null, messages: readonly SecretaryMessage[], waiting: readonly ShelfRow[], now: number, closed: readonly string[]): ShelfRow[] {
  const skip = new Set(waiting.flatMap((r) => (r.kind === 'card' ? [r.card.id] : [])))
  // 화면에 있는 카드가 더 새 상태다 — 같은 카드면 그쪽 상태로
  const live = new Map(messages.flatMap((m) => (m.card ? [[m.card.id, m] as const] : [])))
  const source = history ?? [...messages].reverse()
  const rows: ShelfRow[] = []
  const seen = new Set<string>()
  for (const h of source) {
    const m = (h.card && live.get(h.card.id)) || h
    if (!m.card || skip.has(m.card.id) || seen.has(m.card.id)) continue
    const phase = cardPhase(m.card, now, closed)
    if (isCardWaiting(phase)) continue
    seen.add(m.card.id)
    rows.push({ kind: 'card', msgId: m.id, ts: m.ts, card: m.card, phase })
  }
  return rows
}

/** 오늘 비서 AI 사용량 단계 — 토큰 수 대신 '적음·보통·많음' (기준은 하루 평균 사용을 넉넉히 잡은 값) */
export const USAGE_LEVELS = { mid: 50_000, high: 300_000 } as const
export function usageLevel(tokens: number): 'low' | 'mid' | 'high' {
  return tokens >= USAGE_LEVELS.high ? 'high' : tokens >= USAGE_LEVELS.mid ? 'mid' : 'low'
}

// ── 빠른 비서(⌘K) '맞는 업무·직원' ──

export const QUICK_HITS_MAX = 3
const TASK_ORDER: Record<TaskStatus, number> = { doing: 0, review: 1, todo: 2, done: 3 }

export type QuickHit = { kind: 'task'; task: Task; who?: Staff } | { kind: 'staff'; staff: Staff }

/** 업무 제목·직원 이름·직무에서 찾는다 — 업무(진행 중 → 검토 → 할 일 → 완료, 최근 순) 2줄 + 직원 1줄을 먼저, 모자라면 다른 쪽으로 채운다 (최대 3) */
export function findHits(query: string, tasks: readonly Task[], staff: readonly Staff[]): QuickHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const byId = new Map(staff.map((s) => [s.id, s]))
  const taskHits: QuickHit[] = tasks
    .filter((x) => !x.isPractice && x.title.toLowerCase().includes(q))
    .sort((a, b) => TASK_ORDER[a.status] - TASK_ORDER[b.status] || b.updatedAt - a.updatedAt)
    .map((task) => ({ kind: 'task', task, who: task.assigneeId ? byId.get(task.assigneeId) : undefined }))
  const staffHits: QuickHit[] = staff
    .filter((s) => s.kind === 'hired' && countsAsStaff(s) && (s.name.toLowerCase().includes(q) || roleLabel(s.role).toLowerCase().includes(q)))
    .map((s) => ({ kind: 'staff', staff: s }))
  const taskFirst = Math.min(taskHits.length, QUICK_HITS_MAX - Math.min(1, staffHits.length))
  return [...taskHits.slice(0, taskFirst), ...staffHits.slice(0, 1), ...taskHits.slice(taskFirst), ...staffHits.slice(1)].slice(0, QUICK_HITS_MAX)
}
