// 업무 보드 B안(시안 report/a/board.js) — 카드를 '내 차례 / 직원이 하는 일 / 완료' 세 묶음으로 나누고 5단계 막대 위치를 정한다.
// 화면 없이 계산만 (scripts/boardModel.test.mts)
import { isPausedPlan } from '../../../shared/planHandoff.ts'
import { isQuitTask } from '../../../shared/taskQuit.ts'
import { isWaitingTurn } from '../../../shared/todayQueue.ts'
import { workStateOf } from '../../../shared/workWait.ts'
import type { ChangeFile, ProcessRun, Task, TaskStatus, WorkState } from '../../../shared/types.ts'

/** 5단계 막대: 대기 → 진행 중 → 대표 답 기다림 → 검토 → 완료 (main/workStatus.ts WORK_STATES 순서와 같다) */
export const STAGES: readonly WorkState[] = ['queued', 'working', 'awaitingUser', 'review', 'done']

export const stageIndex = (task: Pick<Task, 'status' | 'work'>) => STAGES.indexOf(workStateOf(task))

/** 카드 ⋯ 메뉴 '단계 바꾸기'로 고를 수 있는 칸 — '대표 답 기다림'은 직원이 묻는 동안만 생기므로 고를 수 없다 */
export const MOVE_TARGETS: readonly TaskStatus[] = ['todo', 'doing', 'review', 'done']

export type BoardGroup = 'mine' | 'work' | 'done'

/** 내 차례 = 대표 답 기다림·검토 / 직원이 하는 일 = 대기·진행 중(실패 포함) / 완료 */
export function groupOf(task: Pick<Task, 'status' | 'work'>): BoardGroup {
  const s = workStateOf(task)
  if (s === 'awaitingUser' || s === 'review') return 'mine'
  if (s === 'done') return 'done'
  return 'work'
}

export interface BoardFilter {
  /** 제목·설명·담당 이름 찾기 (대소문자 무시) */
  query?: string
  labId?: string
  /** 담당 직원 id, 'none' = 담당 없음 */
  assigneeId?: string
}

export function matchesFilter(task: Task, f: BoardFilter, nameOf: (id: string | null) => string): boolean {
  if (f.labId && task.labId !== f.labId) return false
  if (f.assigneeId === 'none' ? task.assigneeId : f.assigneeId && task.assigneeId !== f.assigneeId) return false
  const q = f.query?.trim().toLowerCase()
  if (!q) return true
  return [task.title, task.detail, nameOf(task.assigneeId)].some((v) => v.toLowerCase().includes(q))
}

const waitSince = (tk: Task) => tk.work?.waitingSince ?? tk.updatedAt

/**
 * 묶음 나누기·순서:
 * 내 차례 — 대표 답 기다림(오래 기다린 순) 다음 검토(최근 보고 순)
 * 직원이 하는 일 — 실패 → 진행 중 → 대기·순서 기다림(최근 순)
 * 완료 — 최근 순
 */
export function groupBoard(tasks: readonly Task[], queued?: ReadonlySet<string>): Record<BoardGroup, Task[]> {
  const out: Record<BoardGroup, Task[]> = { mine: [], work: [], done: [] }
  for (const tk of tasks) out[groupOf(tk)].push(tk)
  const mineRank = (tk: Task) => (workStateOf(tk) === 'awaitingUser' ? 0 : 1)
  out.mine.sort((a, b) => mineRank(a) - mineRank(b) || (mineRank(a) === 0 ? waitSince(a) - waitSince(b) : b.updatedAt - a.updatedAt))
  const workRank = (tk: Task) => (tk.failure && tk.status === 'todo' ? 0 : workStateOf(tk) === 'working' && !isTurnWaiting(tk, queued) ? 1 : 2)
  out.work.sort((a, b) => workRank(a) - workRank(b) || b.updatedAt - a.updatedAt)
  out.done.sort((a, b) => b.updatedAt - a.updatedAt)
  return out
}

/** '내 차례' 설명 줄에 쓰는 건수: 기획 확인 · 결과 검토 · 그 밖의 대표 답 기다림(허락·질문) · 가장 오래 기다린 시각 */
export function mineSummary(mine: readonly Task[]) {
  let plans = 0
  let reviews = 0
  let asks = 0
  let oldest: number | null = null
  for (const tk of mine) {
    const s = workStateOf(tk)
    if (s === 'review') reviews++
    else if (tk.plan?.status === 'waiting') plans++
    else asks++
    if (s === 'awaitingUser') {
      const since = tk.work?.waitingSince
      if (since && (oldest === null || since < oldest)) oldest = since
    }
  }
  return { plans, reviews, asks, oldest }
}

/** '직원이 하는 일' 설명 줄: 진행 중 n · 대기 n · 보류 n (실패 n) — 순서 기다림은 대기로, 한도 보류는 대기와 따로 센다 */
export function workSummary(work: readonly Task[], queued?: ReadonlySet<string>, held?: HeldIds) {
  let doing = 0
  let waiting = 0
  let held_ = 0
  let failed = 0
  for (const tk of work) {
    if (workStateOf(tk) === 'working' && !isTurnWaiting(tk, queued)) doing++
    else if (isHeld(tk, held)) held_++
    else waiting++
    if (tk.failure && tk.status === 'todo') failed++
  }
  return { doing, waiting, held: held_, failed }
}

/** 카드를 그 칸으로 옮길 때 부를 순서 (단계 바꾸기) — 진행 중이면 먼저 멈추고, '진행 중'은 담당에게 맡기기(담당 없으면 null = 고를 수 없음) */
export type MoveStep = { kind: 'stop' } | { kind: 'assign'; staffId: string } | { kind: 'status'; status: TaskStatus }
export function movePlan(task: Pick<Task, 'status' | 'assigneeId'>, to: TaskStatus): MoveStep[] | null {
  if (task.status === to) return []
  if (to === 'doing') return task.assigneeId ? [{ kind: 'assign', staffId: task.assigneeId }] : null
  const steps: MoveStep[] = task.status === 'doing' ? [{ kind: 'stop' }] : []
  // 멈추면 할 일로 돌아오므로 '대기'는 멈추기만으로 끝난다
  if (to !== 'todo' || task.status !== 'doing') steps.push({ kind: 'status', status: to })
  return steps
}

// ───────────────────────── 카드 한 장 ─────────────────────────

/** 할 일로 돌아온 실패 카드 (다시 진행·옮기면 메인이 failure를 지운다) */
export const isFailed = (tk: Pick<Task, 'failure' | 'status'>) => Boolean(tk.failure) && tk.status === 'todo'

/**
 * 담당의 대기열에 줄 서 차례를 기다리는 카드 (queued = 직원 스냅샷 queuedTaskIds 모음, shared/todayQueue queuedIdSet).
 * 기획 부모 카드는 빼고 원래 단계대로 보인다 — 하위가 도는 동안 리더 대기열에 걸려도 기획 전체가 기다리는 것은 아니다
 */
export const isTurnWaiting = (tk: Pick<Task, 'id' | 'status' | 'plan'>, queued?: ReadonlySet<string>) => !tk.plan && isWaitingTurn(tk, queued)

/** 요금제 한도로 보류된 카드 id 모음 (planHold.items 중 업무 카드 — useHeldTasks의 Map도 그대로 받는다) */
export type HeldIds = Pick<ReadonlySet<string>, 'has'>
/**
 * 한도로 보류된 카드: 보류 목록에 있고 아직 대기(시작 전)인 것. 한도가 풀리거나 [바로 시작]하면 메인이 목록에서 빼므로
 * 화면은 따로 상태를 들지 않고 원래 단계로 돌아간다
 */
export const isHeld = (tk: Pick<Task, 'id' | 'status' | 'work'>, held?: HeldIds) => Boolean(held?.has(tk.id)) && workStateOf(tk) === 'queued'

/**
 * 상태 배지: 그만둠·실패·다시 요청·기획 상태가 단계 이름보다 앞선다 (그만둠 = 대표가 [그만두기]로 닫은 기획·함께 닫힌 하위 — 완료 칸의 회색 배지).
 * waitTurn = 진행 중 칸이지만 담당 대기열에서 차례를 기다림 ('순서 기다림'), held = 요금제 한도로 보류 (주황 '한도로 보류 · 오후 6:30 시작')
 */
export type BadgeKind = 'quit' | 'failed' | 'held' | 'reworked' | 'reworkedWorking' | 'planWaiting' | 'planRevise' | 'planPaused' | 'aggregating' | 'reviewed' | 'waitTurn' | WorkState
export function badgeOf(tk: Task, now: number, queued?: ReadonlySet<string>, held?: HeldIds): BadgeKind {
  const s = workStateOf(tk)
  if (isQuitTask(tk)) return 'quit'
  if (isFailed(tk)) return 'failed'
  if (isHeld(tk, held)) return 'held'
  if (tk.plan?.status === 'waiting' && s === 'awaitingUser') return 'planWaiting'
  if (tk.plan?.status === 'revise' && s !== 'done') return 'planRevise'
  // 멈춘 기획: 멈춤 표시 또는 리더 대기열에 없는 할 일 칸 기획 (isPausedPlan)
  if (isPausedPlan(tk, queued)) return 'planPaused'
  if (tk.plan?.isAggregating && tk.status === 'doing') return 'aggregating'
  if (isFreshReviewed(tk, now)) return 'reviewed'
  // 줄 선 카드: 다시 요청한 카드면 '대기 · 다시 요청함', 아니면 '순서 기다림' (데이터는 working이라도 아직 하지 않는다)
  if (isTurnWaiting(tk, queued) && s === 'working') return tk.reworkAt && lastAt(tk, 'review') <= tk.reworkAt ? 'reworked' : 'waitTurn'
  // 다시 요청한 뒤 아직 새 보고가 오지 않음: 대기열이면 '대기 · 다시 요청함', 하는 중이면 '진행 중 · 다시 요청함'
  if (tk.reworkAt && (s === 'queued' || s === 'working') && lastAt(tk, 'review') <= tk.reworkAt) return s === 'queued' ? 'reworked' : 'reworkedWorking'
  return s
}

/** 그 단계에 마지막으로 들어간 시각 (기록이 없으면 0) */
export function lastAt(tk: Pick<Task, 'history'>, state: WorkState): number {
  const h = tk.history ?? []
  for (let i = h.length - 1; i >= 0; i--) if (h[i].state === state) return h[i].at
  return 0
}

/** 방금(10분 안) 검토에서 완료로 넘긴 카드 — 완료 묶음에서 초록 테두리·'검토 완료' (시안 board done) */
export const FRESH_MS = 10 * 60_000
export function isFreshReviewed(tk: Pick<Task, 'history' | 'status' | 'plan' | 'result'>, now: number): boolean {
  if (tk.status !== 'done' || isQuitTask(tk)) return false
  const h = tk.history ?? []
  const last = h[h.length - 1]
  const prev = h[h.length - 2]
  return Boolean(last && last.state === 'done' && prev?.state === 'review' && now - last.at < FRESH_MS && now >= last.at)
}

/** [이어서 진행]을 띄울 기획: 멈춘 기획(isPausedPlan) 중 진행 중 칸, 또는 담당이 있는 할 일 칸 — 담당 없는 할 일(인계 대기)은 [담당 정하기] */
export function canResumePlan(tk: Pick<Task, 'id' | 'status' | 'parentId' | 'plan' | 'assigneeId'>, queued?: ReadonlySet<string>): boolean {
  return (tk.status === 'doing' || (tk.status === 'todo' && !!tk.assigneeId)) && isPausedPlan(tk, queued)
}

/** 카드 버튼 (시안 board.js 상황별). 배열 앞이 주 버튼 쪽 */
export type CardAction = 'retry' | 'retryRun' | 'relatedChat' | 'start' | 'startNow' | 'pickAssignee' | 'chat' | 'stop' | 'stopPlan' | 'resume' | 'approve' | 'reject' | 'openPlan' | 'check' | 'answer' | 'reviewDone' | 'rework' | 'result'
export function cardActions(tk: Task, o: { hasChat: boolean; runChecking: boolean; hasRun: boolean; runFailed?: boolean }, queued?: ReadonlySet<string>, held?: HeldIds): CardAction[] {
  const s = workStateOf(tk)
  // 매뉴얼 실행이 한 단계에서 실패: 그 단계부터 다시 (retryRun)
  if (o.runFailed) return ['retryRun', ...(o.hasChat ? (['relatedChat'] as const) : [])]
  if (isFailed(tk)) return [...(tk.assigneeId ? (['retry'] as const) : (['pickAssignee'] as const)), ...(o.hasChat ? (['relatedChat'] as const) : [])]
  if (canResumePlan(tk, queued)) return ['resume']
  // 한도로 보류: [시작] 자리에 [바로 시작] (그 보류 하나만 한도를 무시하고 시작 — 담당이 없으면 담당 고르기)
  if (isHeld(tk, held)) return [tk.assigneeId ? 'startNow' : 'pickAssignee']
  // 담당 대기열에서 차례를 기다리는 카드 — 아래 'queued' 분기와 같은 뜻 (빼기만)
  if (isTurnWaiting(tk, queued) && s === 'working') return ['stop']
  switch (s) {
    case 'queued':
      if (tk.status === 'doing') return ['stop'] // 담당이 다른 일 중이라 차례를 기다림
      return [tk.assigneeId ? 'start' : 'pickAssignee']
    case 'working':
      if (o.hasRun) return []
      return tk.plan?.status === 'approved' ? ['stopPlan'] : ['chat', 'stop']
    case 'awaitingUser':
      if (tk.plan?.status === 'waiting') return ['approve', 'reject', 'openPlan']
      if (o.runChecking) return ['check']
      return tk.assigneeId ? ['answer'] : []
    case 'review':
      return ['reviewDone', 'rework']
    case 'done':
      return ['result']
  }
}

/** 단계 바꾸기 메뉴에서 고를 수 없는 칸 — 지금 칸, 담당 없는 '진행 중' */
export const canMoveTo = (tk: Pick<Task, 'status' | 'assigneeId'>, to: TaskStatus) => to !== tk.status && movePlan(tk, to) !== null

// ───────────────────────── 하위 업무 ─────────────────────────

export type SubFilter = 'all' | 'failed' | 'working' | 'todo' | 'review' | 'done' | 'quit'
/** 하위 업무 한 줄의 상태 — 필터 칸(SubFilter)에 줄 선 카드(waitTurn, '순서 기다림')·한도 보류(held)를 더한 것. 둘 다 '할 일' 칸으로 센다 (subFilterOf) */
export type SubKind = Exclude<SubFilter, 'all'> | 'waitTurn' | 'held'
export function subKind(tk: Task, queued?: ReadonlySet<string>, held?: HeldIds): SubKind {
  if (isQuitTask(tk)) return 'quit'
  if (isFailed(tk)) return 'failed'
  if (isHeld(tk, held)) return 'held'
  const s = workStateOf(tk)
  if (s === 'done') return 'done'
  if (s === 'review') return 'review'
  if (s === 'working' && isTurnWaiting(tk, queued)) return 'waitTurn'
  if (s === 'working' || s === 'awaitingUser') return 'working'
  return 'todo'
}
/** 줄 상태 → 필터 칸 (순서 기다림·한도 보류는 아직 시작하지 않은 일이라 '할 일') */
export const subFilterOf = (k: SubKind): Exclude<SubFilter, 'all'> => (k === 'waitTurn' || k === 'held' ? 'todo' : k)
const SUB_ORDER: Record<SubKind, number> = { failed: 0, working: 1, review: 2, waitTurn: 3, held: 3, todo: 3, done: 4, quit: 5 }
/** 실패 → 진행 중 → 검토 → 할 일(순서 기다림·보류 포함) → 완료 → 그만둠, 같으면 만든 순 */
export function sortSubtasks(list: readonly Task[], queued?: ReadonlySet<string>, held?: HeldIds): Task[] {
  return [...list].sort((a, b) => SUB_ORDER[subKind(a, queued, held)] - SUB_ORDER[subKind(b, queued, held)] || a.createdAt - b.createdAt)
}
export function subtaskStats(list: readonly Task[], queued?: ReadonlySet<string>): Record<SubFilter, number> {
  const out: Record<SubFilter, number> = { all: list.length, failed: 0, working: 0, todo: 0, review: 0, done: 0, quit: 0 }
  for (const tk of list) out[subFilterOf(subKind(tk, queued))]++
  return out
}

/** 기획 카드의 하위 진행: 이번 기획안 하위만(앞 회차·묶은 카드 제외). 검토·완료를 끝난 것으로 센다 — 그만둔 하위는 빼고 quit으로 따로. 하위가 없으면 null */
export function planProgress(tk: Pick<Task, 'plan'>, children: readonly Task[]): { done: number; total: number; quit: number } | null {
  const ids = tk.plan?.childIds
  if (!ids?.length) return null
  const steps = children.filter((c) => ids.includes(c.id))
  if (steps.length === 0) return null
  const quit = steps.filter(isQuitTask).length
  return { done: steps.filter((c) => c.status === 'review' || c.status === 'done').length - quit, total: steps.length, quit }
}

/** 기획 하위 카드 담당 이름 (이번 기획안 하위만, 겹치면 한 번) — '보고 모으는 중' 설명 줄 */
export function planReporters(tk: Pick<Task, 'plan'>, children: readonly Task[], nameOf: (id: string | null) => string): string[] {
  const ids = tk.plan?.childIds
  if (!ids?.length) return []
  return [...new Set(children.filter((c) => ids.includes(c.id)).map((c) => nameOf(c.assigneeId)).filter(Boolean))]
}

/** 기획안 '담당' 줄: 담당별 하위 업무 수 (많은 순) */
export function planWho(subs: readonly { assigneeName: string }[]): { name: string; n: number }[] {
  const m = new Map<string, number>()
  for (const s of subs) if (s.assigneeName) m.set(s.assigneeName, (m.get(s.assigneeName) ?? 0) + 1)
  return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n)
}

// ───────────────────────── 보드 ─────────────────────────

/** 묶음마다 처음 보일 수 · '모두 보기'에서 한 번에 늘리는 수 (시안 many: 50건씩) */
export const GROUP_LIMIT: Record<BoardGroup, number> = { mine: 5, work: 8, done: 5 }
export const PAGE_SIZE = 50
/** pages: 0 = 접힘(앞 몇 건), 1 = 50건, 2 = 100건 … */
export const shownCount = (group: BoardGroup, total: number, pages: number) => Math.min(total, pages <= 0 ? GROUP_LIMIT[group] : pages * PAGE_SIZE)

/** '기간: 이번 주' — 이번 주 월요일 0시(로컬)부터 */
export function weekStart(now: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}
/** 기간 칩을 보일 만큼 카드가 많은지 */
export const MANY_TASKS = 50

/** 매뉴얼 진행 구역에 보일 실행: 도는 것·확인 기다리는 것·하루 안에 실패한 것 (멈춘 것은 뺀다) */
export const RUN_FAIL_SHOW_MS = 24 * 60 * 60_000
export function activeRuns(runs: readonly ProcessRun[], now: number): ProcessRun[] {
  const rank = (r: ProcessRun) => (r.status === 'checking' ? 0 : r.status === 'failed' ? 1 : 2)
  return runs
    .filter((r) => r.status === 'running' || r.status === 'checking' || (r.status === 'failed' && now - r.updatedAt < RUN_FAIL_SHOW_MS))
    .sort((a, b) => rank(a) - rank(b) || a.updatedAt - b.updatedAt)
}

// ───────────────────────── 되돌리기 ─────────────────────────

/** git 상태 글자 → 새 파일(??·A) / 지운 파일(D) / 고친 파일(그 밖) */
export type RevertKind = 'new' | 'deleted' | 'modified'
export const revertKind = (f: Pick<ChangeFile, 'status'>): RevertKind => (f.status === '??' || f.status.startsWith('A') ? 'new' : f.status.startsWith('D') ? 'deleted' : 'modified')
export function revertCounts(files: readonly Pick<ChangeFile, 'status'>[]): Record<RevertKind, number> {
  const out: Record<RevertKind, number> = { new: 0, deleted: 0, modified: 0 }
  for (const f of files) out[revertKind(f)]++
  return out
}

const samePath = (a: string, b: string) => a.replace(/[\\/]+$/, '') === b.replace(/[\\/]+$/, '')
/** 되돌리기가 실제로 복원할 폴더 — 저장된 기준 폴더(없으면 지금 일하는 곳). 지금 일하는 곳과 다르면 isOther */
export function revertTarget(info: { cwd?: string } | null, staffCwd: string): { cwd: string; isOther: boolean } {
  const cwd = info?.cwd || staffCwd
  return { cwd, isOther: !!staffCwd && !samePath(cwd, staffCwd) }
}
/** 되돌릴 변경을 실제로 만든 일의 제목 (기록 순서 → 최근 것부터). 연결 기록이 없거나 지워진 카드면 빈 목록 */
export function revertTaskTitles(taskIds: readonly string[] | undefined, tasks: readonly Pick<Task, 'id' | 'title'>[]): string[] {
  const byId = new Map(tasks.map((x) => [x.id, x.title]))
  return [...(taskIds ?? [])].reverse().flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
}

// ───────────────────────── 한국어 조사 ─────────────────────────

/** 받침 있으면 앞 글자, 없으면 뒤 글자 (이/가·을/를·은/는). 한글이 아니면 받침 없음으로 본다 ('ㄹ'+로 같은 예외는 쓰지 않는다) */
export function josa(word: string, pair: '이가' | '을를' | '은는'): string {
  const ch = word.trim().slice(-1)
  const code = ch.charCodeAt(0) - 0xac00
  const hasFinal = code >= 0 && code <= 11171 && code % 28 !== 0
  return hasFinal ? pair[0] : pair[1]
}
/** 한국어 화면이면 이름 뒤에 '이/가'를 붙인다 — 사전 문구 '{name} 기획안을 올렸어요'의 {name} 자리 (다른 언어는 이름 그대로) */
export const subjectName = (name: string, isKo: boolean) => (isKo && name ? `${name}${josa(name, '이가')}` : name)
