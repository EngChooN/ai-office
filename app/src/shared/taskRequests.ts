import { isDoneNotQuit } from './taskQuit.ts'
import type { Task, TaskRequest, TaskRequestKind } from './types'

// 업무 요청 목록 (dev-reference 49절, 대표 확정 12-07 '리더가 총괄'): 맨 위 업무 카드에 처음 요청·일하는 중 붙은 추가·수정 요청을 쌓는다.
// 리더가 추가/수정을 가르고(classify_request), 완료 보고 전에 요청마다 반영 여부를 체크한다(check_request).
// 완료 보고(검토·완료) 때 체크 안 된 추가·수정 요청이 남으면 카드의 unresolvedRequests로 화면이 노란 표시를 그린다.

/** 끝난 업무에 이어 말하면 리더가 다시 열 수 있는 기간 (대표 확정 12-07) */
export const REOPEN_MS = 3 * 24 * 60 * 60 * 1000

type CardLike = Pick<Task, 'id' | 'parentId'>

/** 맨 위 업무: parentId를 따라 올라간 카드 id (고리가 있어도 멈춘다) */
export function topTaskId<T extends CardLike>(id: string, get: (id: string) => T | undefined): string {
  const seen = new Set<string>()
  let cur = get(id)
  if (!cur) return id
  while (cur.parentId && !seen.has(cur.id)) {
    seen.add(cur.id)
    const up = get(cur.parentId)
    if (!up) break
    cur = up
  }
  return cur.id
}

/** 처음 요청 — 대화 지시 카드면 그 말(카드 내용), 아니면 카드 내용·제목. 옛 카드도 읽을 때 이것으로 채운다 */
export function initialRequestOf(t: Pick<Task, 'id' | 'title' | 'detail' | 'createdAt' | 'assigneeId' | 'fromChat' | 'room'>): TaskRequest {
  const room = t.fromChat ? (t.fromChat.room ?? '') : t.room
  return {
    id: `${t.id}:initial`,
    kind: 'initial',
    text: (t.detail.trim() || t.title).slice(0, 2000),
    at: t.createdAt,
    ...(t.fromChat ? { chatId: t.fromChat.chatId } : {}),
    ...(room !== undefined ? { room } : {}),
    toStaffId: t.assigneeId,
    state: 'doing',
  }
}

/** 처음 요청은 빼고, 아직 반영 체크가 안 된(할 일·하는 중) 추가·수정 요청 수 */
export function unresolvedCountOf(t: Pick<Task, 'requests'>): number {
  return (t.requests ?? []).filter((r) => r.kind !== 'initial' && (r.state === 'todo' || r.state === 'doing')).length
}

/** 요청 수: 추가·수정 (처음 요청 제외) · 반영 안 된 수 */
export function requestCountsOf(t: Pick<Task, 'requests'>): { add: number; change: number; unresolved: number } {
  const list = t.requests ?? []
  return { add: list.filter((r) => r.kind === 'add').length, change: list.filter((r) => r.kind === 'change').length, unresolved: unresolvedCountOf(t) }
}

/**
 * 저장·읽기 때 맞추는 값: 맨 위 카드(연습 제외)에 요청이 없으면 처음 요청 하나를 채우고,
 * 완료 보고(검토·완료) 상태면 반영 안 된 요청 수를 unresolvedRequests에 (없으면 지운다)
 */
export function normalizeRequests<T extends Task>(t: T): T {
  const needsInitial = !t.parentId && !t.isPractice && !t.requests?.length
  const base = needsInitial ? { ...t, requests: [initialRequestOf(t)] } : t
  // 끝난 카드(그만둔 것 제외)의 처음 요청은 반영된 것 — 리더가 따로 체크하지 않아 '하는 중'으로 남았다
  const isOpenInitial = (r: TaskRequest) => r.kind === 'initial' && (r.state === 'todo' || r.state === 'doing')
  const next = isDoneNotQuit(base) && base.requests?.some(isOpenInitial)
    ? { ...base, requests: base.requests.map((r) => (isOpenInitial(r) ? { ...r, state: 'done' as const } : r)) }
    : base
  const n = next.status === 'review' || next.status === 'done' ? unresolvedCountOf(next) : 0
  if (n > 0) return next.unresolvedRequests === n ? next : { ...next, unresolvedRequests: n }
  if (next.unresolvedRequests === undefined) return next
  const { unresolvedRequests: _drop, ...rest } = next
  return rest as T
}

/** 새 요청 한 줄 */
export function makeRequest(input: { kind: TaskRequestKind; text: string; at: number; chatId?: number; room?: string; toStaffId: string | null; isUnsorted?: boolean }, id: string = crypto.randomUUID()): TaskRequest {
  return {
    id,
    kind: input.kind,
    text: input.text.trim().slice(0, 2000),
    at: input.at,
    ...(input.chatId !== undefined ? { chatId: input.chatId } : {}),
    ...(input.room !== undefined ? { room: input.room } : {}),
    toStaffId: input.toStaffId,
    state: 'todo',
    ...(input.isUnsorted ? { isUnsorted: true } : {}),
  }
}

/** 분류가 끝난 요청 (분류 대기 표시를 뗀다) — 리더가 classify_request로 가르거나 대표가 [바꾸기]로 직접 고르면 */
export function sortedRequest(r: TaskRequest): TaskRequest {
  const { isUnsorted: _, ...rest } = r
  return rest
}

/** 메모 고친 글 표식(줄 기록 id → 글 지문) — 다시 켠 뒤 같은 글을 또 보내지 않는 근거. 글자가 아닌 값은 버린다 */
function parseMemoEdit(raw: unknown): Pick<TaskRequest, 'memoEdit'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const list = Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string')
  return list.length ? { memoEdit: Object.fromEntries(list) } : {}
}

/** 저장된 요청 목록 JSON을 읽는다 — 깨졌거나 모양이 안 맞는 줄은 버린다 */
export function parseRequests(raw: unknown): TaskRequest[] {
  if (!Array.isArray(raw)) return []
  const kinds = new Set(['initial', 'add', 'change'])
  const states = new Set(['todo', 'doing', 'done', 'skipped'])
  return raw.flatMap((r): TaskRequest[] => {
    if (!r || typeof r !== 'object') return []
    const v = r as Record<string, unknown>
    if (typeof v.id !== 'string' || !kinds.has(v.kind as string) || typeof v.text !== 'string' || typeof v.at !== 'number' || !states.has(v.state as string)) return []
    return [
      {
        id: v.id,
        kind: v.kind as TaskRequestKind,
        text: v.text,
        at: v.at,
        ...(typeof v.chatId === 'number' ? { chatId: v.chatId } : {}),
        ...(typeof v.room === 'string' ? { room: v.room } : {}),
        toStaffId: typeof v.toStaffId === 'string' ? v.toStaffId : null,
        state: v.state as TaskRequest['state'],
        ...(typeof v.note === 'string' && v.note ? { note: v.note } : {}),
        ...(typeof v.checkedAt === 'number' ? { checkedAt: v.checkedAt } : {}),
        ...(v.isUnsorted === true ? { isUnsorted: true } : {}),
        ...(v.reopenedFrom === 'review' || v.reopenedFrom === 'done' ? { reopenedFrom: v.reopenedFrom } : {}),
        ...parseMemoEdit(v.memoEdit),
      },
    ]
  })
}

/** 범위 안 추가로 붙은 말(결재 없이 반영)이고 그 업무에 계획이 있으면 말풍선 아래 [계획 다시 보기] — 범위 판단이 틀렸으면 대표가 바로 계획을 본다 (대표 결정 12-09) */
export const showsPlanLink = (linked: { kind: TaskRequestKind; isUnsorted?: boolean }, hasPlan: boolean): boolean => hasPlan && linked.kind === 'add' && !linked.isUnsorted
