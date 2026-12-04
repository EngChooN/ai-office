// 오늘의 업무·결재함이 같이 쓰는 '처리 대기' 계산 (dev-plan §2 today·inbox) — 화면 글자 없이 스냅샷 조각만으로 계산한다(테스트 가능)
// 처리 대기 = 직원 결재(허락 요청·질문) + 기획 확인 + 매뉴얼 단계 확인 + 회의 결정 + 결과 검토 + 실패해 할 일로 돌아온 카드 (+ 앱 밖 직원 대기)
import type { Approval, Meeting, MeetingDecision, ProcessRun, Staff, Task } from './types.ts'
import { pendingMeetingDecisions } from './meetingDecisions.ts'
import { countsAsStaff } from './quickChat.ts'

export type PendingKind = 'failed' | 'approval' | 'question' | 'plan' | 'run' | 'decision' | 'review' | 'external'

export type PendingItem =
  | { kind: 'failed'; key: string; since: number; staffId: string | null; task: Task }
  | { kind: 'approval' | 'question'; key: string; since: number; staffId: string; approval: Approval }
  | { kind: 'plan'; key: string; since: number; staffId: string | null; task: Task }
  | { kind: 'run'; key: string; since: number; staffId: string | null; run: ProcessRun }
  | { kind: 'decision'; key: string; since: number; staffId: string; meeting: Meeting; decision: MeetingDecision }
  | { kind: 'review'; key: string; since: number; staffId: string | null; task: Task }
  | { kind: 'external'; key: string; since: number; staffId: string; staff: Staff }

/** 오늘의 업무 목록 순서: 실패 → 허락·질문 → 기획 → 매뉴얼 단계 → 회의 결정 → 결과 검토 → 앱 밖 (같은 종류는 오래 기다린 것부터) */
export const PENDING_ORDER: readonly PendingKind[] = ['failed', 'approval', 'question', 'plan', 'run', 'decision', 'review', 'external']

/** 결재함 묶음 (시안 inbox.js): 허락 요청 · 기획 확인 · 매뉴얼 단계 확인 · 질문·결정 · 결과 검토 · 앱 밖에서 일하는 직원. 실패는 결재함에 없다 */
export type InboxGroup = 'approval' | 'plan' | 'run' | 'ask' | 'review' | 'external'
export const INBOX_GROUPS: readonly InboxGroup[] = ['approval', 'plan', 'run', 'ask', 'review', 'external']

export function inboxGroupOf(kind: PendingKind): InboxGroup | null {
  if (kind === 'failed') return null
  if (kind === 'question' || kind === 'decision') return 'ask'
  return kind
}

export interface QueueInput {
  staff: readonly Staff[]
  tasks: readonly Task[]
  runs: readonly ProcessRun[]
  meetings: readonly Meeting[]
}

/** 처리 대기 전체 (오늘의 업무 순서). 결재함은 failed를 빼고 inboxGroupOf로 묶는다 */
export function pendingQueue({ staff, tasks, runs, meetings }: QueueInput): PendingItem[] {
  const items: PendingItem[] = []
  for (const s of staff) {
    for (const a of s.approvals) items.push({ kind: a.questions ? 'question' : 'approval', key: `ap:${a.id}`, since: a.createdAt, staffId: s.id, approval: a })
    // 질문을 사무실로 받은 외부 직원 (결재가 따로 없을 때만 — 결재가 있으면 위 줄로 보인다)
    if (s.kind === 'external' && s.status === 'waiting' && s.approvals.length === 0) items.push({ kind: 'external', key: `ext:${s.id}`, since: s.statusSince || 0, staffId: s.id, staff: s })
  }
  for (const tk of tasks) {
    if (tk.plan?.status === 'waiting') items.push({ kind: 'plan', key: `plan:${tk.id}`, since: tk.plan.proposedAt || tk.updatedAt, staffId: tk.assigneeId, task: tk })
    if (tk.status === 'review') items.push({ kind: 'review', key: `review:${tk.id}`, since: tk.work?.waitingSince || tk.updatedAt, staffId: tk.assigneeId, task: tk })
    // 보드 '실패' 칩과 같은 조건 (WorkStatusChips FailedChip)
    if (tk.failure && tk.status === 'todo') items.push({ kind: 'failed', key: `failed:${tk.id}`, since: tk.failure.at || tk.updatedAt, staffId: tk.assigneeId, task: tk })
  }
  for (const r of runs) if (r.status === 'checking') items.push({ kind: 'run', key: `run:${r.id}`, since: r.updatedAt, staffId: r.currentStaffId, run: r })
  for (const { meeting, decision } of pendingMeetingDecisions(meetings as Meeting[])) items.push({ kind: 'decision', key: `dec:${decision.id}`, since: decision.ts, staffId: decision.askedBy, meeting, decision })
  const rank = (k: PendingKind) => PENDING_ORDER.indexOf(k)
  return items.sort((a, b) => rank(a.kind) - rank(b.kind) || a.since - b.since)
}

/** 결재함에 보이는 것 (실패 카드는 오늘의 업무에만) */
export const inboxItems = (items: readonly PendingItem[]) => items.filter((x) => x.kind !== 'failed')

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

/** 진행 중(AI가 하는 일): 일하는 진짜 직원 — 빠른 대화·연습 직원은 뺀다. 오래 일한 순 */
export function runningStaff(staff: readonly Staff[]): Staff[] {
  return staff.filter((s) => s.status === 'working' && s.kind === 'hired' && countsAsStaff(s)).sort((a, b) => (a.statusSince || 0) - (b.statusSince || 0))
}

/** 직원이 지금 하는 카드: 진행 중 카드 중 가장 최근에 바뀐 것 */
export function currentTaskOf(staffId: string, tasks: readonly Task[]): Task | null {
  let best: Task | null = null
  for (const tk of tasks) if (tk.assigneeId === staffId && tk.status === 'doing' && (!best || tk.updatedAt > best.updatedAt)) best = tk
  return best
}

/** 기획 카드의 단계 진행 (하위 카드 중 끝난 수 / 전체). 기획이 없거나 하위 카드가 없으면 null */
export function planProgress(task: Pick<Task, 'plan'>, tasks: readonly Pick<Task, 'id' | 'status'>[]): { done: number; total: number } | null {
  const ids = task.plan?.childIds
  if (!ids?.length) return null
  const done = ids.filter((id) => tasks.find((x) => x.id === id)?.status === 'done').length
  return { done, total: ids.length }
}

/** 완료·보관: 끝난 카드 최근 순 */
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
  const working = real.filter((s) => s.status === 'working').length
  const waiting = real.filter((s) => s.status !== 'working' && (s.status === 'waiting' || s.approvals.length > 0)).length
  return { working, waiting, idle: real.length - working - waiting }
}
