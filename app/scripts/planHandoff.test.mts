// 계획 진행 규칙 (dev-reference 76절): 다음 할 일 고르기 · 다시 올린 기획의 하위 잇기 · 대기열 '이 일 먼저' · 결재 카드 순서 안내

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { approvedHandoffs, busyWorkOf, canSkipReview, isReviewSkippable, normalizeMarks, planGroups, planWarnings, enqueue, enqueueAggregate, handedOff, isAggregateLive, isPausedPlan, moveToFront, planStepOf, reusedChildren, takeNext, workFolderOf } from '../src/shared/planHandoff.ts'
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

// ── 동시 진행 · 검토 생략 ──
const P = { isParallel: true }
const S = { skipsReview: true }

test('planGroups: 표시 없으면 단계마다 한 묶음 · 동시 표시는 앞 단계에 붙고 첫 단계·3단계 초과는 무시', () => {
  assert.deepEqual(planGroups(undefined, 3), [[0], [1], [2]])
  assert.deepEqual(planGroups([{}, P, {}, P, P], 5), [[0, 1], [2, 3, 4]])
  assert.deepEqual(planGroups([P, P, P, P, {}], 5), [[0, 1, 2], [3], [4]])
  assert.deepEqual(planGroups([{}, P, P, P], 4), [[0, 1, 2], [3]])
})

test('planStepOf 표시 없음: 기존 결과와 똑같다 (subtasks가 있어도 표시가 없으면)', () => {
  const plan = { subtasks: [{}, {}] }
  assert.deepEqual(planStepOf(plan, [kid('a', 'todo'), kid('b', 'todo')]), { kind: 'assign', next: kid('a', 'todo') })
  assert.deepEqual(planStepOf(plan, [kid('a', 'review'), kid('b', 'todo')]), { kind: 'review', next: kid('b', 'todo'), done: kid('a', 'review') })
})

test('동시 진행: 첫 묶음은 한꺼번에 맡기고, 일부만 끝나면 기다리고, 다 끝나면 모은 결과로 리더 검토', () => {
  const plan = { subtasks: [{}, P, {}] }
  assert.deepEqual(planStepOf(plan, [kid('a', 'todo'), kid('b', 'todo', 'n'), kid('c', 'todo')]), { kind: 'assign', next: kid('a', 'todo'), also: [kid('b', 'todo', 'n')] })
  assert.deepEqual(planStepOf(plan, [kid('a', 'review'), kid('b', 'doing', 'n'), kid('c', 'todo')]), { kind: 'wait' })
  assert.deepEqual(planStepOf(plan, [kid('a', 'review'), kid('b', 'done', 'n'), kid('c', 'todo')]), {
    kind: 'review',
    next: kid('c', 'todo'),
    done: kid('b', 'done', 'n'),
    dones: [kid('a', 'review'), kid('b', 'done', 'n')],
  })
})

test('동시 진행: 리더가 넘기면 다음 묶음 전체를 맡김 · 묶음 안 담당 없는 단계는 기다리고 나머지만 맡김', () => {
  const plan = { subtasks: [{}, {}, P], handedOffIds: ['b', 'c'] }
  assert.deepEqual(planStepOf(plan, [kid('a', 'done'), kid('b', 'todo'), kid('c', 'todo', 'n')]), { kind: 'assign', next: kid('b', 'todo'), also: [kid('c', 'todo', 'n')] })
  assert.deepEqual(planStepOf(plan, [kid('a', 'done'), kid('b', 'todo'), kid('c', 'todo', null)]), { kind: 'assign', next: kid('b', 'todo') })
  assert.deepEqual(planStepOf({ subtasks: [{}, P] }, [kid('a', 'todo', null), kid('b', 'todo', null)]), { kind: 'wait' })
})

test('동시 진행: 같은 직원이어도 둘 다 맡김으로 나온다 (줄 서기는 enqueue가 맡음)', () => {
  assert.deepEqual(planStepOf({ subtasks: [{}, P] }, [kid('a', 'todo', 'm'), kid('b', 'todo', 'm')]), { kind: 'assign', next: kid('a', 'todo', 'm'), also: [kid('b', 'todo', 'm')] })
})

test('handedOff·approvedHandoffs: 묶음의 모든 단계를 넘긴 기록에 적는다', () => {
  const plan = { subtasks: [{}, {}, P], childIds: ['a', 'b', 'c'], handoffFor: 'b' } as unknown as TaskPlan
  assert.deepEqual(handedOff(plan, 'b').handedOffIds, ['b', 'c'])
  assert.deepEqual(approvedHandoffs({ subtasks: [{}, P, {}] }, [kid('a', 'todo'), kid('b', 'todo'), kid('c', 'todo')]), ['a', 'b'])
  assert.deepEqual(approvedHandoffs({ subtasks: [{}, P, {}] }, [kid('a', 'done'), kid('b', 'done'), kid('c', 'todo')]), ['c'], '다시 올린 기획은 첫 미완료 묶음')
})

test('검토 생략: 앞 묶음이 전부 생략 대상이면 리더 검토 없이 맡김(auto), 하나라도 아니면 리더 검토', () => {
  const kids = [kid('a', 'review'), kid('b', 'todo')]
  assert.deepEqual(planStepOf({ subtasks: [S, {}] }, kids, () => true), { kind: 'assign', next: kid('b', 'todo'), auto: true })
  assert.deepEqual(planStepOf({ subtasks: [S, {}] }, kids, () => false), { kind: 'review', next: kid('b', 'todo'), done: kid('a', 'review') })
  const two = [kid('a', 'review'), kid('b', 'done', 'n'), kid('c', 'todo')]
  assert.equal(planStepOf({ subtasks: [S, { ...P, ...S }, {}] }, two, (_d, i) => i === 0).kind, 'review', '묶음 중 하나만 생략 대상이면 리더 검토')
  assert.equal(planStepOf({ subtasks: [S, { ...P, ...S }, {}] }, two, () => true).kind, 'assign')
  // 리더가 이미 검토 중이면 생략 판정과 상관없이 기다림
  assert.deepEqual(planStepOf({ subtasks: [S, {}], handoffFor: 'b' }, kids, () => true), { kind: 'wait' })
})

test('canSkipReview: 리뷰·품질 확인·마지막 단계는 안 되고, 4개 언어 낱말도 거른다', () => {
  assert.equal(canSkipReview('문구 고치기', '프론트엔드 개발자', false), true)
  assert.equal(canSkipReview('문구 고치기', '프론트엔드 개발자', true), false)
  for (const title of ['코드 리뷰', '최종 검토', 'Code review', 'QA 확인', '품질 확인', '회귀 시험', 'Run tests', 'コードレビュー', '品質確認', '代码审查', '质量检查'])
    assert.equal(canSkipReview(title, '개발자', false), false, title)
  assert.equal(canSkipReview('구현', '코드 리뷰어', false), false)
  assert.equal(canSkipReview('구현', 'QA 엔지니어', false), false)
})

test('isReviewSkippable: 표시가 있어도 결과가 비었거나 다시 요청했거나 가르지 않은 요청이 있으면 검토', () => {
  assert.equal(isReviewSkippable(S, { result: '끝' }, false), true)
  assert.equal(isReviewSkippable(undefined, { result: '끝' }, false), false)
  assert.equal(isReviewSkippable(S, { result: '  ' }, false), false)
  assert.equal(isReviewSkippable(S, { result: '끝', reworkAt: 5 }, false), false)
  assert.equal(isReviewSkippable(S, { result: '끝' }, true), false)
})

test('normalizeMarks: 앱이 받지 않는 표시는 저장하지 않는다 (첫 단계·3단계 초과·리뷰·마지막·연습)', () => {
  const st = (title: string, marks = {}) => ({ title, assigneeId: 'x', ...marks })
  const out = normalizeMarks([st('설계', { ...P, ...S }), st('구현', { ...P, ...S }), st('문구', { ...P, ...S }), st('배너', P), st('코드 리뷰', S), st('마무리', S)], () => '')
  assert.deepEqual(out.map((o) => [o.title, o.isParallel ?? false, o.skipsReview ?? false]), [
    ['설계', false, true],
    ['구현', true, true],
    ['문구', true, true],
    ['배너', false, false],
    ['코드 리뷰', false, false],
    ['마무리', false, false],
  ])
  assert.deepEqual(normalizeMarks([st('가', S), st('나', P)], () => '', true), [st('가'), st('나')], '연습 기획은 모두 무시')
  assert.deepEqual(normalizeMarks([st('가'), st('나', S)].slice(0, 1), () => ''), [st('가')], '표시 없으면 그대로')
})

test('workFolderOf + planWarnings: 개인 폴더 없으면 프로젝트 폴더로 견준다', () => {
  const subs = [{ assigneeId: 'a', ...P }, { assigneeId: 'b', ...P }]
  const labs: Record<string, string[]> = { a: ['/lab'], b: ['/lab'] }
  const own: Record<string, string | null> = { a: null, b: null }
  const folderOf = (id: string | null) => workFolderOf(own[id ?? ''], labs[id ?? ''] ?? [], '/lab')
  assert.deepEqual(planWarnings(subs, folderOf).sameFolder, [[0, 1]], '개인 폴더 없음 + 프로젝트 폴더 같음 → 경고')
  own.b = '/mine'
  assert.deepEqual(planWarnings(subs, folderOf).sameFolder, [], '개인 폴더 다름 → 경고 없음')
  own.a = own.b = null
  labs.a = []
  labs.b = []
  assert.deepEqual(planWarnings(subs, folderOf).sameFolder, [], '둘 다 없음 → 경고 없음')
  assert.equal(workFolderOf(null, ['/x', '/lab'], '/lab'), '/lab', '카드 프로젝트가 소속에 있으면 그 폴더')
  assert.equal(workFolderOf(null, ['/x', '/y'], '/lab'), '/x', '없으면 첫 소속 프로젝트')
})

test('planWarnings: 같은 묶음 같은 직원 · 같은 폴더 경고, 폴더를 모르면 경고하지 않는다', () => {
  const subs = [{ assigneeId: 'a' }, { assigneeId: 'a', ...P }, { assigneeId: 'b', ...P }]
  const w = planWarnings(subs, (id) => (id === 'b' ? '/w' : id === 'a' ? '/w' : null))
  assert.deepEqual(w.sameStaff, [1])
  assert.deepEqual(w.sameFolder, [[0, 2], [1, 2]])
  assert.deepEqual(planWarnings(subs, () => null).sameFolder, [])
  assert.deepEqual(planWarnings([{ assigneeId: 'a' }, { assigneeId: 'a' }], () => '/w'), { sameStaff: [], sameFolder: [] }, '묶음이 다르면 경고 없음')
})
