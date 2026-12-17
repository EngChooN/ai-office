// 개발 미리보기 전용 '업무 대화방'(docs/specs/task-thread.md) 가짜 통로와 자료. 실제 앱 뒤쪽(main/office.ts·db.ts)과 같은 규칙·같은 모양으로 답한다
// 통로 sendChat·previewChatTarget·taskThread·taskThreadUnread·saveChatReservation은 늘 있고, 자료와 나머지 통로는 ?thread=one|many|hidden일 때만 넣는다
//   one: 진행 중 업무 1개 · many: 진행 중 3(하나는 대화 없음)·끝난 지 1일·5일 · hidden: 글 800개, 최근 400개에는 단체방에 보이는 글이 2개뿐(hiddenAll=1이면 0개)
//   seen=keep: 새로고침해도 읽은 자리를 지우지 않는다 (없으면 열 때마다 안 읽은 글이 있는 처음 상태로)
// 시험 손잡이: window.__calls = [{name, args}] (받은 순서) · window.__fake.pushMessage / updateMessage / removeTask
import { chatResponder, chatRoomMembers, chatRoomMentionTargets, cardRoom, findRoom, GLOBAL_ROOM, labRoomId } from '@shared/chatRooms'
import { t } from '@shared/i18n'
import { mentionTargets, OFFICE_SENDER, parseMentions } from '@shared/mention'
import { QUICK_ROOM_PREFIX } from '@shared/quickChat'
import { roomWorkList } from '@shared/roomWork'
import { makeRequest, normalizeRequests, REOPEN_MS, topTaskId } from '@shared/taskRequests'
import { canReopen, isShownInThread, isThreadOnlyReport, threadTaskIdOf, unreadByTask, type ChatTargetCandidate, type ChatTargetPreview, type TaskThreadPage } from '@shared/taskThread'
import type { Attachment, ChatMessage, ChatPage, ChatReservation, ChatReservationAction, ChatReservationInput, ChatSendMode, ChatTaskTarget, OfficeSnapshot, Staff, Task } from '@shared/types'

type Mode = 'one' | 'many' | 'hidden'
interface ThreadFakeHandles {
  /** 새 글 하나를 실제처럼 올린다 (빈 칸은 정리드가 방 lab:lab1에 지금 쓴 글). 올린 글을 돌려준다 */
  pushMessage(msg: Partial<ChatMessage>): ChatMessage
  /** 있는 글을 바꾼다 — 값이 undefined·null인 칸은 지운다 (없는 id면 null) */
  updateMessage(id: number, patch: { [K in keyof ChatMessage]?: ChatMessage[K] | null }): ChatMessage | null
  /** 업무(하위 포함)를 지운다 — 그 업무의 숨긴 글은 단체방에 보이게 된다 */
  removeTask(id: string): void
}
declare global {
  interface Window {
    __calls?: { name: string; args: unknown[] }[]
    __fake?: ThreadFakeHandles
  }
}

interface Deps {
  snapshot: OfficeSnapshot
  staff: Staff[]
  chat: ChatMessage[]
  pushSnapshot(): void
  emitChat(m: ChatMessage): void
  settleApproval(approvalId: string): boolean
}

const ROOM = 'lab:lab1'
const LEAD = 's1'
const HISTORY = 300
// 화면이 읽은 자리를 두는 곳 (renderer/store.ts · features/roomWork/thread.ts)
const SEEN_KEY = 'aiOffice.chatSeen'
const THREAD_SEEN_KEY = 'aiOffice.threadSeen'
const SLOW_WORD = '느리게'
const SLOW_MS = 1500
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const RECORDED = new Set(['sendChat', 'previewChatTarget', 'taskThread', 'taskThreadUnread', 'saveChatReservation'])

/** 불린 통로를 window.__calls에 남긴다 (어댑터가 끝의 undefined는 빼고 중간은 null로 바꾼 뒤의 값) */
export function recordCall(name: string, args: unknown[]) {
  if (RECORDED.has(name)) (window.__calls ??= []).push({ name, args: structuredClone(args) })
}

export function installThreadFake({ snapshot, staff, chat, pushSnapshot, emitChat, settleApproval }: Deps): Record<string, (...args: never[]) => unknown> {
  const params = new URLSearchParams(location.search)
  const raw = params.get('thread')
  const mode: Mode | null = raw === 'one' || raw === 'many' || raw === 'hidden' ? raw : null
  window.__calls ??= []

  // ── 저장소 흉내 ──
  const getTask = (id: string) => snapshot.tasks.find((x) => x.id === id)
  const topOf = (id: string) => topTaskId(id, getTask)
  const labRoom = (labId: string) => findRoom(labRoomId(labId), snapshot.teams, snapshot.labs)?.room
  const roomOfTask = (id: string) => cardRoom(id, getTask, labRoom)
  const getChat = (id: number | null | undefined) => (id ? chat.find((m) => m.id === id) : undefined)
  const nextId = () => chat.reduce((max, m) => Math.max(max, m.id), 0) + 1
  const post = (m: Omit<ChatMessage, 'id' | 'ts'> & Partial<Pick<ChatMessage, 'id' | 'ts'>>): ChatMessage => {
    const made = { ...m, id: m.id ?? nextId(), ts: m.ts ?? Date.now() } as ChatMessage
    if (!made.room) delete made.room
    chat.push(made)
    emitChat(made)
    return made
  }
  const update = (id: number, patch: { [K in keyof ChatMessage]?: ChatMessage[K] | null }): ChatMessage | null => {
    const i = chat.findIndex((m) => m.id === id)
    if (i < 0) return null
    const next = Object.fromEntries(Object.entries({ ...chat[i], ...patch, id }).filter(([, v]) => v !== undefined && v !== null)) as unknown as ChatMessage
    chat[i] = next
    emitChat(next)
    return next
  }
  const editTask = (id: string, edit: (x: Task) => Task) => {
    snapshot.tasks = snapshot.tasks.map((x) => (x.id === id ? normalizeRequests({ ...edit(x), updatedAt: Date.now() }) : x))
    pushSnapshot()
  }
  const removeTask = (id: string) => {
    const gone = new Set(snapshot.tasks.filter((x) => x.id === id || x.parentId === id).map((x) => x.id))
    if (!gone.size) return
    for (const m of [...chat]) {
      const on = m.threadOnly ? threadTaskIdOf(m, (x) => x) : undefined
      if (on && gone.has(on)) update(m.id, { threadOnly: null })
    }
    snapshot.tasks = snapshot.tasks.filter((x) => !gone.has(x.id))
    pushSnapshot()
  }

  // ── 받을 직원·업무 고르기 (office.ts routeChat·requestTargetOf·resolveTaskPick) ──
  const leadOf = (staffId: string): string | null => {
    if (snapshot.labs.some((l) => l.leadId === staffId)) return null
    const lab = snapshot.labs.find((l) => l.leadId && l.leadId !== staffId && l.memberIds.includes(staffId))
    if (lab?.leadId) return lab.leadId
    const lead = snapshot.teams.find((x) => x.id === staff.find((s) => s.id === staffId)?.teamId)?.leadId
    return lead && lead !== staffId ? lead : null
  }
  const route = (text: string, roomIn: string | null | undefined, replyTo?: number | null, threadLead?: string | null) => {
    const info = findRoom(roomIn, snapshot.teams, snapshot.labs, snapshot.chatGroups ?? [])
    const all = snapshot.staff.filter((s) => s.kind === 'hired' && !s.isQuick)
    const hired = info ? chatRoomMembers(info, all) : all
    const parsed = parseMentions(text, info ? chatRoomMentionTargets(info, hired) : mentionTargets(hired, snapshot.teams, snapshot.labs))
    const quoted = getChat(replyTo)
    const replyStaff = quoted && !parsed.matched.length ? hired.find((s) => s.id === quoted.from) : undefined
    const recipientIds = replyStaff ? [replyStaff.id] : parsed.recipientIds
    const isCalled = Boolean(replyStaff) || parsed.matched.length > 0
    const leads = new Set([...snapshot.teams, ...snapshot.labs].map((g) => g.leadId))
    const responder = isCalled
      ? undefined
      : threadLead && hired.some((s) => s.id === threadLead)
        ? threadLead
        : (chatResponder(parsed.body, info, hired.map((s) => ({ id: s.id, role: s.role, status: s.status, isOverBudget: false, isLead: leads.has(s.id) }))) ?? undefined)
    return { room: info?.room ?? GLOBAL_ROOM, quoted, body: parsed.body, recipientIds: recipientIds.length ? recipientIds : responder ? [responder] : [], isAuto: Boolean(responder) }
  }
  const quotedTaskOf = (q: ChatMessage | undefined) => q?.linkedTask?.taskId ?? q?.taskId ?? q?.plan?.taskId
  /** 답장한 말의 업무 → 이 방에서 진행 중인 그 직원(또는 리더)의 가장 최근 기획. 일하는 중 카드로 고르는 갈래('working')는 흉내 내지 않는다 */
  const autoTarget = (staffId: string, room: string, quotedId?: string): Task | undefined => {
    const owners = new Set([staffId, leadOf(staffId)])
    const isOpen = (x: Task | undefined): x is Task => Boolean(x && x.status !== 'done' && x.assigneeId && owners.has(x.assigneeId))
    const quoted = quotedId ? getTask(topOf(quotedId)) : undefined
    if (isOpen(quoted)) return quoted
    return snapshot.tasks.filter((x) => !x.parentId && x.plan && x.status === 'doing' && isOpen(x) && roomOfTask(x.id) === room).sort((a, b) => b.updatedAt - a.updatedAt)[0]
  }
  const resolvePick = (target: ChatTaskTarget | null | undefined): { kind: ChatTaskTarget['kind']; task?: Task; inThread?: true } | undefined => {
    if (!target || !['task', 'new', 'none'].includes(target.kind)) return undefined
    if (target.kind !== 'task') return { kind: target.kind }
    const task = target.taskId ? getTask(topOf(target.taskId)) : undefined
    if (!task || (task.status === 'done' && !canReopen(task, Date.now()))) return { kind: 'new' }
    return { kind: 'task', task, ...(target.inThread ? { inThread: true as const } : {}) }
  }

  const previewChatTarget = (text: string, room: string | null, opts?: { replyTo?: number } | null): ChatTargetPreview => {
    const r = route(text ?? '', room, opts?.replyTo)
    const now = Date.now()
    const list = roomWorkList(r.room, snapshot.tasks, labRoom, now)
    const recipientId = r.recipientIds[0]
    const quotedId = quotedTaskOf(r.quoted)
    const auto = recipientId ? autoTarget(recipientId, r.room, quotedId) : undefined
    const candidates: ChatTargetCandidate[] = []
    const add = (taskId: string, group: ChatTargetCandidate['group']) => {
      const task = getTask(taskId)
      if (!task || candidates.some((c) => c.taskId === taskId)) return
      candidates.push({ taskId, title: task.title, group, status: task.status, ...(auto?.id === taskId ? { isPicked: true } : {}) })
    }
    for (const it of list.current) add(it.taskId, 'active')
    if (auto) add(auto.id, 'active')
    for (const g of list.past) for (const it of g.items) if (now - (it.endedAt ?? 0) < REOPEN_MS) add(it.taskId, 'recent')
    return {
      show: list.current.length > 0,
      ...(recipientId ? { recipientId, recipientName: staff.find((s) => s.id === recipientId)?.name ?? '' } : {}),
      target: auto ? { kind: 'task', taskId: auto.id } : { kind: 'new' },
      ...(auto ? { title: auto.title } : {}),
      source: !auto ? 'none' : quotedId && topOf(quotedId) === auto.id ? 'reply' : 'recent',
      candidates,
    }
  }

  const sendChat = (text: string, attachments?: Attachment[] | null, roomIn?: string | null, sendMode?: ChatSendMode | null, replyToId?: number | null, taskTarget?: ChatTaskTarget | null, scheduled?: ChatMessage['scheduled']) => {
    // 빠른 대화 방은 이 흉내의 대상이 아니다 (예전처럼 아무 일도 없음)
    if (roomIn?.startsWith(QUICK_ROOM_PREFIX)) return
    const pick = resolvePick(taskTarget)
    const r = route(text, pick?.inThread && pick.task ? (roomOfTask(pick.task.id) ?? roomIn) : roomIn, replyToId, pick?.inThread ? pick.task?.assigneeId : undefined)
    const q = r.quoted
    const mine = post({
      from: 'me',
      text,
      room: r.room,
      ...(attachments?.length ? { attachments } : {}),
      ...(q ? { replyTo: { id: q.id, from: q.from, text: q.text.replace(/\s+/g, ' ').trim().slice(0, 120) } } : {}),
      ...(scheduled ? { scheduled } : {}),
      ...(pick ? { taskRoute: { kind: pick.kind, ...(pick.task ? { taskId: pick.task.id } : {}), ...(pick.inThread ? { inThread: true } : {}) } } : {}),
      ...(pick?.inThread ? { threadOnly: true } : {}),
    })
    const first = r.recipientIds[0]
    if (!first) return
    // 실제 앱도 부른 사람이 없으면 '받았어요' 안내 줄을 올린다 (업무 대화방에서 한 말이면 그 업무 대화방에만)
    if (r.isAuto) post({ from: OFFICE_SENDER, text: t('officeMsg.sendReceived', { name: staff.find((s) => s.id === first)?.name ?? '' }), room: r.room, ...(pick?.inThread && pick.task ? { taskId: pick.task.id, threadOnly: true } : {}) })
    const top = pick ? pick.task : autoTarget(first, r.room, quotedTaskOf(q))
    if (top && !r.body.startsWith('/')) {
      const reopenedFrom = pick && (top.status === 'done' || top.status === 'review') ? top.status : undefined
      const req = makeRequest({ kind: 'add', text: r.body || text, at: Date.now(), chatId: mine.id, room: r.room, toStaffId: first, isUnsorted: true })
      editTask(top.id, (x) => ({
        ...x,
        requests: [...(x.requests ?? []), reopenedFrom ? { ...req, reopenedFrom } : req],
        ...(reopenedFrom ? { status: 'doing' as const, ...(x.plan ? { plan: { ...x.plan, isAggregating: true, isPaused: false } } : {}) } : {}),
      }))
      update(mine.id, { linkedTask: { taskId: top.id, requestId: req.id, kind: 'add', isUnsorted: true } })
    }
    const isHeld = sendMode === 'wait' && staff.find((s) => s.id === first)?.status === 'working'
    update(mine.id, { deliveries: r.recipientIds.map((staffId) => ({ staffId, state: isHeld ? ('waiting' as const) : ('received' as const) })) })
  }

  const taskThread = (taskId: string, opts?: { beforeId?: number; limit?: number } | null): TaskThreadPage => {
    const id = topOf(String(taskId ?? ''))
    const task = getTask(id)
    if (!task) return { messages: [], hasMore: false, task: null }
    const all = chat.filter((m) => isShownInThread(m, id, topOf)).sort((a, b) => a.id - b.id)
    const isOld = task.status === 'done' && !canReopen(task, Date.now())
    const { messages, hasMore } = pageOf(all, opts)
    return {
      messages,
      hasMore,
      task: { id, title: task.title, status: task.status, room: roomOfTask(id) ?? GLOBAL_ROOM, assigneeId: task.assigneeId, isReadOnly: isOld, reopensOnSend: task.status === 'done' && !isOld },
    }
  }
  const taskThreadUnread = (seen: Record<string, number> | null, baseline: number) => {
    const counts = unreadByTask(chat, seen ?? {}, Number(baseline) || 0, topOf)
    return Object.fromEntries(Object.entries(counts).filter(([id]) => getTask(id)))
  }
  const setReservations = (edit: (list: ChatReservation[]) => ChatReservation[]) => {
    snapshot.chatReservations = edit(snapshot.chatReservations ?? [])
    pushSnapshot()
  }

  window.__fake = {
    pushMessage: (msg) => {
      const isHidden = msg.threadOnly === undefined && msg.isReport && isThreadOnlyReport(msg.reportKind, msg.taskId)
      return post({ from: LEAD, text: '새 글이에요.', room: ROOM, ...msg, ...(isHidden ? { threadOnly: true } : {}) })
    },
    updateMessage: update,
    removeTask,
  }

  const always: Record<string, (...args: never[]) => unknown> = {
    sendChat,
    // 글에 '느리게'가 있으면 늦게 답한다 — 물었을 때의 값이라, 늦게 온 옛 답이 새 답을 덮는지 볼 수 있다
    previewChatTarget: (text: string, room: string | null, opts?: { replyTo?: number } | null) => {
      const answer = previewChatTarget(text, room, opts)
      return text?.includes(SLOW_WORD) ? new Promise((done) => setTimeout(() => done(answer), SLOW_MS)) : answer
    },
    taskThread,
    taskThreadUnread,
    saveChatReservation: (input: ChatReservationInput) =>
      setReservations((list) => {
        const prev = list.find((x) => x.id === input.id)
        const { taskTarget, ...rest } = input
        const next: ChatReservation = {
          ...rest,
          room: input.room || null,
          lastRunDate: prev?.lastRunDate ?? null,
          sentCount: prev?.sentCount ?? 0,
          createdAt: prev?.createdAt ?? Date.now(),
          ...(taskTarget ? { taskTarget: { kind: taskTarget.kind, ...(taskTarget.taskId ? { taskId: taskTarget.taskId } : {}) } } : {}),
        }
        return [...list.filter((x) => x.id !== input.id), next]
      }),
  }
  if (!mode) return always

  seed(mode, { snapshot, staff, chat, isHiddenAll: params.get('hiddenAll') === '1', isSeenKept: params.get('seen') === 'keep' })

  /** 결재·질문을 처리하면 그 말풍선에도 결과를 남긴다 (PC settleChatApproval) */
  const settle = (id: string, result: 'approved' | 'rejected' | 'answered', answer?: string) => {
    const m = chat.find((x) => x.approval?.id === id && !x.approval.result)
    if (m) update(m.id, { approval: { id, result, ...(answer ? { answer } : {}) } })
    return settleApproval(id)
  }
  return {
    ...always,
    // 방마다 최근 300개 (숨긴 글 포함 — 실제 recentChat과 같다)
    chatHistory: () => {
      const rooms = new Map<string, ChatMessage[]>()
      for (const m of chat) rooms.set(m.room ?? '', [...(rooms.get(m.room ?? '') ?? []), m])
      return [...rooms.values()].flatMap((list) => list.slice(-HISTORY)).sort((a, b) => a.id - b.id)
    },
    chatPage: (room: string | null, opts?: { beforeId?: number; limit?: number } | null): ChatPage => pageOf(chat.filter((m) => (m.room ?? '') === (room ?? '')), opts),
    searchChat: (query: string, room?: string | null) =>
      [...chat]
        .reverse()
        .filter((m) => m.from !== OFFICE_SENDER && m.text.includes(query) && (room === undefined || (m.room ?? null) === (room || null)))
        .slice(0, 100)
        .map((message) => ({ message, isOld: false })),
    chatAround: (id: number) => {
      const m = getChat(id)
      if (!m) return []
      const list = chat.filter((x) => (x.room ?? '') === (m.room ?? ''))
      const i = list.indexOf(m)
      return list.slice(Math.max(0, i - 30), i + 31)
    },
    decide: (id: string, isAllowed: boolean) => settle(id, isAllowed ? 'approved' : 'rejected'),
    answerQuestion: (id: string, answers: Record<string, string>) => settle(id, 'answered', Object.values(answers ?? {}).join(', ')),
    deleteTask: removeTask,
    chatReservationAction: (id: string, action: ChatReservationAction) => {
      const r = snapshot.chatReservations?.find((x) => x.id === id)
      if (!r) return
      const isGone = action === 'cancel' || (r.kind === 'once' && (action === 'send' || action === 'skip'))
      setReservations((list) => (isGone ? list.filter((x) => x.id !== id) : list.map((x) => (x.id === id ? { ...x, isMissed: false, enabled: action === 'pause' ? false : action === 'resume' ? true : x.enabled } : x))))
      if (action === 'send') sendChat(r.text, r.attachments, r.room, 'wait', null, r.taskTarget, { kind: r.kind, reservationId: r.id })
    },
    // [바꾸기]: 기록 안 함이면 숨김을 풀고, 다시 업무로 옮기면 업무 대화방에서 한 말은 다시 숨긴다 (11-1절)
    moveTaskRequest: (chatId: number, target: string, kind?: 'add' | 'change' | null) => {
      const msg = getChat(chatId)
      if (!msg || msg.from !== 'me') return null
      const from = msg.linkedTask ? getTask(msg.linkedTask.taskId) : undefined
      const old = from?.requests?.find((x) => x.id === msg.linkedTask?.requestId)
      if (old?.kind === 'initial') return null
      const dest = target === 'new' || target === 'none' ? undefined : getTask(topOf(target))
      if (target !== 'new' && target !== 'none' && !dest) throw new Error(t('officeMsg.errRequestNoTask'))
      if (from && old) editTask(from.id, (x) => ({ ...x, requests: x.requests?.filter((y) => y.id !== old.id) }))
      if (target === 'none') return update(chatId, { linkedTask: null, threadOnly: null, taskRoute: { kind: 'none', ...(msg.taskRoute?.inThread ? { inThread: true } : {}) } })
      const hide = msg.taskRoute?.inThread ? { threadOnly: true as const } : {}
      if (!dest) {
        const id = `tknew${chatId}`
        const at = Date.now()
        snapshot.tasks = [normalizeRequests({ ...card(id, msg.text.slice(0, 40), 'doing', at, at), fromChat: { room: msg.room ?? null, chatId } }), ...snapshot.tasks]
        pushSnapshot()
        return update(chatId, { linkedTask: { taskId: id, requestId: `${id}:initial`, kind: 'initial' }, ...hide })
      }
      const { isUnsorted: _, reopenedFrom: __, ...base } = old ?? makeRequest({ kind: 'add', text: msg.text, at: msg.ts, chatId, room: msg.room ?? '', toStaffId: dest.assigneeId })
      const req = { ...base, kind: kind ?? base.kind, ...(dest.id === from?.id ? {} : { id: crypto.randomUUID(), state: 'todo' as const }) }
      editTask(dest.id, (x) => ({ ...x, requests: [...(x.requests ?? []), req].sort((a, b) => a.at - b.at) }))
      return update(chatId, { linkedTask: { taskId: dest.id, requestId: req.id, kind: req.kind }, ...hide })
    },
  }
}

/** db.chatPage·threadChats와 같은 쪽 나누기: 최근부터 limit개(기본 100). total은 전체 수 (chatPage만 쓴다) */
function pageOf(all: ChatMessage[], opts?: { beforeId?: number; limit?: number } | null): ChatPage {
  const limit = Math.min(Math.max(Math.floor(Number(opts?.limit) || 100), 1), 500)
  const older = typeof opts?.beforeId === 'number' ? all.filter((m) => m.id < opts.beforeId!) : all
  return { messages: older.slice(-limit), hasMore: older.length > limit, total: all.length }
}

const card = (id: string, title: string, status: Task['status'], createdAt: number, updatedAt: number, extra: Partial<Task> = {}): Task => ({
  id,
  title,
  detail: '',
  status,
  assigneeId: LEAD,
  teamId: 't1',
  labId: 'lab1',
  result: status === 'done' ? '마쳤어요.' : '',
  createdAt,
  updatedAt,
  room: ROOM,
  ...extra,
})

// ── 예시 자료 ──
function seed(mode: Mode, { snapshot, staff, chat, isHiddenAll, isSeenKept }: Pick<Deps, 'snapshot' | 'staff' | 'chat'> & { isHiddenAll: boolean; isSeenKept: boolean }) {
  const now = Date.now()
  const tasks = new Map<string, Task>()
  const addTask = (x: Task) => void tasks.set(x.id, normalizeRequests(x))
  let id = 2000
  /** 오래된 것부터 부른다 (id가 곧 순서). agoMs 전의 글 */
  const say = (agoMs: number, from: string, text: string, extra: Partial<ChatMessage> = {}) => {
    chat.push({ id: ++id, ts: now - agoMs, from, text, room: ROOM, ...extra })
    return id
  }
  const report = (agoMs: number, from: string, taskId: string, kind: 'start' | 'step' | 'final', text: string, extra: Partial<ChatMessage> = {}) =>
    say(agoMs, from, text, { isReport: true, reportKind: kind, taskId, ...(kind === 'final' ? {} : { threadOnly: true }), ...extra })
  /** 대표 말 + 그 업무의 요청 한 줄 */
  const ask = (agoMs: number, taskId: string, text: string, place: 'room' | 'thread', kind: 'add' | 'change' = 'add') => {
    const inThread = place === 'thread' ? { inThread: true } : {}
    const chatId = say(agoMs, 'me', text, { taskRoute: { kind: 'task', taskId, ...inThread }, ...(inThread.inThread ? { threadOnly: true } : {}) })
    const req = { ...makeRequest({ kind, text, at: now - agoMs, chatId, room: ROOM, toStaffId: LEAD }, `${taskId}:r${chatId}`), state: 'done' as const }
    chat.at(-1)!.linkedTask = { taskId, requestId: req.id, kind }
    const x = tasks.get(taskId)!
    tasks.set(taskId, { ...x, requests: [...(x.requests ?? []), req] })
    return chatId
  }
  /** 그 말로 시작된 업무 */
  const begin = (agoMs: number, text: string, make: (fromChat: NonNullable<Task['fromChat']>) => Task) => {
    const chatId = say(agoMs, 'me', text)
    addTask(make({ room: ROOM, chatId }))
  }
  const plan = (childIds: string[], summary: string, proposedAt: number): NonNullable<Task['plan']> => ({ spec: `## 목표\n${summary}`, subtasks: [], status: 'approved', feedback: '', isAggregating: false, proposedAt, childIds, overview: { summary, why: '대표가 한눈에 보고 고르기 쉽게' } })
  const kid = (kidId: string, parentId: string, title: string, assigneeId: string, status: Task['status'], createdAt: number, updatedAt: number) => addTask(card(kidId, title, status, createdAt, updatedAt, { parentId, assigneeId }))

  let baseline = 0
  if (mode === 'hidden') {
    addTask(card('tk1', '보고·결과물 시안', 'doing', now - 5 * DAY, now - 5 * MIN, { plan: plan([], '보고와 결과물을 한 화면에서', now - 5 * DAY) }))
    addTask(card('tk2', '설정 화면 정리', 'doing', now - 5 * DAY, now - 20 * MIN, { assigneeId: LEAD }))
    const total = 800
    const firstHidden = 401
    const shownLate = isHiddenAll ? [] : [560, 720]
    for (let n = 1; n <= total; n++) {
      const ago = (total - n + 1) * 8 * MIN
      const taskId = n % 3 ? 'tk1' : 'tk2'
      if (shownLate.includes(n)) say(ago, 's3', `단체방에 보이는 최근 글 (${n}번째)`)
      else if (n >= firstHidden) {
        if (n % 10 === 0) ask(ago, taskId, `업무 대화방에서 한 말 (${n}번째)`, 'thread')
        else report(ago, n % 2 ? 's3' : LEAD, taskId, 'step', `중간 보고예요. 화면을 하나씩 맞추고 있어요. (${n}번째)`)
      } else if (n % 4 === 0) report(ago, 's3', taskId, 'step', `중간 보고예요. (${n}번째)`)
      else say(ago, n % 2 ? 'me' : LEAD, n % 2 ? `예전에 단체방에서 한 말 (${n}번째)` : `네, 확인했어요. (${n}번째)`)
    }
    baseline = id - 6
  } else {
    const isMany = mode === 'many'
    if (isMany) {
      // 끝난 지 5일: 기능이 생기기 전 글 — 업무는 적혀 있지만 숨김 표시가 없어 단체방에도 보인다
      const t4 = now - 6 * DAY
      begin(6 * DAY, '로그인 안내 글을 쉬운 말로 바꿔 주세요.', (fromChat) => card('tk4', '로그인 안내 글 바꾸기', 'done', t4, now - 5 * DAY, { fromChat, history: [{ state: 'working', at: t4 + MIN }, { state: 'done', at: now - 5 * DAY }] }))
      report(6 * DAY - 10 * MIN, LEAD, 'tk4', 'start', '로그인 안내 글을 살펴보고 바꿀게요.', { threadOnly: undefined })
      report(5 * DAY, LEAD, 'tk4', 'final', '로그인 안내 글 7곳을 쉬운 말로 바꿨어요.')
      const t3 = now - 2 * DAY
      begin(2 * DAY, '업무 보드 카드 글자를 조금 키워 주세요.', (fromChat) => card('tk3', '업무 보드 글자 키우기', 'done', t3, now - DAY, { fromChat, history: [{ state: 'working', at: t3 + MIN }, { state: 'done', at: now - DAY }] }))
      report(2 * DAY - 5 * MIN, LEAD, 'tk3', 'start', '카드 제목과 설명 글자를 키울게요.')
      ask(2 * DAY - HOUR, 'tk3', '휴대폰에서도 같이 키워 주세요.', 'thread')
      report(DAY, LEAD, 'tk3', 'final', '카드 글자를 15로 키우고 휴대폰에도 맞췄어요.')
      // 대화가 하나도 없는 진행 업무
      addTask(card('tk5', '출근 브리핑 글 다듬기', 'doing', now - 8 * HOUR, now - 7 * HOUR))
    }
    begin(6 * HOUR, '보고와 결과물을 모아 보는 화면 시안을 만들어 주세요.', (fromChat) => card('tk1', '보고·결과물 시안', 'doing', now - 6 * HOUR, now - 5 * MIN, { fromChat, plan: plan(isMany ? ['tk1a', 'tk1b', 'tk1c'] : [], '보고와 결과물을 한 화면에서 보는 시안', now - 5.5 * HOUR) }))
    if (isMany) {
      kid('tk1a', 'tk1', '화면 흐름 정리', 's5', 'done', now - 5.5 * HOUR, now - 4 * HOUR)
      kid('tk1b', 'tk1', 'PC·휴대폰 시안 그리기', 's6', 'doing', now - 5.5 * HOUR, now - 20 * MIN)
      kid('tk1c', 'tk1', '화면 만들 수 있는지 점검', 's3', 'todo', now - 5.5 * HOUR, now - 5.5 * HOUR)
    }
    report(5.9 * HOUR, LEAD, 'tk1', 'start', '보고·결과물 시안을 시작할게요. 흐름 정리 → 시안 → 점검 순서예요.')
    say(5.8 * HOUR, LEAD, '네, 오늘 안에 볼 수 있게 할게요.')
    if (isMany) {
      begin(5 * HOUR, '대화방 글자 크기랑 어두운 화면 색도 같이 봐 주세요.', (fromChat) =>
        card('tk2', '휴대폰과 PC 대화방에서 업무별로 나눠 보는 화면의 글자 크기·여백·버튼 자리를 맞추고 어두운 화면 색까지 점검하기', 'doing', now - 5 * HOUR, now - 30 * MIN, { fromChat }))
      report(4.9 * HOUR, LEAD, 'tk2', 'start', '글자 크기와 어두운 화면 색을 차례로 점검할게요.')
      report(4 * HOUR, 's5', 'tk1a', 'step', '화면 흐름을 세 가지로 정리했어요.\n\n- 방에서 업무를 눌러 들어가기\n- 보고에서 업무로 가기\n- 다시 방으로 돌아오기', { reportStep: { index: 1, total: 3 } })
    } else report(4 * HOUR, 's6', 'tk1', 'step', '첫 화면 시안을 그렸어요. 카드 모양을 다듬는 중이에요.')
    ask(3.5 * HOUR, 'tk1', '표지는 빼고 바로 목록부터 보여 주세요.', 'room', 'change')
    say(3.4 * HOUR, LEAD, '표지를 빼고 목록부터 보이게 할게요.', { isReport: true, reportKind: 'reply', taskId: 'tk1' })
    ask(3 * HOUR, 'tk1', '날짜별로 묶는 것도 보고 싶어요.', 'thread')
    say(2.9 * HOUR, LEAD, '날짜별 묶음도 시안에 넣을게요.', { isReport: true, reportKind: 'reply', taskId: 'tk1', threadOnly: true })
    if (isMany) {
      ask(2.5 * HOUR, 'tk2', '제일 작은 글자도 읽기 편하게 해 주세요.', 'thread')
      report(2.2 * HOUR, 's3', 'tk2', 'step', '글자 크기 12곳을 맞췄어요. 이제 색을 볼게요.')
      say(2 * HOUR, 'me', '다음 주 발표 자료도 하나 만들어 주세요.', { taskRoute: { kind: 'new' }, deliveries: [{ staffId: LEAD, state: 'done' }] })
      say(1.9 * HOUR, LEAD, '네, 어떤 자료인지 정리해서 다시 여쭐게요.')
      say(1.5 * HOUR, 'me', '다들 점심 맛있게 드세요!', { taskRoute: { kind: 'none' } })
      say(1.4 * HOUR, 's3', '감사합니다. 대표님도요!')
    }
    baseline = id
    // 여기부터 안 읽은 글
    report(50 * MIN, 's6', isMany ? 'tk1b' : 'tk1', 'step', '날짜별 묶음을 넣은 시안을 올렸어요.')
    report(30 * MIN, 's6', isMany ? 'tk1b' : 'tk1', 'step', '휴대폰 화면도 그렸어요. 버튼 자리를 맞추는 중이에요.')
    if (isMany) {
      report(28 * MIN, 's3', 'tk2', 'step', '어두운 화면 색 8곳을 점검했어요.')
      report(25 * MIN, 's5', 'tk1', 'final', '화면 흐름 정리를 마쳤어요. 세 가지 길 모두 두 번 안에 업무로 들어가요.')
      say(20 * MIN, 's6', '질문이 있어요: 목록을 어떤 순서로 보여 드릴까요?', { approval: { id: 'tq1' }, taskId: 'tk1' })
      say(10 * MIN, 's8', '네, 확인했어요.')
      const s6 = staff.find((s) => s.id === 's6')
      const question = '목록을 어떤 순서로 보여 드릴까요?'
      if (s6)
        Object.assign(s6, {
          status: 'waiting',
          activity: '질문: 목록 순서',
          statusSince: now - 20 * MIN,
          approvals: [{ id: 'tq1', staffId: 's6', toolName: 'AskUserQuestion', summary: question, createdAt: now - 20 * MIN, questions: [{ question, header: '순서', multiSelect: false, options: [{ label: '최근 것 먼저', description: '새 보고가 맨 위' }, { label: '업무별로', description: '같은 업무끼리 묶음' }] }] }],
        })
    }
  }
  // 리더는 쉬는 중 — '받는 업무'가 최근 업무로 골라지고, 보낸 말이 대기로 걸리지 않게
  Object.assign(staff.find((s) => s.id === LEAD) ?? {}, { status: 'idle', activity: '' })
  snapshot.tasks = [...tasks.values()]
  // 첫 사용 힌트와 '휴대폰 연결 방식이 바뀌었어요' 창이 화면을 가리지 않게 (힌트는 tips=1이면 보인다)
  snapshot.settings = { ...snapshot.settings, isFullAccessNoticeSeen: true, ...(new URLSearchParams(location.search).get('tips') === '1' ? {} : { isHintsOff: true }) }
  try {
    if (!isSeenKept) {
      localStorage.setItem(SEEN_KEY, JSON.stringify({ baseline, rooms: {} }))
      localStorage.setItem(THREAD_SEEN_KEY, JSON.stringify({ baseline, tasks: {} }))
    }
  } catch {}
}
