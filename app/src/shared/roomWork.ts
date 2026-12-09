import { cardRoom, GLOBAL_ROOM } from './chatRooms.ts'
import { isQuitTask } from './taskQuit.ts'
import { requestCountsOf } from './taskRequests.ts'
import { isWaitingTurn } from './todayQueue.ts'
import type { Task } from './types'

// 대화방 '이 방의 업무'(시안 chat.js aside)와 진행 요약 줄(chat-sum) — 방의 지금 업무 하나와 그 하위 업무 줄을 고르는 순수 함수.
// 고르는 규칙: 이 방에서 시작된 맨 위 기획 카드(plan이 있는 것) 가운데
//   ① 아직 끝나지 않은 것(가장 최근에 바뀐 것) → ② 최근(RECENT_MS 안)에 끝난 것.
// 기획 없는 카드(대표가 리더에게 보낸 질문·대화 지시로 생긴 카드)는 띄우지 않고 업무 보드에만 둔다 (대표 결정 12-05).
// 대표가 [그만두기]로 닫은 기획(plan.quitAt)도 최근 끝난 기획으로 띄우되 '그만둠'(회색)으로 — 열린 기획이 있으면 그쪽이 먼저다.
// 연습 카드는 뺀다. 방 값 ''(GLOBAL_ROOM)은 전체 방

type TaskLike = Pick<Task, 'id' | 'title' | 'status' | 'assigneeId' | 'updatedAt' | 'parentId' | 'plan' | 'fromChat' | 'room' | 'labId' | 'failure' | 'work' | 'isPractice'> & Partial<Pick<Task, 'createdAt' | 'result' | 'requests' | 'history'>>

/** 줄 상태: 완료 · 그만둠(대표가 기획을 그만둬 진행하지 않음) · 진행 중 · 순서 기다림(담당 대기열에 줄 섬) · 검토 중 · 대표 답 기다림 · 멈춤(실패) · 시작 전 · 기획안 승인 뒤 시작 */
export type RoomTaskState = 'done' | 'quit' | 'working' | 'waitTurn' | 'review' | 'waiting' | 'failed' | 'queued' | 'planned'

export interface RoomTaskRow {
  /** 하위 카드 id (기획안 단계 줄은 `${기획 카드 id}:${순번}`, 종합 보고 줄은 `${기획 카드 id}:report`) */
  id: string
  title: string
  assigneeId: string | null
  /** 기획안 단계 줄은 기획안에 적힌 담당 이름 */
  assigneeName?: string
  state: RoomTaskState
  /** 리더의 종합 보고 줄 (제목은 화면이 붙인다) */
  isReport?: boolean
  /** 이 줄에서 누를 수 있는 것 — 멈췄거나 걸려서 손써야 할 때만 (진행 중·끝난 줄·앞 일이 진행 중인 시작 전 줄은 없음) */
  action?: RoomRowAction
  /**
   * 종합 보고가 올라와 대표 확인을 기다리는 줄(state 'review') — [보기]·[확인].
   * since: 보고 메시지를 방에서 찾을 때의 시작 시각(취합 시작 무렵 — 하위 업무가 마지막으로 바뀐 때). 카드에 적힌 보고는 RoomWork.reportChatId
   */
  review?: { taskId: string; since: number }
}

/**
 * 줄·기획 머리의 버튼이 할 일. 화면은 이 값만 보고 통로를 부른다
 * - resumePlan: 멈춘 기획을 이어서 진행 (앞 결과를 붙여 다음 차례 — 멈춘 하위 업무부터 — 를 다시 맡긴다)
 * - retry: 같은 담당에게 다시 맡기기 (업무 보드 '다시 시도'와 같은 길)
 * - pickAssignee: 담당이 없어 못 맡김 → 담당 고르기 창
 * - releaseHold: 한도 보류로 걸린 다음 차례를 지금 시작 (보류 항목 id = 카드 id)
 */
export type RoomRowAction =
  | { kind: 'resumePlan'; planId: string }
  | { kind: 'retry'; taskId: string; staffId: string }
  | { kind: 'pickAssignee'; taskId: string }
  | { kind: 'releaseHold'; itemId: string }

export interface RoomWork {
  taskId: string
  title: string
  /** 기획안 상태 */
  planStatus: 'waiting' | 'revise' | 'approved'
  /** 대표가 [그만두기]로 닫은 기획 — 머리에 회색 '그만둠' */
  isQuit: boolean
  rows: RoomTaskRow[]
  counts: Record<RoomTaskState, number>
  /** 취합 뒤 리더가 올린 마지막 보고 메시지 id (카드에 적힌 것 — 없으면 화면이 방 메시지에서 찾는다) */
  reportChatId?: number
  /** 기획이 멈춘 상태면 칸 맨 위 안내 — reason: 첫 멈춤 하위 업무의 실패 까닭, action: 이어서 진행(담당 리더가 없으면 담당 고르기). 안내엔 [그만두기]도 (quitPlan) */
  paused?: { reason?: string; action: RoomRowAction }
  /** 아래 버튼 줄 [멈추기]: 승인된 기획이 진행 중이고 안 멈췄을 때 (office.stopTask — 기획 전체 멈춤) */
  canStop: boolean
  /** [업무 개요] 창에 보일 것 */
  overview: RoomWorkOverview
}

/** [업무 개요] 창: 빈 칸은 화면이 숨긴다 (개요 없이 올린 옛 기획은 제목·요청 시각·진행 수만) */
export interface RoomWorkOverview {
  summary?: string
  why?: string
  /** 대표가 정한 것: 기획을 올릴 때 리더가 적은 것 + 승인하며 남긴 말 */
  decided: string[]
  /** 요청 시각 (카드를 만든 때 — 대화 지시 카드면 그 메시지를 받은 때) */
  requestedAt?: number
  /** 원래 요청 메시지 (대화 지시로 생긴 카드만) — [원래 요청 메시지로 가기] */
  requestChat?: { room: string | null; chatId: number }
  /** 하위 업무 n개 중 m개 완료 (종합 보고 줄은 빼고) · 그만둔 하위 수 (완료에 넣지 않는다) */
  done: number
  total: number
  quit: number
}

/** 끝난 기획 카드를 '이 방의 업무'로 계속 보여 주는 시간 */
export const RECENT_MS = 3 * 24 * 60 * 60 * 1000

/**
 * 카드 한 장의 줄 상태. queued: 직원 대기열에 줄 선 카드 id (shared/todayQueue queuedIdSet) — 진행 중 칸이라도 차례를 기다리면 '순서 기다림'.
 * 기획 부모 카드는 원래대로 (업무 보드 badgeOf와 같은 규칙)
 */
export function taskRowState(t: Pick<Task, 'status' | 'failure' | 'work'> & Partial<Pick<Task, 'id' | 'plan' | 'result'>>, queued?: ReadonlySet<string>): RoomTaskState {
  if (isQuitTask(t)) return 'quit'
  if (t.status === 'done' || t.work?.state === 'done') return 'done'
  if (t.failure) return 'failed'
  if (t.work?.state === 'awaitingUser') return 'waiting'
  if (t.status === 'review' || t.work?.state === 'review') return 'review'
  if (t.id !== undefined && !t.plan && isWaitingTurn({ id: t.id, status: t.status }, queued)) return 'waitTurn'
  if (t.status === 'doing' || t.work?.state === 'working') return 'working'
  return 'queued'
}

const emptyCounts = (): Record<RoomTaskState, number> => ({ done: 0, quit: 0, working: 0, waitTurn: 0, review: 0, waiting: 0, failed: 0, queued: 0, planned: 0 })

/**
 * 방의 지금 업무와 하위 업무 줄. 없으면 null.
 * labRoom: 랩 id → 방이 있는 랩이면 그 방 값 (cardRoom과 같은 규칙)
 * heldIds: 한도 보류 중인 카드 id (planHold.items 중 task) — 다음 차례가 여기 있으면 '지금 시작'
 * queued: 직원 대기열에 줄 선 카드 id — 그 하위 줄은 '순서 기다림' (taskRowState)
 */
export function roomWork(room: string | null | undefined, tasks: readonly TaskLike[], labRoom: (labId: string) => string | undefined, now = Date.now(), heldIds: ReadonlySet<string> = new Set(), queued?: ReadonlySet<string>): RoomWork | null {
  const key = room || GLOBAL_ROOM
  const byId = new Map(tasks.map((x) => [x.id, x]))
  const inRoom = tasks.filter((x) => !x.parentId && !x.isPractice && cardRoom(x.id, (id) => byId.get(id), labRoom) === key).sort((a, b) => b.updatedAt - a.updatedAt)
  const isOpen = (x: TaskLike) => x.status !== 'done'
  const pick = inRoom.find((x) => x.plan && isOpen(x)) ?? inRoom.find((x) => x.plan && now - x.updatedAt < RECENT_MS)
  const plan = pick?.plan
  if (!pick || !plan) return null
  const rows: RoomTaskRow[] = []
  const children = (plan.childIds ?? []).flatMap((id) => {
    const c = byId.get(id)
    return c ? [c] : []
  })
  if (children.length > 0) for (const c of children) rows.push({ id: c.id, title: c.title, assigneeId: c.assigneeId, state: taskRowState(c, queued), ...childAction(c) })
  else plan.subtasks.forEach((st, i) => rows.push({ id: `${pick.id}:${i}`, title: st.title, assigneeId: st.assigneeId, assigneeName: st.assigneeName, state: plan.status === 'approved' ? 'queued' : 'planned' }))
  // 리더의 종합 보고: 카드가 끝났으면 완료, 보고가 올라와 검토 칸이면 확인 대기, 취합 중(진행 중 카드)이면 진행 중, 그 전은 시작 전
  // (isAggregating은 검토로 가도 남아 있어 그것만 보면 다 끝난 보고가 '진행 중'으로 보인다)
  const isQuit = isQuitTask(pick)
  const reportState: RoomTaskState =
    isQuit ? 'quit' : pick.status === 'done' ? 'done' : pick.status === 'review' ? 'review' : pick.status === 'doing' && plan.isAggregating ? 'working' : plan.status === 'approved' ? 'queued' : 'planned'
  const review = reportState === 'review' ? { review: { taskId: pick.id, since: Math.max(0, ...children.map((c) => c.updatedAt)) } } : {}
  if (rows.length > 0) rows.push({ id: `${pick.id}:report`, title: '', assigneeId: pick.assigneeId, state: reportState, isReport: true, ...review })
  const counts = emptyCounts()
  for (const r of rows) counts[r.state] += 1
  const paused = isPlanPaused(pick) ? { ...pausedReason(rows, byId), action: pick.assigneeId ? resume(pick.id) : pickOf(pick.id) } : undefined
  const canStop = pick.status === 'doing' && plan.status === 'approved' && !plan.isPaused
  return {
    taskId: pick.id,
    title: pick.title,
    planStatus: plan.status,
    isQuit,
    rows,
    counts,
    ...(plan.reportChatId !== undefined ? { reportChatId: plan.reportChatId } : {}),
    ...(paused ? { paused } : {}),
    canStop,
    overview: workOverview(pick, rows),
  }

  /** 기획 하위 줄: 기획이 멈췄으면 칸 맨 위 [이어서 진행]이 맡으니 담당 없는 멈춤 줄의 [담당 정하기]만, 아니면 멈춤 줄 다시 시도·'걸린 다음 차례' 지금 시작 */
  function childAction(c: TaskLike): Pick<RoomTaskRow, 'action'> {
    if (!pick || isPlanPaused(pick)) return c.failure && !c.assigneeId && c.status !== 'done' ? { action: pickOf(c.id) } : {}
    if (c.failure) return failedAction(c)
    return c.id === stuckNextId(pick) ? stuckAction(c) : {}
  }
  function stuckAction(c: TaskLike): Pick<RoomTaskRow, 'action'> {
    if (!c.assigneeId) return { action: pickOf(c.id) }
    return heldIds.has(c.id) ? { action: { kind: 'releaseHold', itemId: c.id } } : {}
  }
  /** 진행 중인 하위가 없는데 차례가 '시작 전'에 머문 하위 카드 id — 앞 일이 진행 중이거나 다 끝났으면(취합) 없음 */
  function stuckNextId(p: TaskLike): string | undefined {
    if (p.status === 'done' || p.plan?.status !== 'approved' || p.plan.isAggregating) return undefined
    const children = (p.plan.childIds ?? []).flatMap((id) => byId.get(id) ?? [])
    // 기획은 검토·완료로 간 하위를 끝난 것으로 보고 다음 차례로 넘어간다 (office.advancePlan과 같은 기준)
    const next = children.find((c) => c.status !== 'review' && c.status !== 'done')
    return next && next.status === 'todo' && !next.failure ? next.id : undefined
  }
}

/** [업무 개요] 창 내용 — 기획 카드와 줄 목록에서 */
function workOverview(card: TaskLike, rows: RoomTaskRow[]): RoomWorkOverview {
  const plan = card.plan
  const ov = plan?.overview
  // 승인하며 남긴 말도 대표가 정한 것 (다시 기획 중의 피드백은 아직 고칠 점이라 뺀다)
  const approvalNote = plan?.status === 'approved' ? plan.feedback.trim() : ''
  const decided = [ov?.decided?.trim() ?? '', approvalNote].filter(Boolean)
  const subRows = rows.filter((r) => !r.isReport)
  return {
    ...(ov?.summary ? { summary: ov.summary } : {}),
    ...(ov?.why ? { why: ov.why } : {}),
    decided,
    ...(card.createdAt ? { requestedAt: card.createdAt } : {}),
    ...(card.fromChat ? { requestChat: card.fromChat } : {}),
    done: subRows.filter((r) => r.state === 'done').length,
    total: subRows.length,
    quit: subRows.filter((r) => r.state === 'quit').length,
  }
}

/** 승인된 기획이 멈춘 채 끝나지 않았는가 */
function isPlanPaused(t: TaskLike) {
  return t.status !== 'done' && t.plan?.status === 'approved' && !!t.plan.isPaused
}

const resume = (planId: string): RoomRowAction => ({ kind: 'resumePlan', planId })
const pickOf = (taskId: string): RoomRowAction => ({ kind: 'pickAssignee', taskId })

/** 멈춤(실패) 카드의 버튼: 같은 담당에게 다시 — 담당이 없으면 담당 고르기 (기획이 멈춰 있으면 childAction이 칸 맨 위 [이어서 진행]에 맡긴다) */
function failedAction(t: TaskLike): Pick<RoomTaskRow, 'action'> {
  if (!t.failure || t.status === 'done') return {}
  if (!t.assigneeId) return { action: pickOf(t.id) }
  return { action: { kind: 'retry', taskId: t.id, staffId: t.assigneeId } }
}

/** 멈춘 기획 안내의 까닭 한 줄: 첫 멈춤 하위 업무의 실패 까닭 */
function pausedReason(rows: RoomTaskRow[], byId: Map<string, TaskLike>): { reason?: string } {
  const reason = rows.flatMap((r) => (r.state === 'failed' ? (byId.get(r.id)?.failure?.reason ?? []) : []))[0]
  return reason ? { reason } : {}
}

// 대화방 '이 방의 업무' 목록 — 지금 하는 업무(열린 카드 전부)와 지난 업무(끝난 날별 묶음, 30일 안).
// 기획 카드와 대화 카드 모두, 맨 위 카드만 (연습 카드 제외). 방 규칙은 roomWork와 같다 (cardRoom)

/** 지난 업무로 보여 주는 기간 — 이보다 오래 전에 끝난 카드는 olderCount로만 센다 */
export const PAST_MS = 30 * 24 * 60 * 60 * 1000

/** 목록 한 줄 */
export interface RoomWorkItem {
  taskId: string
  title: string
  /** 기획 카드(plan 있음) · 대화 카드(plan 없음) */
  kind: 'plan' | 'chat'
  state: RoomTaskState
  assigneeId: string | null
  updatedAt: number
  /** 끝난 시각 (끝난 카드만) — 단계 기록의 마지막 완료, 없으면 updatedAt */
  endedAt?: number
  /** 하위 업무 완료 수/전체 (기획 카드만, 그만둔 하위는 완료에 넣지 않는다) */
  sub?: { done: number; total: number }
  /** 요청 수: 추가·수정 (처음 요청 제외) · 반영 안 된 수 */
  requests: { add: number; change: number; unresolved: number }
  /** 대화 지시로 생긴 카드면 그 메시지 id */
  chatId?: number
}

/** 지난 업무 하루 묶음 — day: 로컬 날짜 'YYYY-MM-DD', dayStart: 그날 0시 */
export interface RoomWorkPastGroup {
  day: string
  dayStart: number
  items: RoomWorkItem[]
}

/** 방의 업무 목록: current 열린 카드(최근 바뀐 순) · past 끝난 날별 묶음(최근 날 먼저) · olderCount 30일보다 오래된 끝난 카드 수 */
export interface RoomWorkList {
  current: RoomWorkItem[]
  past: RoomWorkPastGroup[]
  olderCount: number
}

/** '오래 그대로' 기준 (51절): 시작 전 업무가 이보다 오래 손대지 않았으면 목록 위 안내 줄·노랑 날짜로 정리를 권한다 */
export const STALE_MS = 7 * 24 * 60 * 60 * 1000

/** 지금 하는 일 가운데 시작 전(queued)으로 STALE_MS 넘게 그대로인 줄 */
export const isStaleItem = (it: Pick<RoomWorkItem, 'state' | 'updatedAt'>, now: number) => it.state === 'queued' && now - it.updatedAt > STALE_MS

/** 끝난 시각: 단계 기록에서 완료(done)의 마지막 시각, 없으면 updatedAt */
export function taskEndedAt(t: Pick<Task, 'updatedAt'> & Partial<Pick<Task, 'history'>>): number {
  const h = t.history ?? []
  for (let i = h.length - 1; i >= 0; i--) if (h[i].state === 'done') return h[i].at
  return t.updatedAt
}

/** 로컬 날짜 키 'YYYY-MM-DD'와 그날 0시 */
function localDay(at: number): { day: string; dayStart: number } {
  const d = new Date(at)
  const y = d.getFullYear()
  const m = d.getMonth()
  const dd = d.getDate()
  return { day: `${y}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, dayStart: new Date(y, m, dd).getTime() }
}

/**
 * 방의 업무 목록 (지금 업무 + 지난 업무).
 * labRoom: 랩 id → 방이 있는 랩이면 그 방 값 (cardRoom과 같은 규칙)
 * opts.pastAll: 더 보기 — 30일 제한 없이 끝난 카드를 모두 past에 (그때 olderCount 0)
 * opts.queued: 직원 대기열에 줄 선 카드 id — 그 줄은 '순서 기다림' (taskRowState)
 */
export function roomWorkList(room: string | null | undefined, tasks: readonly TaskLike[], labRoom: (labId: string) => string | undefined, now = Date.now(), opts: { pastAll?: boolean; queued?: ReadonlySet<string> } = {}): RoomWorkList {
  const key = room || GLOBAL_ROOM
  const byId = new Map(tasks.map((x) => [x.id, x]))
  const inRoom = tasks.filter((x) => !x.parentId && !x.isPractice && cardRoom(x.id, (id) => byId.get(id), labRoom) === key)
  const current = inRoom.filter((x) => x.status !== 'done').sort((a, b) => b.updatedAt - a.updatedAt).map((x) => itemOf(x))
  const ended = inRoom.filter((x) => x.status === 'done').map((x) => itemOf(x, taskEndedAt(x)))
  const shown = opts.pastAll ? ended : ended.filter((x) => now - (x.endedAt ?? 0) < PAST_MS)
  const olderCount = ended.length - shown.length
  shown.sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))
  const past: RoomWorkPastGroup[] = []
  for (const it of shown) {
    const { day, dayStart } = localDay(it.endedAt ?? 0)
    const last = past[past.length - 1]
    if (last && last.day === day) last.items.push(it)
    else past.push({ day, dayStart, items: [it] })
  }
  return { current, past, olderCount }

  function itemOf(t: TaskLike, endedAt?: number): RoomWorkItem {
    return {
      taskId: t.id,
      title: t.title,
      kind: t.plan ? 'plan' : 'chat',
      state: taskRowState(t, opts.queued),
      assigneeId: t.assigneeId,
      updatedAt: t.updatedAt,
      ...(endedAt !== undefined ? { endedAt } : {}),
      ...(t.plan ? { sub: subOf(t.plan) } : {}),
      requests: requestCountsOf(t),
      ...(t.fromChat ? { chatId: t.fromChat.chatId } : {}),
    }
  }
  function subOf(plan: NonNullable<TaskLike['plan']>): { done: number; total: number } {
    const ids = plan.childIds ?? []
    if (ids.length === 0) return { done: 0, total: plan.subtasks.length }
    const children = ids.flatMap((id) => byId.get(id) ?? [])
    return { done: children.filter((c) => taskRowState(c) === 'done').length, total: children.length }
  }
}
