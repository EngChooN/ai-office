// 업무 보드 B안(시안 report/a/board.js) — 카드를 '내 차례 / 직원이 하는 일 / 완료' 세 묶음으로 나누고 5단계 막대 위치를 정한다.
// 화면 없이 계산만 (scripts/boardGroups.test.mts)
import { workStateOf } from '../../../shared/workWait.ts'
import type { Task, TaskStatus, WorkState } from '../../../shared/types.ts'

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
 * 직원이 하는 일 — 실패 → 진행 중 → 대기(최근 순)
 * 완료 — 최근 순
 */
export function groupBoard(tasks: readonly Task[]): Record<BoardGroup, Task[]> {
  const out: Record<BoardGroup, Task[]> = { mine: [], work: [], done: [] }
  for (const tk of tasks) out[groupOf(tk)].push(tk)
  const mineRank = (tk: Task) => (workStateOf(tk) === 'awaitingUser' ? 0 : 1)
  out.mine.sort((a, b) => mineRank(a) - mineRank(b) || (mineRank(a) === 0 ? waitSince(a) - waitSince(b) : b.updatedAt - a.updatedAt))
  const workRank = (tk: Task) => (tk.failure && tk.status === 'todo' ? 0 : workStateOf(tk) === 'working' ? 1 : 2)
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

/** '직원이 하는 일' 설명 줄: 진행 중 n · 대기 n (실패 n) */
export function workSummary(work: readonly Task[]) {
  let doing = 0
  let waiting = 0
  let failed = 0
  for (const tk of work) {
    if (workStateOf(tk) === 'working') doing++
    else waiting++
    if (tk.failure && tk.status === 'todo') failed++
  }
  return { doing, waiting, failed }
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
