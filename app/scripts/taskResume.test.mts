// 질문에 답한 뒤 카드 갱신, 앱 재시작 때 검토 카드 보존
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aggregatesToRedoOnStart, chatReviewsToSettle, closedPlan, finishedStatusOf, isRunningPlan, plansToAdvanceOnStart, shouldReopenForAnswer, tasksToReturnToTodo } from '../src/shared/taskResume.ts'
import type { Task } from '../src/shared/types.ts'
import officeMsg from '../src/shared/i18n/dict/officeMsg.ts'

const plan = (over: Partial<NonNullable<Task['plan']>> = {}) => ({ status: 'approved', ...over }) as NonNullable<Task['plan']>
const card = (id: string, status: Task['status'], extra: Partial<Task> = {}) => ({ id, status, plan: null, ...extra }) as Pick<Task, 'id' | 'status' | 'plan'>

test('재시작: 검토·완료 카드는 그대로, 진행 중이던 카드만 할 일로', () => {
  const tasks = [card('r', 'review'), card('d', 'done'), card('t', 'todo'), card('w', 'doing'), card('p', 'doing', { isPractice: true } as Partial<Task>)]
  assert.deepEqual(tasksToReturnToTodo(tasks), ['w'])
})

test('재시작: 승인된 기획안이 이어 갈 진행 중 카드(취합 중 포함)는 되돌리지 않고, 그 기획만 이어 간다', () => {
  const tasks = [card('plan', 'doing', { plan: plan() }), card('agg', 'doing', { plan: plan({ isAggregating: true, childIds: ['c'] }) }), card('reviewPlan', 'review', { plan: plan() }), card('donePlan', 'done', { plan: plan() })]
  assert.deepEqual(tasksToReturnToTodo(tasks), [])
  assert.deepEqual(plansToAdvanceOnStart(tasks), ['plan', 'agg'])
})

test('재시작: 취합 중에 꺼졌거나 예전 버전이 할 일로 멈춰 둔 기획은 취합을 다시 맡긴다 (인계 대기·그만둠·끝난 기획은 아님)', () => {
  const run = (over: Partial<NonNullable<Task['plan']>> = {}) => plan({ childIds: ['c'], isAggregating: true, ...over })
  const h = (...states: string[]) => states.map((state, i) => ({ state, at: i })) as Task['history']
  const tasks = [
    card('doingAgg', 'doing', { plan: run() }),
    card('stuck', 'todo', { plan: run(), history: h('working', 'queued') }),
    card('handover', 'todo', { plan: run({ awaitsHandover: true }) }),
    card('quit', 'doing', { plan: run({ quitAt: 1 }) }),
    card('reported', 'review', { plan: run(), history: h('working', 'review') }),
    card('movedDone', 'todo', { plan: run(), history: h('working', 'review', 'done', 'queued') }),
    card('notAgg', 'doing', { plan: run({ isAggregating: false }) }),
    card('practice', 'doing', { plan: run(), isPractice: true } as Partial<Task>),
  ]
  assert.deepEqual(aggregatesToRedoOnStart(tasks), ['doingAgg', 'stuck'])
  assert.deepEqual(tasksToReturnToTodo(tasks), [], '승인된 기획은 취합 중이어도 할 일로 돌리지 않는다')
  assert.deepEqual(tasksToReturnToTodo([card('old', 'doing', { plan: plan({ isAggregating: true }) })]), ['old'], '하위 목록 없는 옛 취합 기획은 예전처럼 할 일로')
})

test('글 질문 답: 첫 턴으로 검토에 넘어간 카드만 진행 중으로 다시 연다', () => {
  assert.equal(shouldReopenForAnswer({ status: 'review' }), true)
  for (const status of ['todo', 'doing', 'done'] as const) assert.equal(shouldReopenForAnswer({ status }), false, status)
  assert.equal(shouldReopenForAnswer(undefined), false)
  // 대화 지시 카드는 첫 턴 보고로 바로 완료되므로 완료 칸에서도 다시 연다
  const fromChat = { room: null, chatId: 1 }
  assert.equal(shouldReopenForAnswer({ status: 'done', fromChat }), true)
  assert.equal(shouldReopenForAnswer({ status: 'todo', fromChat }), false)
})

test('보고가 오면: 대화 지시 카드는 바로 완료, 보드에서 맡긴 카드만 검토 (12-05)', () => {
  assert.equal(finishedStatusOf({ fromChat: { room: null, chatId: 3 } }), 'done')
  assert.equal(finishedStatusOf({}), 'review')
})

test('재시작: 검토에 쌓인 대화 지시 카드만 완료로 — 보드 카드·연습 카드·다른 칸은 그대로', () => {
  const fromChat = { room: null, chatId: 1 }
  const tasks = [
    { ...card('chatReview', 'review'), fromChat },
    { ...card('chatPlan', 'review', { plan: plan({ isAggregating: true }) }), fromChat },
    { ...card('chatDoing', 'doing'), fromChat },
    { ...card('chatPractice', 'review', { isPractice: true } as Partial<Task>), fromChat },
    card('boardReview', 'review'),
    { ...card('chatNeedsReview', 'review', { needsReview: true } as Partial<Task>), fromChat },
  ]
  assert.deepEqual(chatReviewsToSettle(tasks), ['chatReview', 'chatPlan'])
})

test('isRunningPlan: 퇴사 인계를 받을 진행 중이던 기획인지 — 경우별 점검 표', () => {
  const h = (...states: NonNullable<Task['history']>[number]['state'][]) => states.map((state, i) => ({ state, at: i }))
  const run = (over: Partial<NonNullable<Task['plan']>> = {}) => plan({ childIds: ['c'], isAggregating: false, ...over })
  const cases: [string, Pick<Task, 'status' | 'plan' | 'parentId' | 'history'>, boolean][] = [
    ['진행 중(첫 턴·하위 배정 직후)', { status: 'doing', plan: run(), history: h('queued', 'working') }, true],
    ['하위 대기', { status: 'doing', plan: run(), history: h('working') }, true],
    ['취합 중', { status: 'doing', plan: run({ isAggregating: true }), history: h('working') }, true],
    ['진행 중 결재 대기', { status: 'doing', plan: run(), history: h('working', 'awaitingUser') }, true],
    ['취합 중 재시작(할 일 + 취합 표시)', { status: 'todo', plan: run({ isAggregating: true }), history: h('working', 'queued') }, true],
    ['취합 중 재시작 + 결재 대기', { status: 'todo', plan: run({ isAggregating: true }), history: h('working', 'awaitingUser') }, true],
    ['인계 대기(이미 퇴사로 풀림)', { status: 'todo', plan: run({ awaitsHandover: true }), history: h('working', 'queued') }, true],
    ['단계 기록 없는 옛 카드 + 취합 표시', { status: 'todo', plan: run({ isAggregating: true }) }, true],
    ['취합 보고 → 자동 검토(표시 남음)', { status: 'review', plan: run({ isAggregating: true }), history: h('working', 'review') }, false],
    ['완료', { status: 'done', plan: run({ isAggregating: true }), history: h('working', 'review', 'done') }, false],
    ['예전 방식 완료 → 할 일(표시 남음)', { status: 'todo', plan: run({ isAggregating: true }), history: h('working', 'review', 'done', 'queued') }, false],
    ['예전 방식 검토 → 할 일(표시 남음)', { status: 'todo', plan: run({ isAggregating: true }), history: h('working', 'review', 'queued') }, false],
    ['완료 → 할 일 → 재시작', { status: 'todo', plan: run({ isAggregating: true }), history: h('working', 'done', 'queued') }, false],
    ['완료 → 할 일(표시 지워짐)', { status: 'todo', plan: run(), history: h('working', 'done', 'queued') }, false],
    ['기획안 결재 대기(승인 전)', { status: 'doing', plan: plan({ status: 'waiting' }), history: h('working', 'awaitingUser') }, false],
    ['하위 업무 없는 기획', { status: 'doing', plan: plan({ childIds: [] }) }, false],
    ['하위 업무 카드', { status: 'doing', plan: run(), parentId: 'p' }, false],
    ['기획 없는 카드', { status: 'doing', plan: null }, false],
  ]
  for (const [label, t, want] of cases) assert.equal(isRunningPlan(t), want, label)
})

test('closedPlan: 끝난 기획은 인계 대기·취합 표시를 뗀다', () => {
  const closed = closedPlan(plan({ awaitsHandover: true, isAggregating: true, childIds: ['c'] }))
  assert.equal('awaitsHandover' in closed, false)
  assert.equal(closed.isAggregating, false)
  assert.deepEqual(closed.childIds, ['c'])
})

test('대표가 그만둔 기획(plan.quitAt)은 앱을 켤 때 이어 가지 않고, 남은 질문에 답해도 다시 열지 않는다 (12-05 [그만두기])', () => {
  const quitPlan = { spec: '', subtasks: [], status: 'approved' as const, feedback: '', isAggregating: false, proposedAt: 1, quitAt: 2 }
  assert.deepEqual(plansToAdvanceOnStart([{ id: 'q', status: 'doing', plan: quitPlan } as never]), [])
  assert.equal(shouldReopenForAnswer({ status: 'done', fromChat: { room: null, chatId: 1 }, plan: quitPlan }), false)
  assert.equal(shouldReopenForAnswer({ status: 'done', fromChat: { room: null, chatId: 1 } }), true)
  // 일반 업무를 그만둔 대화 지시 카드(결과 첫 줄 '그만둠')도 결재·질문 처리로 다시 열지 않는다
  const quitLine = officeMsg['officeMsg.taskQuitResult'].ko
  assert.equal(shouldReopenForAnswer({ status: 'done', fromChat: { room: null, chatId: 1 }, result: `${quitLine}\n지난 보고` }), false)
})
