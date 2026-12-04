import { cardRoom, GLOBAL_ROOM } from './chatRooms.ts'
import type { Task } from './types'

// 대화방 '이 방의 업무'(시안 chat.js aside)와 진행 요약 줄(chat-sum) — 방의 지금 업무 하나와 그 하위 업무 줄을 고르는 순수 함수.
// 고르는 규칙: 이 방에서 시작된 맨 위 카드(하위 업무가 아닌 것) 가운데
//   ① 아직 끝나지 않은 기획 카드(가장 최근에 바뀐 것) → ② 끝나지 않은 일반 카드 → ③ 최근(RECENT_MS 안)에 끝난 기획 카드.
// 연습 카드는 뺀다. 방 값 ''(GLOBAL_ROOM)은 전체 방

type TaskLike = Pick<Task, 'id' | 'title' | 'status' | 'assigneeId' | 'updatedAt' | 'parentId' | 'plan' | 'fromChat' | 'room' | 'labId' | 'failure' | 'work' | 'isPractice'>

/** 줄 상태: 완료 · 진행 중 · 검토 중 · 대표 답 기다림 · 멈춤(실패) · 시작 전 · 기획안 승인 뒤 시작 */
export type RoomTaskState = 'done' | 'working' | 'review' | 'waiting' | 'failed' | 'queued' | 'planned'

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
}

export interface RoomWork {
  taskId: string
  title: string
  /** 기획 카드면 기획안 상태 */
  planStatus?: 'waiting' | 'revise' | 'approved'
  rows: RoomTaskRow[]
  counts: Record<RoomTaskState, number>
}

/** 끝난 기획 카드를 '이 방의 업무'로 계속 보여 주는 시간 */
export const RECENT_MS = 3 * 24 * 60 * 60 * 1000

/** 카드 한 장의 줄 상태 */
export function taskRowState(t: Pick<Task, 'status' | 'failure' | 'work'>): RoomTaskState {
  if (t.status === 'done' || t.work?.state === 'done') return 'done'
  if (t.failure) return 'failed'
  if (t.work?.state === 'awaitingUser') return 'waiting'
  if (t.status === 'review' || t.work?.state === 'review') return 'review'
  if (t.status === 'doing' || t.work?.state === 'working') return 'working'
  return 'queued'
}

const emptyCounts = (): Record<RoomTaskState, number> => ({ done: 0, working: 0, review: 0, waiting: 0, failed: 0, queued: 0, planned: 0 })

/**
 * 방의 지금 업무와 하위 업무 줄. 없으면 null.
 * labRoom: 랩 id → 방이 있는 랩이면 그 방 값 (cardRoom과 같은 규칙)
 */
export function roomWork(room: string | null | undefined, tasks: readonly TaskLike[], labRoom: (labId: string) => string | undefined, now = Date.now()): RoomWork | null {
  const key = room || GLOBAL_ROOM
  const byId = new Map(tasks.map((x) => [x.id, x]))
  const inRoom = tasks.filter((x) => !x.parentId && !x.isPractice && cardRoom(x.id, (id) => byId.get(id), labRoom) === key).sort((a, b) => b.updatedAt - a.updatedAt)
  const isOpen = (x: TaskLike) => x.status !== 'done'
  const pick = inRoom.find((x) => x.plan && isOpen(x)) ?? inRoom.find(isOpen) ?? inRoom.find((x) => x.plan && now - x.updatedAt < RECENT_MS)
  if (!pick) return null
  const rows: RoomTaskRow[] = []
  const plan = pick.plan
  if (plan) {
    const children = (plan.childIds ?? []).flatMap((id) => {
      const c = byId.get(id)
      return c ? [c] : []
    })
    if (children.length > 0) for (const c of children) rows.push({ id: c.id, title: c.title, assigneeId: c.assigneeId, state: taskRowState(c) })
    else plan.subtasks.forEach((st, i) => rows.push({ id: `${pick.id}:${i}`, title: st.title, assigneeId: st.assigneeId, assigneeName: st.assigneeName, state: plan.status === 'approved' ? 'queued' : 'planned' }))
    // 리더의 종합 보고: 카드가 끝났으면 완료, 취합 중이면 진행 중, 그 전은 시작 전
    const reportState: RoomTaskState = pick.status === 'done' ? 'done' : plan.isAggregating ? 'working' : plan.status === 'approved' ? 'queued' : 'planned'
    if (rows.length > 0) rows.push({ id: `${pick.id}:report`, title: '', assigneeId: pick.assigneeId, state: reportState, isReport: true })
  } else rows.push({ id: pick.id, title: pick.title, assigneeId: pick.assigneeId, state: taskRowState(pick) })
  const counts = emptyCounts()
  for (const r of rows) counts[r.state] += 1
  return { taskId: pick.id, title: pick.title, ...(plan ? { planStatus: plan.status } : {}), rows, counts }
}
