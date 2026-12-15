// 계획 진행 규칙 (dev-reference 76절): 다음 할 일 고르기 · 다시 올린 기획의 하위 잇기 · 대기열 '이 일 먼저' · 결재 카드 순서 안내

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { approvedHandoffs, busyWorkOf, enqueue, enqueueAggregate, handedOff, isAggregateLive, isPausedPlan, moveToFront, planStepOf, reusedChildren, takeNext } from '../src/shared/planHandoff.ts'
import type { Task, TaskPlan } from '../src/shared/types.ts'

const kid = (id: string, status: Task['status'], assigneeId: string | null = 'm') => ({ id, status, assigneeId })

test('planStepOf: 첫 단계는 바로 · 끝난 뒤 다음 단계는 리더 검토 · 검토 중엔 기다림 · 넘긴 단계는 맡김 · 다 끝나면 취합', () => {
  assert.deepEqual(planStepOf({}, [kid('a', 'todo'), kid('b', 'todo')]), { kind: 'assign', next: kid('a', 'todo') })
  assert.deepEqual(planStepOf({}, [kid('a', 'doing'), kid('b', 'todo')]), { kind: 'wait' })
  assert.deepEqual(planStepOf({}, [kid('a', 'review'), kid('b', 'todo')]), { kind: 'review', next: kid('b', 'todo'), done: kid('a', 'review') })
  assert.deepEqual(planStepOf({ handoffFor: 'b' }, [kid('a', 'review'), kid('b', 'todo')]), { kind: 'wait' })
  assert.deepEqual(planStepOf({ handedOffIds: ['b'] }, [kid('a', 'review'), kid('b', 'todo')]), { kind: 'assign', next: kid('b', 'todo') })
  assert.deepEqual(planStepOf({}, [kid('a', 'review'), kid('b', 'todo', null)]), { kind: 'wait' }, '담당 없는 단계는 대표 배정을 기다린다')
  assert.deepEqual(planStepOf({}, [kid('a', 'done'), kid('b', 'review')]), { kind: 'aggregate' })
  assert.deepEqual(planStepOf({}, []), { kind: 'wait' })
})

test('handedOff·approvedHandoffs: 넘긴 단계를 기록하고 검토 표시를 뗀다, 승인 때는 처음 시작할 단계만 미리 넘긴 것으로', () => {
  const plan = { handoffFor: 'b', handedOffIds: ['a'] } as TaskPlan
  assert.deepEqual(handedOff(plan, 'b'), { handedOffIds: ['a', 'b'] })
  assert.deepEqual(approvedHandoffs({}, [kid('a', 'review'), kid('b', 'todo'), kid('c', 'todo')]), ['b'])
  assert.deepEqual(approvedHandoffs({ handedOffIds: ['a'] }, [kid('a', 'doing')]), ['a'])
})

test('reusedChildren: 시작했거나 끝난 같은 단계(제목·담당)는 잇고, 시작 안 한 단계는 새로', () => {
  const prev = [
    { ...kid('k1', 'review', 'b'), title: '기획' },
    { ...kid('k2', 'doing', 'c'), title: '디자인' },
    { ...kid('k3', 'todo', 'b'), title: '개발' },
  ]
  const got = reusedChildren(
    [
      { title: '기획', assigneeId: 'b' },
      { title: '디자인', assigneeId: 'c' },
      { title: '개발', assigneeId: 'b' },
      { title: '기획', assigneeId: 'b' },
    ],
    prev,
  )
  assert.deepEqual(
    got.map((c) => c?.id ?? null),
    ['k1', 'k2', null, null],
    '같은 카드를 두 번 쓰지 않는다',
  )
  assert.deepEqual(reusedChildren([{ title: '기획', assigneeId: 'x' }], prev), [null], '담당이 바뀌면 새로')
})

test("enqueue·moveToFront: 기본은 뒤에, '이 일 먼저'면 맨 앞 · 같은 카드는 한 번만", () => {
  const q = [{ taskId: 'x' }, { taskId: 'y' }]
  assert.deepEqual(enqueue(q, { taskId: 'z' }, false), [{ taskId: 'x' }, { taskId: 'y' }, { taskId: 'z' }])
  assert.deepEqual(enqueue(q, { taskId: 'z' }, true), [{ taskId: 'z' }, { taskId: 'x' }, { taskId: 'y' }])
  assert.deepEqual(enqueue(q, { taskId: 'x' }, false), [{ taskId: 'y' }, { taskId: 'x' }])
  assert.deepEqual(moveToFront([{ taskId: 'x' }, { taskId: 'p1' }, { taskId: 'y' }, { taskId: 'p2' }], (id) => id.startsWith('p')), [{ taskId: 'p1' }, { taskId: 'p2' }, { taskId: 'x' }, { taskId: 'y' }])
})

test('busyWorkOf: 일하는 중인 담당이 직접 하는 다른 카드만 (줄 선 카드·리더 기획 카드·이 기획 카드는 아님)', () => {
  const card = (id: string, extra: Partial<Task> = {}) => ({ id, title: id, status: 'doing' as Task['status'], assigneeId: 'b', parentId: null, plan: null, ...extra }) as Pick<Task, 'id' | 'title' | 'status' | 'assigneeId' | 'parentId' | 'plan'>
  const staff = { id: 'b', status: 'working', queuedTaskIds: ['q'] }
  const leadPlan = card('lead', { plan: { status: 'approved' } as TaskPlan })
  assert.equal(busyWorkOf(staff, [card('q'), leadPlan, card('mine'), card('real')], 'mine')?.id, 'real')
  assert.equal(busyWorkOf({ ...staff, status: 'idle' }, [card('real')], 'p'), undefined, '쉬는 중이면 안내 없음')
  assert.equal(busyWorkOf(undefined, [card('real')], 'p'), undefined)
})

test('enqueueAggregate: 취합만 남은 기획은 업무 카드보다 앞, 여러 개면 먼저 끝난 순서 · 같은 카드는 한 번만', () => {
  const q = [{ taskId: 'c' }, { taskId: 'd' }]
  const one = enqueueAggregate(q, { taskId: 'b' })
  assert.deepEqual(one.map((x) => x.taskId), ['b', 'c', 'd'])
  assert.equal(one[0].isAggregate, true)
  const two = enqueueAggregate(one, { taskId: 'e' })
  assert.deepEqual(two.map((x) => x.taskId), ['b', 'e', 'c', 'd'], '먼저 줄 선 취합 뒤')
  assert.deepEqual(enqueueAggregate(two, { taskId: 'b' }).map((x) => x.taskId), ['e', 'b', 'c', 'd'], '같은 카드는 한 번만')
})

test("enqueue·moveToFront: '이 일 먼저'도 줄 선 취합은 앞지르지 않는다", () => {
  const q = enqueueAggregate([{ taskId: 'c' }], { taskId: 'b' })
  assert.deepEqual(enqueue(q, { taskId: 'x' }, true).map((x) => x.taskId), ['b', 'x', 'c'])
  assert.deepEqual(enqueue(q, { taskId: 'x' }, false).map((x) => x.taskId), ['b', 'c', 'x'])
  assert.deepEqual(moveToFront([...q, { taskId: 'k' }], (id) => id === 'k').map((x) => x.taskId), ['b', 'k', 'c'])
})

test('takeNext: 턴이 끝나면 맨 앞부터, 할 수 없게 된 취합은 버리고 다음 차례', () => {
  const q = [{ taskId: 'b', isAggregate: true }, { taskId: 'e', isAggregate: true }, { taskId: 'c' }]
  assert.deepEqual(takeNext(q, () => true), { next: q[0], rest: [q[1], q[2]] })
  assert.deepEqual(takeNext(q, (x) => x.taskId === 'e'), { next: q[1], rest: [q[2]] })
  assert.deepEqual(takeNext(q, () => false), { next: q[2], rest: [] }, '업무 카드는 그대로 맡긴다')
  assert.deepEqual(takeNext([{ taskId: 'b', isAggregate: true }], () => false), { next: undefined, rest: [] })
  assert.deepEqual(takeNext([], () => true), { next: undefined, rest: [] })
})

test('isAggregateLive: 그 리더의 진행 중 기획이 아직 취합 차례일 때만 (멈춤·그만둠·담당 바뀜·끝남은 아님)', () => {
  const plan = { status: 'approved', isAggregating: true } as TaskPlan
  const card = { status: 'doing' as const, assigneeId: 'L', plan }
  assert.equal(isAggregateLive(card, 'L'), true)
  assert.equal(isAggregateLive(card, 'M'), false)
  assert.equal(isAggregateLive({ ...card, plan: { ...plan, isPaused: true } }, 'L'), false)
  assert.equal(isAggregateLive({ ...card, plan: { ...plan, quitAt: 1 } }, 'L'), false)
  assert.equal(isAggregateLive({ ...card, plan: { ...plan, isAggregating: false } }, 'L'), false)
  assert.equal(isAggregateLive({ ...card, status: 'review' }, 'L'), false)
  assert.equal(isAggregateLive(undefined, 'L'), false)
})

test('isPausedPlan: 멈춤 표시, 또는 할 일 칸에 내려가 리더 대기열에 없는 승인된 맨 위 기획 — 진행 중·줄 섬·끝남·그만둠·승인 전·하위 카드는 아님', () => {
  const plan = { status: 'approved', isAggregating: true } as TaskPlan
  const card = { id: 'p', status: 'todo' as const, parentId: null, plan }
  assert.equal(isPausedPlan(card), true, '실제 사례: 할 일 · 취합 표시 · 멈춤 표시 없음')
  assert.equal(isPausedPlan({ ...card, plan: { ...plan, isAggregating: false } }), true)
  assert.equal(isPausedPlan(card, new Set(['p'])), false, '리더 대기열에 줄 섬')
  assert.equal(isPausedPlan({ ...card, status: 'doing' }), false, '진행 중')
  assert.equal(isPausedPlan({ ...card, status: 'doing', plan: { ...plan, isPaused: true } }), true, '멈춤 표시')
  assert.equal(isPausedPlan({ ...card, status: 'review' }), false)
  assert.equal(isPausedPlan({ ...card, status: 'done', plan: { ...plan, isPaused: true } }), false)
  assert.equal(isPausedPlan({ ...card, plan: { ...plan, quitAt: 1 } }), false, '그만둠')
  assert.equal(isPausedPlan({ ...card, plan: { ...plan, status: 'waiting' } }), false, '승인 전')
  assert.equal(isPausedPlan({ ...card, parentId: 'x' }), false, '하위 카드')
  assert.equal(isPausedPlan({ ...card, plan: undefined }), false)
  assert.equal(isPausedPlan(undefined), false)
})
