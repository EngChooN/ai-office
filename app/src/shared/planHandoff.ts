import type { Task, TaskPlan } from './types'

// 계획 진행 규칙 (dev-reference 76절, 대표 결정 12-09): 단계가 끝나면 앱이 몰래 넘기지 않고 리더가 결과를 검토한 뒤 다음 담당에게 넘긴다.
// 승인 직후 처음 시작하는 단계만 리더 검토 없이 바로 맡긴다 (승인이 곧 시작 신호). 담당이 다른 업무 중이면 줄을 서고, '이 일 먼저'면 맨 앞에.

type Child = Pick<Task, 'id' | 'status' | 'assigneeId'>

export type PlanStep =
  | { kind: 'assign'; next: Child }
  | { kind: 'review'; next: Child; done: Child | undefined }
  | { kind: 'wait' }
  | { kind: 'aggregate' }

const isFinished = (c: Child) => c.status === 'review' || c.status === 'done'

/** 기획의 다음 할 일: 맡기기 · 리더 검토 맡기기 · 기다리기 · 취합 */
export function planStepOf(plan: Pick<TaskPlan, 'handoffFor' | 'handedOffIds'>, children: Child[]): PlanStep {
  const next = children.find((c) => !isFinished(c))
  if (!next) return children.length ? { kind: 'aggregate' } : { kind: 'wait' }
  // 진행 중이거나 담당이 없으면(대표가 직접 배정) 기다린다
  if (next.status !== 'todo' || !next.assigneeId) return { kind: 'wait' }
  const i = children.indexOf(next)
  if (i === 0 || plan.handedOffIds?.includes(next.id)) return { kind: 'assign', next }
  if (plan.handoffFor === next.id) return { kind: 'wait' }
  return { kind: 'review', next, done: children.slice(0, i).reverse().find(isFinished) }
}

/** 리더가 넘긴 단계를 기록한 기획 (검토 중 표시는 뗀다) */
export function handedOff(plan: TaskPlan, childId: string): TaskPlan {
  const { handoffFor: _, ...rest } = plan
  return { ...rest, handedOffIds: [...new Set([...(plan.handedOffIds ?? []), childId])] }
}

/** 승인 때 처음 시작할 단계는 리더 검토 없이 맡긴다 — 다시 올린 기획이면 앞 회차에 넘긴 기록도 잇는다 */
export function approvedHandoffs(plan: Pick<TaskPlan, 'handedOffIds'>, children: Child[]): string[] {
  const first = children.find((c) => !isFinished(c))
  return [...new Set([...(plan.handedOffIds ?? []), ...(first ? [first.id] : [])])]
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
