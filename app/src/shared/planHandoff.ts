import type { Task, TaskPlan } from './types'

// 계획 진행 규칙 (dev-reference 76절, 대표 결정 12-09): 단계가 끝나면 앱이 몰래 넘기지 않고 리더가 결과를 검토한 뒤 다음 담당에게 넘긴다.
// 승인 직후 처음 시작하는 단계만 리더 검토 없이 바로 맡긴다 (승인이 곧 시작 신호). 담당이 다른 업무 중이면 줄을 서고, '이 일 먼저'면 맨 앞에.

type Child = Pick<Task, 'id' | 'status' | 'assigneeId'>

/** 동시 진행 묶음 하나의 단계 수 상한 (앞 단계 + 동시 표시 2개) — 한도가 빨리 차는 것을 막으려는 값 */
export const PARALLEL_GROUP_MAX = 3

type Marks = { isParallel?: boolean; skipsReview?: boolean }

/**
 * 단계 묶음: 표시 없는 단계 하나 + 바로 뒤에 이어지는 동시 표시(isParallel) 단계들. 첫 단계의 표시와 3단계를 넘는 표시는 무시한다.
 * 표시가 없으면 묶음마다 단계가 하나 — 지금 순서와 같다. 돌려주는 값은 단계 번호 묶음 목록
 */
export function planGroups(subtasks: readonly Marks[] | undefined, n: number): number[][] {
  const groups: number[][] = []
  for (let i = 0; i < n; i++) {
    const last = groups[groups.length - 1]
    if (i > 0 && last && subtasks?.[i]?.isParallel && last.length < PARALLEL_GROUP_MAX) last.push(i)
    else groups.push([i])
  }
  return groups
}

export type PlanStep =
  | { kind: 'assign'; next: Child; also?: Child[]; auto?: boolean }
  | { kind: 'review'; next: Child; done: Child | undefined; also?: Child[]; dones?: Child[] }
  | { kind: 'wait' }
  | { kind: 'aggregate' }

const isFinished = (c: Child) => c.status === 'review' || c.status === 'done'

const REVIEW_STEP = /리뷰|검토|review|レビュー|审查|评审|審査/i
const QA_STEP = /QA|품질|검수|회귀|시험|테스트|quality|regression|test|テスト|品質|检查|质量|测试|回归/i

/** 리뷰·품질 확인 단계인가 (제목·담당 직무의 낱말로 가린다) — canSkipReview와 같은 낱말 판정 */
export function isCheckStep(title: string, role = ''): boolean {
  return REVIEW_STEP.test(title) || QA_STEP.test(title) || REVIEW_STEP.test(role) || QA_STEP.test(role)
}

/** 검토 생략 표시를 받을 수 있는 단계인가: 리뷰·품질 확인 단계와 마지막 단계는 안 된다 (제목·담당 직무의 낱말로 가린다) */
export function canSkipReview(title: string, role: string, isLast: boolean): boolean {
  return !isLast && !REVIEW_STEP.test(title) && !QA_STEP.test(title) && !REVIEW_STEP.test(role) && !QA_STEP.test(role)
}

/** 기획을 올릴 때 표시 정리: 앱이 무시한 표시는 저장하지 않는다. 저장된 값 = 실제로 적용되는 값 (연습 기획이면 모두 무시) */
export function normalizeMarks<S extends { title: string; assigneeId: string | null } & Marks>(
  subtasks: readonly S[],
  roleOf: (assigneeId: string | null) => string,
  isPractice = false,
): S[] {
  const raw = subtasks.map((s) => ({ ...s, isParallel: isPractice ? false : s.isParallel, skipsReview: isPractice ? false : s.skipsReview }))
  const groups = planGroups(raw, raw.length)
  const inGroupAfterFirst = new Set(groups.flatMap((g) => g.slice(1)))
  return raw.map((s, i) => {
    const { isParallel, skipsReview, ...rest } = s
    const okSkip = skipsReview && canSkipReview(s.title, roleOf(s.assigneeId), i === raw.length - 1)
    return { ...rest, ...(isParallel && inGroupAfterFirst.has(i) ? { isParallel: true } : {}), ...(okSkip ? { skipsReview: true } : {}) } as S
  })
}

export type PlanWarnings = {
  /** 같은 묶음 안에서 담당이 같은 단계 번호 — 차례로 처리돼요 */
  sameStaff: number[]
  /** 담당은 다르지만 일하는 폴더가 같은 단계 번호 쌍 (폴더를 모르면 경고하지 않는다) */
  sameFolder: [number, number][]
}

/**
 * 직원이 일하는 폴더: 개인 폴더가 있으면 그것, 없으면 일하는 프로젝트 폴더. 둘 다 없으면 null(모름 → 경고 없음).
 * labCwds는 직원이 속한 프로젝트 폴더 목록 — 카드 프로젝트 폴더가 그 안에 있으면 그것을, 아니면 첫 번째를 쓴다.
 */
export function workFolderOf(ownCwd: string | null | undefined, labCwds: readonly (string | null | undefined)[], cardLabCwd?: string | null): string | null {
  if (ownCwd) return ownCwd
  const cwds = labCwds.filter((c): c is string => Boolean(c))
  if (cardLabCwd && cwds.includes(cardLabCwd)) return cardLabCwd
  return cwds[0] ?? null
}

/** 같은 묶음 안 단계끼리 견준 경고 — 막지 않고 알리기만 한다 */
export function planWarnings(subtasks: readonly (Marks & { assigneeId: string | null })[], folderOf: (assigneeId: string | null) => string | null): PlanWarnings {
  const out: PlanWarnings = { sameStaff: [], sameFolder: [] }
  for (const g of planGroups(subtasks, subtasks.length)) {
    for (let x = 1; x < g.length; x++) {
      for (let y = 0; y < x; y++) {
        const a = subtasks[g[y]].assigneeId
        const b = subtasks[g[x]].assigneeId
        if (a && a === b) {
          if (!out.sameStaff.includes(g[x])) out.sameStaff.push(g[x])
        } else if (a && b) {
          const fa = folderOf(a)
          if (fa && fa === folderOf(b)) out.sameFolder.push([g[y], g[x]])
        }
      }
    }
  }
  return out
}

/**
 * 표시가 있어도 리더 검토로 돌아가야 하나: 결과 글이 비었거나 · 대표가 다시 요청한 단계거나 · 가르지 않은 요청이 있으면 검토.
 * 그 밖에 이 단계에 skipsReview 표시가 있으면 검토를 생략해도 된다 (마지막 단계·리뷰·품질 확인은 normalizeMarks가 이미 걸렀다)
 */
export function isReviewSkippable(mark: Marks | undefined, done: { result?: string; reworkAt?: number }, hasUnsorted: boolean): boolean {
  return Boolean(mark?.skipsReview) && !hasUnsorted && Boolean(done.result?.trim()) && !done.reworkAt
}

type StepPlan = Pick<TaskPlan, 'handoffFor' | 'handedOffIds'> & { subtasks?: readonly Marks[]; childIds?: string[] }

/**
 * 기획의 다음 할 일: 맡기기 · 리더 검토 맡기기 · 기다리기 · 취합.
 * 묶음(planGroups) 단위로 진행한다 — 끝나지 않은 첫 묶음에서 할 일 상태이고 담당이 있는 단계를 모두 맡기고(next + also), 묶음이 다 끝나야 다음으로 간다.
 * canSkip(끝난 단계, 번호): 앞 묶음이 전부 검토 생략 대상이면 리더 검토 없이 바로 맡긴다 (auto). 안 주면 생략 없음
 */
export function planStepOf(plan: StepPlan, children: Child[], canSkip?: (done: Child, index: number) => boolean): PlanStep {
  const groups = planGroups(plan.subtasks, children.length)
  const gi = groups.findIndex((g) => g.some((i) => !isFinished(children[i])))
  if (gi < 0) return children.length ? { kind: 'aggregate' } : { kind: 'wait' }
  const members = groups[gi].map((i) => children[i])
  // 진행 중이거나 담당이 없으면(대표가 직접 배정) 기다린다 — 할 일이고 담당이 있는 단계만 맡긴다
  const startable = members.filter((c) => c.status === 'todo' && c.assigneeId)
  if (!startable.length) return { kind: 'wait' }
  const [next, ...rest] = startable
  const also = rest.length ? { also: rest } : {}
  if (gi === 0 || members.some((c) => plan.handedOffIds?.includes(c.id))) return { kind: 'assign', next, ...also }
  if (plan.handoffFor && members.some((c) => c.id === plan.handoffFor)) return { kind: 'wait' }
  const prev = groups[gi - 1].map((i) => children[i])
  if (canSkip && groups[gi - 1].every((i) => canSkip(children[i], i))) return { kind: 'assign', next, ...also, auto: true }
  return {
    kind: 'review',
    next,
    done: children.slice(0, children.indexOf(next)).reverse().find(isFinished),
    ...also,
    ...(prev.length > 1 ? { dones: prev } : {}),
  }
}

/** 리더가 넘긴 단계를 기록한 기획 (검토 중 표시는 뗀다) — 동시 묶음이면 묶음의 모든 단계를 적는다 */
export function handedOff(plan: TaskPlan, childId: string): TaskPlan {
  const { handoffFor: _, ...rest } = plan
  const ids = plan.childIds ?? []
  const at = ids.indexOf(childId)
  const group = at < 0 ? [childId] : (planGroups(plan.subtasks, ids.length).find((g) => g.includes(at)) ?? [at]).map((i) => ids[i] ?? childId)
  return { ...rest, handedOffIds: [...new Set([...(plan.handedOffIds ?? []), ...group])] }
}

/** 승인 때 처음 시작할 묶음은 리더 검토 없이 맡긴다 — 다시 올린 기획이면 앞 회차에 넘긴 기록도 잇는다 */
export function approvedHandoffs(plan: Pick<TaskPlan, 'handedOffIds'> & { subtasks?: readonly Marks[] }, children: Child[]): string[] {
  const groups = planGroups(plan.subtasks, children.length)
  const first = groups.find((g) => g.some((i) => !isFinished(children[i])))
  return [...new Set([...(plan.handedOffIds ?? []), ...(first ?? []).map((i) => children[i].id)])]
}

/**
 * 다시 올린 기획을 승인할 때 새 단계마다 쓸 하위 카드: 앞 회차에서 이미 시작했거나 끝난 같은 단계(제목·담당이 같은 카드)는 그대로 잇고,
 * 나머지는 새로 만든다 (null). 끝난 단계를 다시 하지 않고, 진행 중인 단계는 끝까지 한다
 */
export function reusedChildren<C extends Child & Pick<Task, 'title'>>(subtasks: { title: string; assigneeId: string | null }[], prev: C[]): (C | null)[] {
  const used = new Set<string>()
  return subtasks.map((st) => {
    const same = prev.find((c) => !used.has(c.id) && c.status !== 'todo' && c.title === st.title && c.assigneeId === st.assigneeId)
    if (same) used.add(same.id)
    return same ?? null
  })
}

/** 대기열 한 칸. isAggregate: 하위 업무가 다 끝나 리더의 취합(완료 보고)만 남은 기획 카드 — 업무 카드보다 먼저 한다 */
type Queued = { taskId: string; isAggregate?: boolean }

/** 맨 앞 취합 줄 뒤 자리 — '맨 앞'으로 가는 카드도 먼저 줄 선 취합은 앞지르지 않는다 */
const afterAggregates = (queue: Queued[]) => {
  const i = queue.findIndex((q) => !q.isAggregate)
  return i < 0 ? queue.length : i
}

/** 대기열에 넣기: 같은 카드는 한 번만, '이 일 먼저'면 맨 앞 (하던 일은 끝까지 한 다음, 줄 선 취합 뒤) */
export function enqueue<Q extends Queued>(queue: Q[], item: Q, isFirst: boolean): Q[] {
  const rest = queue.filter((q) => q.taskId !== item.taskId)
  if (!isFirst) return [...rest, item]
  const at = afterAggregates(rest)
  return [...rest.slice(0, at), item, ...rest.slice(at)]
}

/** 취합 차례를 대기열에 넣기: 업무 카드보다 앞, 먼저 줄 선 취합 뒤 (먼저 끝난 기획 먼저) */
export function enqueueAggregate<Q extends Queued>(queue: Q[], item: Q): Q[] {
  return enqueue(queue, { ...item, isAggregate: true }, true)
}

/** 대기열에서 이 기획의 하위 카드를 맨 앞으로 ('이 일 먼저'를 승인 뒤에 골랐을 때) — 줄 선 취합은 그대로 맨 앞 */
export function moveToFront<Q extends Queued>(queue: Q[], isOfPlan: (taskId: string) => boolean): Q[] {
  const first = (q: Q) => !q.isAggregate && isOfPlan(q.taskId)
  return [...queue.filter((q) => q.isAggregate), ...queue.filter(first), ...queue.filter((q) => !q.isAggregate && !first(q))]
}

/** 줄 선 취합을 지금 할 수 있나: 그 리더가 맡은 진행 중 기획이 아직 취합 차례다 (멈춤·그만둠·담당이 바뀌면 버린다 — 다시 이으면 advancePlan이 새로 줄 세운다) */
export function isAggregateLive(task: Pick<Task, 'status' | 'assigneeId' | 'plan'> | undefined, staffId: string): boolean {
  const plan = task?.plan
  return Boolean(task && plan && task.status === 'doing' && task.assigneeId === staffId && plan.status === 'approved' && plan.isAggregating && !plan.isPaused && !plan.quitAt)
}

/**
 * 멈춘 기획인가 — [이어서 진행]을 띄우고 resumePlan이 받는 기준. 승인된·끝나지 않은·그만두지 않은 맨 위 기획 가운데
 * ① 멈춤 표시(isPaused)가 있거나 ② 할 일 칸에 내려가 리더 대기열(queued)에도 줄 서 있지 않은 것
 * (예전 버전이 취합 중 재시작 때 할 일로 돌려 버튼 없이 남은 기획). 진행 중·줄 선 기획은 아니다 — 두 번 맡기지 않게
 */
export function isPausedPlan(task: Pick<Task, 'id' | 'status' | 'parentId' | 'plan'> | undefined, queued: ReadonlySet<string> = new Set()): boolean {
  const plan = task?.plan
  if (!task || !plan || task.parentId || task.status === 'done' || plan.status !== 'approved' || plan.quitAt) return false
  return Boolean(plan.isPaused) || (task.status === 'todo' && !queued.has(task.id))
}

/** 턴이 끝나면 대기열에서 다음 차례를 꺼낸다 — 앞에서부터, 할 수 없게 된 취합(isLive가 false)은 버리고 다음으로 */
export function takeNext<Q extends Queued>(queue: Q[], isLive: (q: Q) => boolean): { next: Q | undefined; rest: Q[] } {
  const i = queue.findIndex((q) => !q.isAggregate || isLive(q))
  return i < 0 ? { next: undefined, rest: [] } : { next: queue[i], rest: queue.slice(i + 1) }
}

/** 결재 카드 순서 안내: 첫 단계 담당이 지금 다른 업무 카드를 하는 중이면 그 업무 */
export function busyWorkOf<T extends Pick<Task, 'id' | 'title' | 'status' | 'assigneeId' | 'parentId' | 'plan'>>(
  staff: { id: string; status: string; queuedTaskIds?: string[] } | undefined,
  tasks: T[],
  planId: string,
): T | undefined {
  if (!staff || staff.status !== 'working') return undefined
  const queued = new Set(staff.queuedTaskIds ?? [])
  // 리더로 맡은 기획 카드는 팀원이 진행하는 동안 리더를 붙잡지 않는다 — 직접 하는 카드만
  return tasks.find((x) => x.assigneeId === staff.id && x.status === 'doing' && !queued.has(x.id) && x.id !== planId && x.parentId !== planId && !(x.plan && x.plan.status !== 'revise'))
}
