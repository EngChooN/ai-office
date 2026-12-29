import type { Task } from './types'
import { isQuitTask } from './taskQuit.ts'

// 업무 카드 상태를 앱 시작 때·글 질문 답을 받을 때 어떻게 바꿀지 정하는 규칙 (office.ts가 부른다)

type Card = Pick<Task, 'id' | 'status' | 'plan'> & { isPractice?: boolean }

/** 앱을 켤 때 할 일로 되돌릴 카드: 진행 중(doing)이던 것만 — 검토·완료 카드는 그대로. 승인된 기획안이 이어 갈 카드(취합 중 포함)는 되돌리지 않는다. 연습 카드는 튜토리얼이 이어 간다 */
export function tasksToReturnToTodo(tasks: Card[]): string[] {
  return tasks
    .filter((t) => t.status === 'doing' && !t.isPractice)
    // 하위 업무 목록이 없는 아주 옛 취합 기획은 이어 갈 수 없어 예전처럼 할 일로
    .filter((t) => !(t.plan && (t.plan.status === 'waiting' || (t.plan.status === 'approved' && (!t.plan.isAggregating || t.plan.childIds?.length)))))
    .map((t) => t.id)
}

/**
 * 앱을 켤 때 취합(완료 보고)을 다시 맡길 기획 카드: 취합 중에 꺼져 끊긴 진행 중 기획, 그리고 예전 버전이 취합 중 재시작 때 할 일로 돌려
 * 멈춰 둔 기획(인계 대기는 새 담당이 이으므로 뺀다). 부른 쪽이 진행 중으로 돌리고 취합 표시를 떼면 advancePlan이 취합을 다시 맡긴다
 */
export function aggregatesToRedoOnStart(tasks: (Card & Pick<Task, 'parentId' | 'history'>)[]): string[] {
  return tasks
    .filter((t) => !t.isPractice && t.plan?.isAggregating && !t.plan.quitAt && !t.plan.awaitsHandover && isRunningPlan(t))
    .map((t) => t.id)
}

/**
 * 앱을 켤 때 담당자 없는 할 일로 바로잡을 카드: 예전 퇴사 처리가 담당만 지우고 진행 중으로 남긴 카드(담당 없음·진행 중),
 * 그리고 담당자가 이미 없는(퇴사한) 끝나지 않은 카드. 완료·연습 카드는 그대로.
 * runTaskIds: 살아 있는(진행·확인 대기) 매뉴얼 실행에 이어진 카드 — 원래 담당 없이 진행 중이라 고르지 않는다
 */
export function orphanTasksOnStart(tasks: (Card & Pick<Task, 'assigneeId'>)[], staffIds: ReadonlySet<string>, runTaskIds: ReadonlySet<string> = new Set()): string[] {
  return tasks
    .filter((t) => t.status !== 'done' && !t.isPractice)
    .filter((t) => (t.assigneeId ? !staffIds.has(t.assigneeId) : t.status === 'doing' && !runTaskIds.has(t.id)))
    .map((t) => t.id)
}

/** 앱을 켤 때 다음 단계로 이어 갈 기획 카드: 진행 중인 카드의 승인된 기획안만 (검토·완료 카드의 기획은 다시 시작하지 않는다) */
export function plansToAdvanceOnStart(tasks: Card[]): string[] {
  return tasks.filter((t) => t.status === 'doing' && t.plan?.status === 'approved' && !t.plan.quitAt && !t.isPractice).map((t) => t.id)
}

/**
 * 진행 중이던 기획인가 — 담당이 퇴사할 때 인계(남은 단계부터 잇기)를 할지는 이것 하나로 정한다. 하위 업무가 있는 승인된 맨 위 기획만.
 * 진행 중 칸: 하위 대기·취합·결재 대기 모두 진행 중. 검토·완료 칸: 끝난 기획 (취합 보고로 검토에 넘어가도 취합 표시는 남는다).
 * 할 일 칸: 인계 대기·취합 표시가 남은 것만 (취합 중에 앱을 다시 켜면 할 일로 돌아간다). 단, 단계 기록에서 마지막으로 거친 단계가
 * 검토·완료면 끝난 기획을 할 일로 옮긴 카드다 — 예전 버전은 옮길 때 표시를 지우지 않았다
 * 단계 기록이 아예 없는 옛 카드는 끝났는지 알 근거가 없어 진행 중으로 본다 — 표시를 지우지 않고 인계한다
 */
export function isRunningPlan(t: Pick<Task, 'status' | 'plan' | 'parentId' | 'history'>): boolean {
  if (t.parentId || t.plan?.status !== 'approved' || !t.plan.childIds?.length) return false
  if (t.status === 'doing') return true
  if (t.status !== 'todo' || !(t.plan.awaitsHandover || t.plan.isAggregating)) return false
  const lastRun = [...(t.history ?? [])].reverse().find((h) => h.state === 'working' || h.state === 'review' || h.state === 'done')
  return lastRun?.state !== 'review' && lastRun?.state !== 'done'
}

/** 끝난 기획의 인계 대기·취합 표시를 뗀 기획안 — 나중에 다시 맡겨도 끝난 업무를 이어 가지 않게 */
export const closedPlan = (plan: NonNullable<Task['plan']>): NonNullable<Task['plan']> => {
  const { awaitsHandover: _, ...rest } = plan
  return { ...rest, isAggregating: false }
}

/** 보고가 와서 끝난 카드가 갈 칸: 대화창에서 보낸 지시의 카드는 바로 완료, 보드에서 맡긴 카드만 검토 (대표 결정 12-05) */
export const finishedStatusOf = (t: Pick<Task, 'fromChat'>): 'review' | 'done' => (t.fromChat ? 'done' : 'review')

/** 완전 자율이면 기획의 단계 카드·기획 카드는 검토 칸에 세우지 않고 완료로 — 대표가 [검토 완료]를 누를 때까지 멈춘 것처럼 보이지 않게 (자율이 꺼져 있으면 검토 그대로) */
export const passesReviewAutomatically = (t: Pick<Task, 'fromChat' | 'parentId' | 'plan'>, isFullAutonomy: boolean) =>
  isFullAutonomy && finishedStatusOf(t) === 'review' && (Boolean(t.parentId) || Boolean(t.plan))

/** 앱을 켤 때 완료로 옮길 카드: 예전 버전이 검토에 쌓아 둔 대화 지시 카드 (확인이 필요해 검토에 둔 카드 needsReview와 연습 카드는 튜토리얼 몫이라 그대로) */
export function chatReviewsToSettle(tasks: (Card & Pick<Task, 'fromChat' | 'needsReview'>)[]): string[] {
  return tasks.filter((t) => t.status === 'review' && t.fromChat && !t.needsReview && !t.isPractice).map((t) => t.id)
}

/** 글 질문에 답이 오면 첫 턴으로 끝난 카드(검토 — 대화 지시 카드는 완료)를 다시 진행 중으로 — 이어지는 턴의 비용과 결과가 그 카드에 쌓이게 */
export const shouldReopenForAnswer = (task: Pick<Task, 'status' | 'fromChat'> & Partial<Pick<Task, 'plan' | 'result'>> | undefined) =>
  // 대표가 그만둔 업무(기획 quitAt·일반 업무 결과 첫 줄 '그만둠')는 남은 결재·질문을 나중에 처리해도 다시 열지 않는다
  !!task && !isQuitTask(task) && (task.status === 'review' || (task.status === 'done' && Boolean(task.fromChat)))
