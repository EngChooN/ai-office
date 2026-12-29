// 오늘의 업무·결재함이 같이 쓰는 '처리 대기' 계산 (dev-plan §2 today·inbox) — 화면 글자 없이 스냅샷 조각만으로 계산한다(테스트 가능)
// 처리 대기 = 직원 결재(허락 요청·질문) + 기획 확인 + 매뉴얼 단계 확인 + 회의 결정 + 결과 검토 + 실패해 할 일로 돌아온 카드 (+ 앱 밖 직원 대기)
import { isShownWorking } from './delegation.ts'
import type { Approval, EffectVerb, Meeting, MeetingDecision, ProcessRun, Staff, Task, WorkState } from './types.ts'
import { hintVerbs } from './approvalGuess.ts'
import { pendingMeetingDecisions } from './meetingDecisions.ts'
import { countsAsStaff } from './quickChat.ts'
import { isQuitTask } from './taskQuit.ts'
import type { ScheduleResultItem } from './scheduleResultQueue.ts'
import { hasSendText } from './approvalEffectUi.ts'

export type PendingKind = 'failed' | 'approval' | 'question' | 'plan' | 'run' | 'decision' | 'review' | 'schedule-result' | 'external'

export type PendingItem =
  | { kind: 'failed'; key: string; since: number; staffId: string | null; task: Task }
  | { kind: 'approval' | 'question'; key: string; since: number; staffId: string; approval: Approval }
  | { kind: 'plan'; key: string; since: number; staffId: string | null; task: Task }
  | { kind: 'run'; key: string; since: number; staffId: string | null; run: ProcessRun }
  | { kind: 'decision'; key: string; since: number; staffId: string; meeting: Meeting; decision: MeetingDecision }
  | { kind: 'review'; key: string; since: number; staffId: string | null; task: Task }
  | { kind: 'schedule-result'; key: string; since: number; staffId: string | null; result: ScheduleResultItem }
  | { kind: 'external'; key: string; since: number; staffId: string; staff: Staff }

/** 오늘의 업무 목록 순서: 실패 → 허락·질문 → 기획 → 매뉴얼 단계 → 회의 결정 → 결과 검토 → 앱 밖 (같은 종류는 오래 기다린 것부터) */
export const PENDING_ORDER: readonly PendingKind[] = ['failed', 'approval', 'question', 'plan', 'run', 'decision', 'review', 'schedule-result', 'external']

/** 결재함 묶음 (시안 inbox.js): 허락 요청 · 기획 확인 · 매뉴얼 단계 확인 · 질문·결정 · 결과 검토 · 앱 밖에서 일하는 직원. 실패는 결재함에 없다 */
export type InboxGroup = 'approval' | 'plan' | 'run' | 'ask' | 'review' | 'schedule' | 'external'
export const INBOX_GROUPS: readonly InboxGroup[] = ['approval', 'plan', 'run', 'ask', 'review', 'schedule', 'external']

export function inboxGroupOf(kind: PendingKind): InboxGroup | null {
  if (kind === 'failed') return null
  if (kind === 'question' || kind === 'decision') return 'ask'
  if (kind === 'schedule-result') return 'schedule'
  return kind
}

export interface QueueInput {
  staff: readonly Staff[]
  tasks: readonly Task[]
  runs: readonly ProcessRun[]
  meetings: readonly Meeting[]
  /** 아직 확인하지 않은 예약 결과 (스냅샷 scheduleResults) — 없으면 예전과 똑같이 계산한다 */
  scheduleResults?: readonly ScheduleResultItem[]
  /**
   * 연습 중이면 연습 항목만 (대표 결정 12-05) — 배지·오늘의 업무·결재함이 같이 걸러 '숫자 = 목록'을 지킨다.
   * 연습 밖이면 진짜 항목만 — '끝내기'만 하고 정리 전인 연습 카드·회의가 진짜 일처럼 보이지 않게 한다
   */
  isPractice?: boolean
}

/** 처리 대기 전체 (오늘의 업무 순서). 결재함은 failed를 빼고 inboxGroupOf로 묶는다 */
export function pendingQueue({ staff, tasks, runs, meetings, scheduleResults, isPractice }: QueueInput): PendingItem[] {
  const items: PendingItem[] = []
  for (const s of staff) {
    for (const a of s.approvals) items.push({ kind: a.questions ? 'question' : 'approval', key: `ap:${a.id}`, since: a.createdAt, staffId: s.id, approval: a })
    // 질문을 사무실로 받은 외부 직원 (결재가 따로 없을 때만 — 결재가 있으면 위 줄로 보인다)
    if (s.kind === 'external' && s.status === 'waiting' && s.approvals.length === 0) items.push({ kind: 'external', key: `ext:${s.id}`, since: s.statusSince || 0, staffId: s.id, staff: s })
  }
  for (const tk of tasks) {
    // 그만둔(완료로 닫힌) 기획안은 확인할 것이 아니다 (51절 quitTask)
    if (tk.plan?.status === 'waiting' && tk.status !== 'done') items.push({ kind: 'plan', key: `plan:${tk.id}`, since: tk.plan.proposedAt || tk.updatedAt, staffId: tk.assigneeId, task: tk })
    if (tk.status === 'review') items.push({ kind: 'review', key: `review:${tk.id}`, since: tk.work?.waitingSince || tk.history?.findLast((h) => h.state === 'review')?.at || tk.updatedAt, staffId: tk.assigneeId, task: tk })
    // 보드 '실패' 칩과 같은 조건 (WorkStatusChips FailedChip)
    if (tk.failure && tk.status === 'todo') items.push({ kind: 'failed', key: `failed:${tk.id}`, since: tk.failure.at || tk.updatedAt, staffId: tk.assigneeId, task: tk })
  }
  for (const r of runs) if (r.status === 'checking') items.push({ kind: 'run', key: `run:${r.id}`, since: r.updatedAt, staffId: r.currentStaffId, run: r })
  for (const { meeting, decision } of pendingMeetingDecisions(meetings as Meeting[])) items.push({ kind: 'decision', key: `dec:${decision.id}`, since: decision.ts, staffId: decision.askedBy, meeting, decision })
  for (const r of scheduleResults ?? []) items.push({ kind: 'schedule-result', key: `sr:${r.runId}`, since: r.at, staffId: r.staffId, result: r })
  const rank = (k: PendingKind) => PENDING_ORDER.indexOf(k)
  const staffById = new Map(staff.map((s) => [s.id, s]))
  const shown = items.filter((it) => isPracticeItem(it, staffById) === Boolean(isPractice))
  return shown.sort((a, b) => rank(a.kind) - rank(b.kind) || a.since - b.since)
}

/** 연습이 만든 처리 대기인지 — 연습 업무·회의·직원에는 모두 isPractice 표시가 붙는다 */
function isPracticeItem(it: PendingItem, staffById: ReadonlyMap<string, Staff>): boolean {
  if ('task' in it && it.task.isPractice) return true
  if (it.kind === 'decision' && it.meeting.isPractice) return true
  return Boolean(it.staffId && staffById.get(it.staffId)?.isPractice)
}

/** 결재함에 보이는 것 (실패 카드는 오늘의 업무에만) */
export const inboxItems = (items: readonly PendingItem[]) => items.filter((x) => x.kind !== 'failed')

/** 처리 대기 숫자 — 메뉴 배지·폰 아래 탭이 화면 목록과 같은 기준으로 센다 (today: 오늘의 업무, inbox: 결재함) */
export function pendingCounts(input: QueueInput): { today: number; inbox: number } {
  const all = pendingQueue(input)
  return { today: all.length, inbox: inboxItems(all).length }
}

/** 결재함 묶음별로 나눈다 — 빈 묶음은 뺀다 */
export function groupInbox(items: readonly PendingItem[]): { group: InboxGroup; items: PendingItem[] }[] {
  const by = new Map<InboxGroup, PendingItem[]>()
  for (const it of items) {
    const g = inboxGroupOf(it.kind)
    if (!g) continue
    by.set(g, [...(by.get(g) ?? []), it])
  }
  return INBOX_GROUPS.filter((g) => by.has(g)).map((g) => ({ group: g, items: by.get(g)! }))
}

/** 진행 중(AI가 하는 일): 일하는(맡긴 일을 기다리는 포함) 진짜 직원 — 빠른 대화·연습 직원은 뺀다. 오래 일한 순 */
export function runningStaff(staff: readonly Staff[]): Staff[] {
  return staff.filter((s) => isShownWorking(s) && s.kind === 'hired' && countsAsStaff(s)).sort((a, b) => (a.statusSince || 0) - (b.statusSince || 0))
}

/**
 * 직원이 지금 하는 카드: 진행 중 카드 중 차례를 기다리는 것(staff.queuedTaskIds)을 뺀 것, 그중 가장 최근에 바뀐 것.
 * 대기 카드도 진행 중 칸에 있고 맡긴 순간 updatedAt이 더 크므로, 빼지 않으면 '멈추기'가 실행 중인 일 대신 대기 카드를 멈춘다
 */
export function currentTaskOf(staff: Pick<Staff, 'id' | 'queuedTaskIds'>, tasks: readonly Task[]): Task | null {
  const queued = new Set(staff.queuedTaskIds ?? [])
  let best: Task | null = null
  for (const tk of tasks) if (tk.assigneeId === staff.id && tk.status === 'doing' && !queued.has(tk.id) && (!best || tk.updatedAt > best.updatedAt)) best = tk
  return best
}

/** 직원들의 대기열에 줄 선 카드 id 전부 (staff.queuedTaskIds 모음) — 화면이 '순서 기다림'을 가릴 때 쓴다 */
export function queuedIdSet(staff: readonly Pick<Staff, 'queuedTaskIds'>[]): Set<string> {
  const out = new Set<string>()
  for (const s of staff) for (const id of s.queuedTaskIds ?? []) out.add(id)
  return out
}

/** 진행 중 칸이지만 담당의 대기열에서 차례를 기다리는 카드 (데이터는 doing·working이라 그대로 두면 '진행 중'으로 보인다) */
export const isWaitingTurn = (tk: Pick<Task, 'id' | 'status'>, queued: ReadonlySet<string> | undefined) => tk.status === 'doing' && Boolean(queued?.has(tk.id))

/** 기획 카드의 단계 진행 (하위 카드 중 끝난 수 / 전체 · 그만둔 수 — 그만둔 하위는 끝난 수에 넣지 않는다). 기획이 없거나 하위 카드가 없으면 null */
export function planProgress(task: Pick<Task, 'plan'>, tasks: readonly Pick<Task, 'id' | 'status' | 'result'>[]): { done: number; total: number; quit: number } | null {
  const ids = task.plan?.childIds
  if (!ids?.length) return null
  const kids = ids.flatMap((id) => tasks.find((x) => x.id === id) ?? [])
  const quit = kids.filter(isQuitTask).length
  return { done: kids.filter((x) => x.status === 'done').length - quit, total: ids.length, quit }
}

/** 완료·보관: 끝난 카드 최근 순 (그만둔 카드도 들어 있다 — 수는 isDoneNotQuit으로 센다) */
export const doneTasks = (tasks: readonly Task[]) => tasks.filter((tk) => tk.status === 'done' && !tk.isPractice).sort((a, b) => b.updatedAt - a.updatedAt)

/** 종류별 수 (많음 칩 줄: 전체·실패·승인·질문·검토) */
export function countKinds(items: readonly PendingItem[]): Record<PendingKind, number> {
  const out = Object.fromEntries(PENDING_ORDER.map((k) => [k, 0])) as Record<PendingKind, number>
  for (const it of items) out[it.kind]++
  return out
}

/** 사무실 숫자 줄: 일하는 중 · 확인 필요(결재·질문을 기다림) · 쉬는 중 — 진짜 직원만 */
export function officeCounts(staff: readonly Staff[]): { working: number; waiting: number; idle: number } {
  const real = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
  // 맡긴 팀원 일·백그라운드 작업을 기다리는 직원도 일하는 중으로 센다
  const working = real.filter(isShownWorking).length
  const waiting = real.filter((s) => !isShownWorking(s) && (s.status === 'waiting' || s.approvals.length > 0)).length
  return { working, waiting, idle: real.length - working - waiting }
}

// ── 화면이 같이 쓰는 작은 계산 (글자 없이) ──

/** 기다린·일한 시간 나누기: 일·시간·분 (1분 미만은 0분) */
export function durationParts(ms: number): { d: number; h: number; m: number } {
  const min = Math.max(0, Math.floor(ms / 60_000))
  return { d: Math.floor(min / 1440), h: Math.floor((min % 1440) / 60), m: min % 60 }
}

export type DayBucket = 'today' | 'yesterday' | 'earlier'

/** 완료·보관 날짜 묶음: 오늘 / 어제 / 그 전 (PC 시간 자정 기준) */
export function dayBucket(ts: number, now: number): DayBucket {
  const midnight = new Date(now)
  midnight.setHours(0, 0, 0, 0)
  const start = midnight.getTime()
  if (ts >= start) return 'today'
  const y = new Date(start)
  y.setDate(y.getDate() - 1)
  return ts >= y.getTime() ? 'yesterday' : 'earlier'
}

/** 찾기: 낱말이 비었으면 모두, 아니면 칸 중 하나라도 들어 있으면 (대소문자 무시) */
export function matchesQuery(fields: readonly (string | null | undefined)[], query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return fields.some((f) => !!f && f.toLowerCase().includes(q))
}

/** 끝난 업무가 대표 검토를 거쳤는지 (단계 기록에 검토가 있을 때만 — 기록 없는 옛 카드는 그냥 '완료') */
export function wasReviewed(task: Pick<Task, 'history'>): boolean {
  return !!task.history?.some((h) => h.state === 'review')
}

/** 업무 카드 처리 이력: 단계 시각 기록(history)이 있으면 그것, 옛 카드면 만든 때(+ 끝난 카드는 마지막 바뀐 때)만 */
export function taskTimeline(task: Pick<Task, 'history' | 'createdAt' | 'updatedAt' | 'status'>): { state: WorkState; at: number }[] {
  if (task.history?.length) return task.history
  const out: { state: WorkState; at: number }[] = [{ state: 'queued', at: task.createdAt }]
  if (task.status === 'done' && task.updatedAt > task.createdAt) out.push({ state: 'done', at: task.updatedAt })
  return out
}

/** 승인하면 바뀌는 것 (결재 상세 '실행하면 바뀌는 것'·영향 한 줄). 모르는 것은 unknown — 안전하다고 지어내지 않는다 */
export interface ApprovalImpact {
  /** 파일: 안 바뀜 · 새로 만듦 · 고침 · 지움 · 모름 */
  files: 'none' | 'create' | 'modify' | 'delete' | 'unknown'
  /** 밖과 주고받기: 없음 · 받아오기만 · 밖으로 보냄 · 모름 */
  outside: 'none' | 'fetch' | 'send' | 'unknown'
  /** 프로그램 설치 */
  install: boolean
  /** 프로그램·스크립트 실행 (안에서 무엇을 할지는 모른다) */
  run: boolean
  /** 관리자 권한·시스템 설정 */
  system: boolean
  /** 돈: 'none'은 이 PC 안에서 끝나는 게 확실할 때만 — 그 밖은 단언하지 않는다 */
  money: 'none' | 'unknown'
}

const READ_TOOLS = new Set(['Read', 'Glob', 'Grep', 'LS', 'NotebookRead', 'TodoWrite'])
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'NotebookEdit'])

/** 앱 안쪽이 계산해 실은 영향(Approval.impact)이 있으면 그것을 따르고, 예전 결재·원격처럼 없으면 화면에서 계산한다 */
export function approvalImpact(a: Pick<Approval, 'toolName' | 'summary' | 'effectGuess' | 'impact'>): ApprovalImpact {
  const local = localImpact(a)
  if (!a.impact) return { ...local, money: local.outside === 'none' && !local.install && local.files !== 'unknown' ? 'none' : 'unknown' }
  // 'change'는 만들기·고치기를 묶은 값 — 화면 계산이 '새로 만듦'을 알아냈으면 그 말을 쓴다
  const files = a.impact.files === 'change' ? (local.files === 'create' ? 'create' : 'modify') : a.impact.files
  return { ...local, files, outside: a.impact.external, money: a.impact.money }
}

function localImpact(a: Pick<Approval, 'toolName' | 'summary' | 'effectGuess'>): Omit<ApprovalImpact, 'money'> {
  const base = { files: 'none', outside: 'none', install: false, run: false, system: false } as const
  if (READ_TOOLS.has(a.toolName)) return base
  if (a.toolName === 'Write') return { ...base, files: 'create' }
  if (EDIT_TOOLS.has(a.toolName)) return { ...base, files: 'modify' }
  if (a.toolName === 'WebFetch' || a.toolName === 'WebSearch') return { ...base, outside: 'fetch' }
  if (a.toolName !== 'Bash') return { ...base, files: 'unknown', outside: 'unknown' }
  const verbs = new Set<EffectVerb>([...hintVerbs(a.summary), ...(a.effectGuess?.verbs ?? [])])
  // 아무 낱말도 못 찾았거나 AI도 확신하지 못하면 모른다고 둔다
  if (verbs.size === 0 || a.effectGuess?.unsure) return { ...base, files: 'unknown', outside: 'unknown', run: verbs.has('run'), install: verbs.has('install'), system: verbs.has('system') }
  const opaque = verbs.has('run') || verbs.has('system')
  const files: ApprovalImpact['files'] = verbs.has('delete') ? 'delete' : opaque ? 'unknown' : verbs.has('modify') || verbs.has('install') ? 'modify' : verbs.has('create') ? 'create' : 'none'
  const outside: ApprovalImpact['outside'] = verbs.has('send') ? 'send' : opaque ? 'unknown' : verbs.has('fetch') || verbs.has('install') ? 'fetch' : 'none'
  return { files, outside, install: verbs.has('install'), run: verbs.has('run'), system: verbs.has('system') }
}

/** 결재(허락 요청·질문) 줄 */
export type ApprovalItem = Extract<PendingItem, { approval: Approval }>

/** 한꺼번에 승인할 수 있는 허락 요청: 질문이 아니고, 직원이 같은 종류(도구)를 묻는 것 — 가장 많은 도구 묶음. 보낼 글이 있으면 하나씩 전문을 읽고 승인하므로 뺀다 */
export function bulkApprovable(items: readonly PendingItem[]): { toolName: string; items: ApprovalItem[] } | null {
  const by = new Map<string, ApprovalItem[]>()
  for (const it of items) if (it.kind === 'approval' && !hasSendText(it.approval)) by.set(it.approval.toolName, [...(by.get(it.approval.toolName) ?? []), it])
  let best: { toolName: string; items: ApprovalItem[] } | null = null
  for (const [toolName, list] of by) if (list.length >= 2 && (!best || list.length > best.items.length)) best = { toolName, items: list }
  return best
}
