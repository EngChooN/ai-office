import { createContext, useEffect, useMemo } from 'react'
import { create } from 'zustand'
import { onChatMessage, useOffice } from '@/store'
import { useNow } from '../status'
import { openWorkCard } from '../work/workUi'
import { showToast } from '@/lib/toast'
import { cardRoom, labRoomId, roomLabs } from '@shared/chatRooms'
import { roomKey } from '@shared/chatUnread'
import { lastChatId } from '@shared/pendingSend'
import { topTaskId } from '@shared/taskRequests'
import { applyThreadMessage, canReopen, firstUnreadInThread, isShownInThread, isThreadHandlerMissing, markThreadSeen, mergeThreadPage, threadTaskIdOf, type ThreadSeen } from '@shared/taskThread'
import { t } from '@shared/i18n'
import type { ChatMessage, Task } from '@shared/types'

// 업무 대화방 (docs/specs/task-thread.md): 단체방 가운데가 업무 하나의 대화로 바뀐다.
// 글은 저장소에서 업무별로 받고(taskThread — 방별 300개 한도와 무관) 실시간 글(onChatMessage)을 이어 붙인다. 무엇이 보이는지는 shared/taskThread.ts 규칙만 쓴다.
// 안 읽은 기준은 단체방(chatSeen)과 따로 저장한다

const PAGE = 100
/** 특정 말을 찾아 위로 불러올 때 한 묶음 */
const SEEK_PAGE = 500
const UNREAD_DELAY_MS = 300
const SEEN_KEY = 'aiOffice.threadSeen'

interface ThreadState {
  /** 지금 열린 업무 (맨 위 업무) — null이면 단체방 */
  openId: string | null
  messages: readonly ChatMessage[]
  hasMore: boolean
  /** needsRestart = 못 불러왔고, 앱을 껐다 켜야 풀린다 */
  status: 'loading' | 'ready' | 'failed' | 'needsRestart'
  seen: ThreadSeen | null
  /** 업무 대화방에만 보이는 직원 글 중 안 읽은 수 (앱 뒤쪽이 센다) */
  unread: Record<string, number>
  /** 연결한 PC가 예전 버전이라 업무 대화방을 모른다 (휴대폰·다른 PC 연결) — 예전처럼 업무 카드를 연다 */
  isUnsupported: boolean
}

export const useThread = create<ThreadState>(() => ({ openId: null, messages: [], hasMore: false, status: 'ready', seen: null, unread: {}, isUnsupported: false }))

/** 업무 대화방 안의 말풍선인지 — 말풍선 버튼이 보내는 말도 이 업무로 가고, 읽기 전용이면 말하는 버튼을 뺀다 */
export const ThreadContext = createContext<{ taskId: string; isReadOnly: boolean } | null>(null)

const isOldPcError = (e: unknown) => (e as { code?: string } | null)?.code === 'unknown_method'
/** 예전 PC면 표시해 두고 true — 다시 연결하면 다시 묻는다 (chatLoadSeq) */
export function noteOldPc(e: unknown): boolean {
  if (!isOldPcError(e)) return false
  useThread.setState({ isUnsupported: true })
  return true
}

/** 하위 업무면 맨 위 업무로 */
export const topOfTasks = (tasks: readonly Task[]) => {
  const byId = new Map(tasks.map((x) => [x.id, x]))
  return (id: string) => topTaskId(id, (x) => byId.get(x))
}
const topOf = (id: string) => topOfTasks(useOffice.getState().tasks)(id)
export function useTopOf() {
  const tasks = useOffice((s) => s.tasks)
  return useMemo(() => topOfTasks(tasks), [tasks])
}

// ── 글 불러오기 ──

// 응답을 기다리는 동안 실시간으로 온 글은 모았다가 응답 위에 다시 얹는다 (옛 응답이 새 글·옮긴 글을 덮지 않게)
const inflight = new Set<ChatMessage[]>()
let loadSeq = 0

const withEvents = (messages: readonly ChatMessage[], hasMore: boolean, events: readonly ChatMessage[], taskId: string) => events.reduce((list, m) => applyThreadMessage(list, m, taskId, topOf, hasMore), messages)

async function fetchPage(taskId: string, opts: { beforeId?: number; limit: number }) {
  const events: ChatMessage[] = []
  inflight.add(events)
  try {
    return { page: await window.office.taskThread(taskId, opts), events }
  } finally {
    inflight.delete(events)
  }
}

/** 최근 쪽을 받는다 (처음·다시 연결·하위 업무가 바뀜). 이미 있던 글은 그대로 두고 갈아 끼운다 */
async function loadLatest(taskId: string): Promise<void> {
  const seq = ++loadSeq
  try {
    const { page, events } = await fetchPage(taskId, { limit: PAGE })
    if (seq !== loadSeq || useThread.getState().openId !== taskId) return
    useThread.setState((s) => {
      const merged = mergeThreadPage(s.messages, s.hasMore, page)
      return { ...merged, messages: withEvents(merged.messages, merged.hasMore, events, taskId), status: 'ready' }
    })
  } catch (e) {
    if (seq !== loadSeq || useThread.getState().openId !== taskId) return
    if (noteOldPc(e)) {
      closeThread()
      return openWorkCard(taskId)
    }
    useThread.setState((s) => ({ status: s.messages.length > 0 ? 'ready' : isThreadHandlerMissing(e) ? 'needsRestart' : 'failed' }))
  }
}

/** 위로 더 불러오기. onBefore: 붙이기 직전 (보던 자리 지키기) */
export async function loadOlderThread(onBefore?: () => void, limit = PAGE): Promise<void> {
  const { openId: taskId, messages, hasMore } = useThread.getState()
  const first = messages[0]
  if (!taskId || !hasMore || !first) return
  const { page, events } = await fetchPage(taskId, { beforeId: first.id, limit })
  const now = useThread.getState()
  // 기다리는 사이 업무를 바꿨거나 최근 쪽을 다시 받아 앞이 달라졌으면 버린다
  if (now.openId !== taskId || now.messages[0]?.id !== first.id) return
  onBefore?.()
  const known = new Set(now.messages.map((m) => m.id))
  useThread.setState({ messages: withEvents([...page.messages.filter((m) => !known.has(m.id)), ...now.messages], page.hasMore, events, taskId), hasMore: page.hasMore })
}

export const retryThread = () => {
  const { openId } = useThread.getState()
  if (!openId) return
  useThread.setState({ status: 'loading' })
  void loadLatest(openId)
}

// ── 열고 닫기 ──

const roomOfTask = (taskId: string): string | null => {
  const { tasks, labs, chatRoom } = useOffice.getState()
  const byId = new Map(tasks.map((x) => [x.id, x]))
  const labRooms = new Set(roomLabs(labs).map((l) => l.id))
  const room = cardRoom(taskId, (id) => byId.get(id), (id) => (labRooms.has(id) ? labRoomId(id) : undefined))
  // 방이 없는 카드(보드에서 만듦)는 지금 보던 방에서 연다
  return room === undefined ? chatRoom : room || null
}

/**
 * 업무 대화방을 연다 — 그 업무가 있는 방으로 가서 가운데를 그 업무 대화로 바꾼다. focusId: 그 말풍선까지 불러와 옮겨 간다.
 * 연습 카드와 예전 PC에서는 예전처럼 업무 카드를 연다
 */
export async function openTaskThread(id: string, focusId?: number): Promise<void> {
  const taskId = topOf(id)
  const task = useOffice.getState().tasks.find((x) => x.id === taskId)
  if (!task) return showToast({ kind: 'err', title: t('thread.gone') })
  if (task.isPractice || useThread.getState().isUnsupported) return openWorkCard(taskId)
  if (useThread.getState().openId !== taskId) {
    // openChatRoom을 먼저 — 방이 바뀌면 열린 업무 대화를 닫는 구독(아래)이 먼저 돌고 그 위에 새로 연다
    useOffice.getState().openChatRoom(roomOfTask(taskId))
    useOffice.getState().setChatReply(null)
    useThread.setState({ openId: taskId, messages: [], hasMore: false, status: 'loading' })
    await loadLatest(taskId)
  }
  if (focusId === undefined) return
  try {
    while (useThread.getState().openId === taskId && !useThread.getState().messages.some((m) => m.id === focusId)) {
      const first = useThread.getState().messages[0]?.id
      if (!useThread.getState().hasMore || first === undefined || first < focusId) return
      await loadOlderThread(undefined, SEEK_PAGE)
      if (useThread.getState().messages[0]?.id === first) return
    }
  } catch {
    return showToast({ kind: 'err', title: t('talk.older.failed') })
  }
  if (useThread.getState().openId === taskId) useOffice.getState().focusChat(focusId)
}

export function closeThread() {
  if (useThread.getState().openId === null) return
  loadSeq++
  useOffice.getState().setChatReply(null)
  useThread.setState({ openId: null, messages: [], hasMore: false, status: 'ready' })
}

/** 이 말풍선을 업무 대화방에서 보여야 하나: 단체방에 안 보이는 글이거나, 지금 열린 업무의 글이면 그 업무 id */
export function threadForMessage(m: ChatMessage): string | null {
  const { openId } = useThread.getState()
  if (openId && isShownInThread(m, openId, topOf)) return openId
  return m.threadOnly ? (threadTaskIdOf(m, topOf) ?? null) : null
}

// ── 안 읽은 수 ──

function loadSeen(): ThreadSeen | null {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null') as ThreadSeen | null
    return v && typeof v.baseline === 'number' && v.tasks && typeof v.tasks === 'object' ? v : null
  } catch {
    return null
  }
}

function saveSeen(seen: ThreadSeen) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
  } catch {
    // 저장하지 못해도 이번 실행 동안은 화면 상태로 센다
  }
}

let unreadTimer: ReturnType<typeof setTimeout> | undefined
let unreadSeq = 0
function scheduleUnread() {
  clearTimeout(unreadTimer)
  unreadTimer = setTimeout(() => void refreshUnread(), UNREAD_DELAY_MS)
}

async function refreshUnread() {
  const { seen, isUnsupported } = useThread.getState()
  if (!seen || isUnsupported) return
  const seq = ++unreadSeq
  const lastId = lastChatId(useOffice.getState().chat)
  try {
    const unread = await window.office.taskThreadUnread(seen.tasks, seen.baseline)
    if (seq !== unreadSeq) return
    // 기다리는 사이 읽었으면 그 값으로 다시 센다
    if (useThread.getState().seen !== seen) return scheduleUnread()
    useThread.setState({ unread })
    // 다 읽었으면 기준점을 앞으로 옮겨 업무별 기록이 쌓이지 않게 한다 (lastId까지는 방금 앱 뒤쪽이 함께 셌다)
    if (Object.keys(unread).length === 0 && Object.keys(seen.tasks).length > 0) {
      const next = { baseline: Math.max(seen.baseline, lastId), tasks: Object.fromEntries(Object.entries(seen.tasks).filter(([, id]) => id > lastId)) }
      useThread.setState({ seen: next })
      saveSeen(next)
    }
  } catch (e) {
    noteOldPc(e)
  }
}

export function markThreadRead(taskId: string, lastId: number) {
  const { seen, unread } = useThread.getState()
  if (!seen) return
  const next = markThreadSeen(seen, taskId, lastId)
  if (next === seen) return
  const { [taskId]: _, ...rest } = unread
  useThread.setState({ seen: next, ...(taskId in unread ? { unread: rest } : {}) })
  saveSeen(next)
}

export const threadDivider = (taskId: string) => {
  const { messages, seen } = useThread.getState()
  return seen ? firstUnreadInThread(messages, seen.tasks[taskId] ?? seen.baseline) : null
}

/** 안 읽은 수: 업무별 · 방별 합 · 전체 합 */
export function useThreadUnread(): { byTask: Record<string, number>; byRoom: Record<string, number>; total: number } {
  const unread = useThread((s) => s.unread)
  const tasks = useOffice((s) => s.tasks)
  const labs = useOffice((s) => s.labs)
  return useMemo(() => {
    const byTask: Record<string, number> = {}
    const byRoom: Record<string, number> = {}
    let total = 0
    const ids = Object.keys(unread)
    if (ids.length === 0) return { byTask, byRoom, total }
    const byId = new Map(tasks.map((x) => [x.id, x]))
    const labRooms = new Set(roomLabs(labs).map((l) => l.id))
    for (const id of ids) {
      if (!byId.has(id)) continue
      const room = cardRoom(id, (x) => byId.get(x), (x) => (labRooms.has(x) ? labRoomId(x) : undefined))
      // 어느 방 목록에도 없는 업무는 눌러 읽을 줄이 없다
      if (room === undefined) continue
      byTask[id] = unread[id]
      byRoom[roomKey(room)] = (byRoom[roomKey(room)] ?? 0) + unread[id]
      total += unread[id]
    }
    return { byTask, byRoom, total }
  }, [unread, tasks, labs])
}

// ── 앱 상태와 잇기 ──

onChatMessage((m) => {
  for (const events of inflight) events.push(m)
  const { openId, messages, hasMore, status } = useThread.getState()
  // 못 불러온 화면에는 얹지 않는다 — 새 글 하나만 남고 다시 불러오기 버튼이 사라진다 (다시 부르면 함께 온다)
  if (openId && status === 'ready') {
    const next = applyThreadMessage(messages, m, openId, topOf, hasMore)
    if (next !== messages) useThread.setState({ messages: next })
  }
  if (m.from !== 'me' && threadTaskIdOf(m, (id) => id)) scheduleUnread()
})

useOffice.subscribe((s, prev) => {
  // 다른 방을 열거나 같은 방을 다시 열면(방 목록·알림) 단체방으로
  if (s.chatRoom !== prev.chatRoom || s.chatOpenSeq !== prev.chatOpenSeq) closeThread()
  // 기록을 (다시) 읽었다 = 처음 켬·다시 연결: 놓친 글과 안 읽은 수를 다시 받는다
  if (s.chatLoadSeq !== prev.chatLoadSeq) {
    let seen = useThread.getState().seen ?? loadSeen()
    if (!seen) {
      // 처음 켠 PC는 지금까지의 글을 다 읽은 것으로 시작한다
      seen = { baseline: lastChatId(s.chat), tasks: {} }
      saveSeen(seen)
    }
    useThread.setState({ seen, isUnsupported: false })
    scheduleUnread()
    const { openId } = useThread.getState()
    if (openId) void loadLatest(openId)
  }
})

/** 열린 업무 (카드) — 말할 수 있는지까지. 업무가 지워지면 단체방으로 돌려보내고, 하위 업무가 늘거나 줄면 글을 다시 받는다 */
export function useOpenThread(): { task: Task; isReadOnly: boolean; reopensOnSend: boolean } | null {
  const openId = useThread((s) => s.openId)
  const tasks = useOffice((s) => s.tasks)
  const isLoaded = useOffice((s) => s.isLoaded)
  const now = useNow(60_000)
  const task = useMemo(() => (openId ? tasks.find((x) => x.id === openId) : undefined), [tasks, openId])
  useEffect(() => {
    if (!openId || !isLoaded || task) return
    closeThread()
    showToast({ title: t('thread.deleted') })
  }, [openId, isLoaded, task])
  // 다른 업무의 하위로 옮겨졌으면 맨 위 업무로
  const topId = useMemo(() => (task ? topOfTasks(tasks)(task.id) : null), [task, tasks])
  useEffect(() => {
    if (openId && topId && topId !== openId) void openTaskThread(topId)
  }, [openId, topId])
  const family = useMemo(() => {
    if (!openId) return ''
    const top = topOfTasks(tasks)
    return tasks.filter((x) => top(x.id) === openId).map((x) => x.id).sort().join(',')
  }, [tasks, openId])
  useEffect(() => {
    if (openId && useThread.getState().status === 'ready') void loadLatest(openId)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 하위 업무 구성이 바뀔 때만
  }, [family])
  return useMemo(() => {
    if (!task) return null
    const isOld = task.status === 'done' && !canReopen(task, now)
    return { task, isReadOnly: isOld, reopensOnSend: task.status === 'done' && !isOld }
  }, [task, now])
}
