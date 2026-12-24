import type { ChatMessage, ChatTaskTarget, Task } from './types'
import { OFFICE_SENDER } from './mention.ts'
import { REOPEN_MS } from './taskRequests.ts'
import { taskEndedAt } from './roomWork.ts'

// 업무 대화방 (docs/specs/task-thread.md): 업무마다 대표 말·보고·질문·결재를 한 줄기로 모으고, 단체방에는 완료 보고와 대표 답이 필요한 글만 둔다.
// 숨김은 글에 적힌 표시(threadOnly)로만 정한다 — 글 내용을 읽고 짐작하지 않고, 표시가 없는 옛 글은 단체방에서 숨기지 않는다.

/** 앱이 '받는 업무'를 고른 까닭 (화면의 "앱이 고름"·"답장한 말의 업무" 표시용) */
export type ChatTargetSource = 'reply' | 'working' | 'recent' | 'none'

/** 받는 업무로 고를 수 있는 업무 한 줄 */
export interface ChatTargetCandidate {
  taskId: string
  title: string
  /** active = 이 방의 지금 하는 일 · recent = 끝난 지 3일 안 (고르면 다시 열린다) */
  group: 'active' | 'recent'
  status: Task['status']
  /** 앱이 처음 고른 업무 */
  isPicked?: boolean
}

export interface ChatTargetPreview {
  /** 표시를 보일지 — 이 방의 지금 하는 일이 1개 이상 (0개면 표시 없이 예전처럼 동작) */
  show: boolean
  /** 이대로 보내면 받게 될 직원 (받을 직원이 없으면 없음) */
  recipientId?: string
  recipientName?: string
  /** 앱이 고른 값 — 화면은 사용자가 바꾸기 전까지 이 값을 그대로 보내면 된다 */
  target: ChatTaskTarget
  /** target이 업무면 그 이름 */
  title?: string
  source: ChatTargetSource
  /** 고르는 창에 넣을 업무 (지금 하는 일 전부 + 최근 끝난 업무) */
  candidates: ChatTargetCandidate[]
}

/** 업무 대화방 한 쪽 — messages는 id 오름차순 */
export interface TaskThreadPage {
  messages: ChatMessage[]
  hasMore: boolean
  /** 업무 줄 정보 (없는 업무면 null) */
  task: {
    id: string
    title: string
    status: Task['status']
    /** 업무가 속한 방 ('' = 전체 방) */
    room: string
    assigneeId: string | null
    /** 끝난 지 3일이 지나 말하기를 막는다 — [새 일로 시키기]만 */
    isReadOnly: boolean
    /** 끝났지만 3일 안이라 여기서 말하면 다시 열린다 */
    reopensOnSend: boolean
  } | null
}

/** 끝난 업무에 말을 걸 수 있나 (3일 안) */
export const canReopen = (t: Pick<Task, 'status' | 'updatedAt'> & Partial<Pick<Task, 'history'>>, now: number): boolean =>
  t.status === 'done' && now - taskEndedAt(t) < REOPEN_MS

/** 이어진 업무 id (직원 글의 taskId·기획안, 대표 글에 붙은 업무) — 맨 위 업무로 올려 준다. 글 내용으로 짐작하지 않는다 */
export function threadTaskIdOf(m: Pick<ChatMessage, 'taskId' | 'plan' | 'linkedTask' | 'taskRoute'>, topOf: (id: string) => string): string | undefined {
  const id = m.taskId ?? m.plan?.taskId ?? m.linkedTask?.taskId ?? (m.taskRoute?.kind === 'task' ? m.taskRoute.taskId : undefined)
  return id ? topOf(id) : undefined
}

/** 단체방에 보이는 글인가: 표시가 붙은 '업무 대화방에만' 글만 빠진다 (업무 대화방에서 한 대표 말 포함) */
export const isShownInRoom = (m: Pick<ChatMessage, 'threadOnly'>): boolean => !m.threadOnly

/** 업무 대화방에 보이는 글인가: 그 업무에 확실히 이어진 글 */
export const isShownInThread = (m: Pick<ChatMessage, 'taskId' | 'plan' | 'linkedTask' | 'taskRoute'>, taskId: string, topOf: (id: string) => string): boolean =>
  threadTaskIdOf(m, topOf) === taskId

/** 업무 대화방에만 보이는 직원 글이 업무마다 몇 개 안 읽혔나 (내 글·앱 안내 줄은 세지 않는다) */
export function unreadByTask(chat: readonly ChatMessage[], seen: Readonly<Record<string, number>>, baseline: number, topOf: (id: string) => string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const m of chat) {
    if (!m.threadOnly || m.from === 'me' || m.from === OFFICE_SENDER) continue
    const id = threadTaskIdOf(m, topOf)
    if (!id || m.id <= (seen[id] ?? baseline)) continue
    out[id] = (out[id] ?? 0) + 1
  }
  return out
}

/** 보고 종류와 업무로 '업무 대화방에만' 글인지 — 업무가 확실한 착수·중간 보고 (완료 보고·답은 단체방에도) */
export const isThreadOnlyReport = (kind: string | undefined, taskId: string | undefined): boolean => Boolean(taskId) && (kind === 'start' || kind === 'step')

// ── 화면이 업무 대화방 글을 이어 붙이는 계산 (renderer/features/roomWork/thread.ts) ──

/** 실시간으로 온 글 하나를 업무 대화방 글(id 오름차순)에 반영한다: 새 글은 제자리에 끼우고, 바뀐 글은 갈아 끼우고, 다른 업무로 옮겨진 글은 뺀다 */
export function applyThreadMessage(list: readonly ChatMessage[], m: ChatMessage, taskId: string, topOf: (id: string) => string, hasMore: boolean): readonly ChatMessage[] {
  const at = list.findIndex((x) => x.id === m.id)
  if (m.isRetracted || !isShownInThread(m, taskId, topOf)) return at < 0 ? list : list.filter((x) => x.id !== m.id)
  if (at >= 0) return list.map((x) => (x.id === m.id ? m : x))
  // 아직 안 불러온 옛 글이 바뀐 것이면 위로 올려 불러올 때 함께 온다 — 사이를 건너뛰고 끼우지 않는다
  if (hasMore && list.length > 0 && m.id < list[0].id) return list
  const next = [...list, m]
  return next.length > 1 && next[next.length - 2].id > m.id ? next.sort((a, b) => a.id - b.id) : next
}

/** 최근 쪽을 다시 받았을 때: 받은 범위는 새 쪽이 맞다. 위로 불러 둔 옛 글은 이어질 때만 남긴다(사이가 비면 버리고 다시 불러오게) */
export function mergeThreadPage(list: readonly ChatMessage[], hadMore: boolean, page: Pick<TaskThreadPage, 'messages' | 'hasMore'>): { messages: ChatMessage[]; hasMore: boolean } {
  const first = page.messages[0]
  if (!first || !page.hasMore || !list.some((x) => x.id >= first.id)) return { messages: [...page.messages], hasMore: page.hasMore }
  const older = list.filter((x) => x.id < first.id)
  return { messages: [...older, ...page.messages], hasMore: older.length > 0 ? hadMore : page.hasMore }
}

/** 업무마다 마지막으로 본 글 — 단체방의 ChatSeen과 따로 저장한다 (단체방을 봤다고 업무 대화방까지 읽음이 되지 않게) */
export interface ThreadSeen {
  /** 이 기능을 처음 켰을 때의 마지막 글 — 기록이 없는 업무는 이 값부터 센다 */
  baseline: number
  tasks: Record<string, number>
}

export function markThreadSeen(seen: ThreadSeen, taskId: string, lastId: number): ThreadSeen {
  if (lastId <= (seen.tasks[taskId] ?? seen.baseline)) return seen
  return { ...seen, tasks: { ...seen.tasks, [taskId]: lastId } }
}

/** 업무 대화방에 들어갈 때 '여기부터 새 메시지' 자리 — 안 읽은 수와 같은 글만 센다 */
export function firstUnreadInThread(messages: readonly ChatMessage[], seenId: number): { id: number; count: number } | null {
  const list = messages.filter((m) => m.threadOnly && m.from !== 'me' && m.from !== OFFICE_SENDER && m.id > seenId)
  return list.length ? { id: list[0].id, count: list.length } : null
}

/** 화면만 새 버전이고 켜져 있는 앱 뒤쪽은 예전 것이라 업무 대화 통로가 없다 — 앱을 껐다 켜야 열린다 */
export const isThreadHandlerMissing = (e: unknown): boolean => e instanceof Error && e.message.includes("No handler registered for 'office:taskThread'")
