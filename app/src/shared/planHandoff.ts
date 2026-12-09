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

/** 대기열에 넣기: 같은 카드는 한 번만, '이 일 먼저'면 맨 앞 (하던 일은 끝까지 한 다음) */
export function enqueue<Q extends { taskId: string }>(queue: Q[], item: Q, isFirst: boolean): Q[] {
  const rest = queue.filter((q) => q.taskId !== item.taskId)
  return isFirst ? [item, ...rest] : [...rest, item]
}

/** 대기열에서 이 기획의 하위 카드를 맨 앞으로 ('이 일 먼저'를 승인 뒤에 골랐을 때) */
export function moveToFront<Q extends { taskId: string }>(queue: Q[], isOfPlan: (taskId: string) => boolean): Q[] {
  return [...queue.filter((q) => isOfPlan(q.taskId)), ...queue.filter((q) => !isOfPlan(q.taskId))]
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
