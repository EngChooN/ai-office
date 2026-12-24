// 대화방 '이 방의 업무'·진행 요약: 방의 지금 업무 고르기와 하위 업무 줄 상태 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RECENT_MS, roomWork, taskRowState } from '../src/shared/roomWork.ts'
import type { Task } from '../src/shared/types.ts'
import officeMsg from '../src/shared/i18n/dict/officeMsg.ts'

const NOW = 1_800_000_000_000
const card = (p: Partial<Task> & { id: string }): Task =>
  ({ title: p.id, detail: '', status: 'todo', assigneeId: null, teamId: null, labId: null, result: '', createdAt: NOW - 1000, updatedAt: NOW - 1000, ...p }) as Task
const plan = (p: Partial<NonNullable<Task['plan']>> = {}): NonNullable<Task['plan']> => ({ spec: '', subtasks: [], status: 'waiting', feedback: '', isAggregating: false, proposedAt: NOW, ...p })
const noLab = () => undefined

test('줄 상태: 완료·실패·대표 답 기다림·검토·진행·시작 전', () => {
  assert.equal(taskRowState({ status: 'done' }), 'done')
  assert.equal(taskRowState({ status: 'done', result: officeMsg['officeMsg.planQuitChild'].en }), 'quit')
  assert.equal(taskRowState({ status: 'todo', failure: { at: 1, reason: 'x' } }), 'failed')
  assert.equal(taskRowState({ status: 'doing', work: { state: 'awaitingUser', waitingSince: 1, reviewCommit: null } }), 'waiting')
  assert.equal(taskRowState({ status: 'review' }), 'review')
  assert.equal(taskRowState({ status: 'doing' }), 'working')
  assert.equal(taskRowState({ status: 'todo' }), 'queued')
})

test('방의 업무: 이 방에서 시작된 끝나지 않은 기획 카드 → 하위 카드 줄 + 리더 종합 보고 줄', () => {
  const tasks = [
    card({ id: 'p', title: '결제 화면 개선', assigneeId: 'lead', status: 'doing', fromChat: { room: 'dev', chatId: 1 }, plan: plan({ status: 'approved', childIds: ['a', 'b'] }) }),
    card({ id: 'a', title: '시안', parentId: 'p', assigneeId: 'chae', status: 'done' }),
    card({ id: 'b', title: '검수', parentId: 'p', assigneeId: 'pyo', status: 'doing', work: { state: 'awaitingUser', waitingSince: 1, reviewCommit: null } }),
    // 다른 방 카드·연습 카드는 보지 않는다
    card({ id: 'x', fromChat: { room: 'design', chatId: 2 }, status: 'doing', updatedAt: NOW }),
    card({ id: 'y', fromChat: { room: 'dev', chatId: 3 }, status: 'doing', isPractice: true, updatedAt: NOW }),
  ]
  const w = roomWork('dev', tasks, noLab, NOW)!
  assert.equal(w.taskId, 'p')
  assert.equal(w.planStatus, 'approved')
  assert.deepEqual(w.rows.map((r) => [r.id, r.state]), [['a', 'done'], ['b', 'waiting'], ['p:report', 'queued']])
  assert.equal(w.rows[2].isReport, true)
  assert.equal(w.rows[2].assigneeId, 'lead')
  assert.equal(w.counts.waiting, 1)
  assert.equal(w.counts.done, 1)
})

test('방의 업무: 승인 전 기획안은 기획안 단계로 줄을 만든다 (승인 뒤 시작)', () => {
  const tasks = [card({ id: 'p', fromChat: { room: null, chatId: 1 }, plan: plan({ subtasks: [{ title: '분류', detail: '', assigneeId: 'ryu', assigneeName: '류데이터' }] as never }) })]
  const w = roomWork(null, tasks, noLab, NOW)!
  assert.deepEqual(w.rows.map((r) => [r.title, r.state, r.assigneeName]), [['분류', 'planned', '류데이터'], ['', 'planned', undefined]])
})

test('방의 업무: 대화 지시 카드(기획 없음)만 열려 있으면 칸에 안 뜸 — 끝난 기획 카드는 최근 것만 (대표 결정 12-05)', () => {
  const open = card({ id: 'c', title: '이 업무 뭐야?', fromChat: { room: 'dev', chatId: 1 }, status: 'doing', assigneeId: 'lead' })
  assert.equal(roomWork('dev', [open], noLab, NOW), null)
  assert.equal(roomWork('dev', [{ ...open, failure: { at: 1, reason: 'x' }, status: 'todo' }], noLab, NOW), null, '멈춘 대화 카드도 보드에서만')
  const done = card({ id: 'p', fromChat: { room: 'dev', chatId: 1 }, status: 'done', plan: plan({ status: 'approved' }), updatedAt: NOW - 1000 })
  assert.equal(roomWork('dev', [done], noLab, NOW)?.taskId, 'p')
  assert.equal(roomWork('dev', [{ ...done, updatedAt: NOW - RECENT_MS - 1 }], noLab, NOW), null)
  assert.equal(roomWork('dev', [], noLab, NOW), null)
})

test('방의 업무: 열린 기획과 대화 지시 카드가 같이 있으면 (대화 카드가 더 최근이어도) 기획만, 기획이 끝나 오래됐으면 대화 카드가 있어도 비움', () => {
  const chatCard = card({ id: 'q', title: '질문', fromChat: { room: 'dev', chatId: 9 }, status: 'doing', assigneeId: 'lead', updatedAt: NOW })
  const planCard = card({ id: 'p', title: '3단계', fromChat: { room: 'dev', chatId: 1 }, status: 'doing', assigneeId: 'lead', updatedAt: NOW - 5000, plan: plan({ status: 'approved' }) })
  assert.equal(roomWork('dev', [chatCard, planCard], noLab, NOW)?.taskId, 'p')
  const old = { ...planCard, status: 'done' as const, updatedAt: NOW - RECENT_MS - 1 }
  assert.equal(roomWork('dev', [chatCard, old], noLab, NOW), null)
  // 최근 끝난 기획은 그대로 보여 준다 (대화 카드가 열려 있어도)
  assert.equal(roomWork('dev', [chatCard, { ...old, updatedAt: NOW - 1000 }], noLab, NOW)?.taskId, 'p')
})

test('방의 업무: 하위 업무 카드의 방은 기획 카드를 따라가고, 랩 카드는 랩 방', () => {
  const lab = card({ id: 'L', labId: 'lab1', status: 'doing', plan: plan({ status: 'approved' }) })
  assert.equal(roomWork('lab:lab1', [lab], (id) => `lab:${id}`, NOW)?.taskId, 'L')
  assert.equal(roomWork('lab:lab1', [lab], noLab, NOW), null)
})

// 멈춘 일 손쓰기 버튼 (12-05 대표 요청): 멈춘 기획 → 이어서 진행, 멈춤 줄 → 다시 시도, 걸린 시작 전 → 지금 시작
const fail = { at: 1, reason: 'You have hit your session limit' }
const planCards = (over: { p?: Partial<Task>; plan?: Partial<NonNullable<Task['plan']>>; a?: Partial<Task>; b?: Partial<Task>; c?: Partial<Task> } = {}) => [
  card({ id: 'p', title: '3단계', assigneeId: 'lead', status: 'doing', fromChat: { room: 'dev', chatId: 1 }, ...over.p, plan: plan({ status: 'approved', childIds: ['a', 'b', 'c'], ...over.plan }) }),
  card({ id: 'a', parentId: 'p', assigneeId: 'kim', status: 'done', ...over.a }),
  card({ id: 'b', parentId: 'p', assigneeId: 'park', status: 'todo', ...over.b }),
  card({ id: 'c', parentId: 'p', assigneeId: 'han', status: 'todo', ...over.c }),
]
const actions = (w: ReturnType<typeof roomWork>) => w!.rows.map((r) => [r.id, r.action ?? null])

test('멈춘 기획: 맨 위 안내(첫 멈춤 까닭) + 이어서 진행 — 멈춤 줄엔 따로 다시 시도를 두지 않는다 (12-05 B안, 안내의 [이어서 진행]과 겹침)', () => {
  const w = roomWork('dev', planCards({ plan: { isPaused: true }, b: { failure: fail } }), noLab, NOW)!
  assert.deepEqual(w.paused, { reason: fail.reason, action: { kind: 'resumePlan', planId: 'p' } })
  assert.deepEqual(actions(w), [['a', null], ['b', null], ['c', null], ['p:report', null]])
  assert.equal(w.canStop, false, '멈춘 기획엔 [멈추기] 대신 안내의 [이어서 진행]·[그만두기]')
})

test('멈춤 표시 없이 할 일 칸에 남은 기획도 멈춘 기획 — 리더 대기열에 줄 서 있으면 아님 (두 번 맡김 방지)', () => {
  const tasks = planCards({ p: { status: 'todo' }, plan: { isAggregating: true }, a: { status: 'done' }, b: { status: 'done' }, c: { status: 'done' } })
  assert.deepEqual(roomWork('dev', tasks, noLab, NOW)!.paused, { action: { kind: 'resumePlan', planId: 'p' } })
  assert.equal(roomWork('dev', tasks, noLab, NOW, new Set(), new Set(['p']))!.paused, undefined)
})

// [멈추기]·[그만두기]·[업무 개요] (12-05 대표 결정)
test('[멈추기]: 승인된 기획이 진행 중이고 안 멈췄을 때만 — 승인 전·확인 대기·완료엔 없음', () => {
  assert.equal(roomWork('dev', planCards(), noLab, NOW)!.canStop, true)
  assert.equal(roomWork('dev', planCards({ plan: { isAggregating: true }, b: { status: 'done' }, c: { status: 'done' } }), noLab, NOW)!.canStop, true, '취합 중에도 멈출 수 있다')
  assert.equal(roomWork('dev', planCards({ plan: { status: 'waiting' } }), noLab, NOW)!.canStop, false)
  assert.equal(roomWork('dev', planCards({ p: { status: 'review' } }), noLab, NOW)!.canStop, false)
  assert.equal(roomWork('dev', planCards({ p: { status: 'done' } }), noLab, NOW)!.canStop, false)
})

// '그만둠' 표시 (12-06 대표 결정): 그만둔 기획도 최근 끝난 기획으로 띄우되 회색 '그만둠' — 진행하지 못한 하위만 그만둠, 보고까지 낸 하위는 완료
const QUIT_CHILD = officeMsg['officeMsg.planQuitChild'].ko
const quitCards = (over: Parameters<typeof planCards>[0] = {}) =>
  planCards({ p: { status: 'done', updatedAt: NOW - 1000, result: officeMsg['officeMsg.planQuitResult'].ko }, plan: { quitAt: NOW - 1000 }, b: { status: 'done', result: '보고: 다 했어요' }, c: { status: 'done', result: QUIT_CHILD }, ...over })

test('[그만두기]로 닫은 기획: 최근 끝난 기획으로 뜨고 머리·종합 보고 줄은 그만둠, 진행 못 한 하위만 그만둠', () => {
  const w = roomWork('dev', quitCards(), noLab, NOW)!
  assert.equal(w.isQuit, true)
  assert.deepEqual(w.rows.map((r) => [r.id, r.state]), [['a', 'done'], ['b', 'done'], ['c', 'quit'], ['p:report', 'quit']])
  assert.equal(w.counts.done, 2)
  assert.equal(w.counts.quit, 2)
  assert.deepEqual([w.overview.done, w.overview.total, w.overview.quit], [2, 3, 1], '진행 수: 완료에 그만둠은 넣지 않고 따로')
  assert.equal(w.canStop, false)
  assert.equal(w.paused, undefined)
})

test('그만둔 기획보다 열린 기획이 먼저, 그만둔 기획도 3일 지나면 안 뜬다', () => {
  const open = card({ id: 'q', room: 'dev', status: 'doing', updatedAt: NOW - 5000, plan: plan({ status: 'approved' }) })
  assert.equal(roomWork('dev', [...quitCards(), open], noLab, NOW)!.taskId, 'q')
  assert.equal(roomWork('dev', quitCards({ p: { status: 'done', updatedAt: NOW - RECENT_MS - 1 } }), noLab, NOW), null)
  assert.equal(roomWork('dev', planCards({ p: { status: 'done' } }), noLab, NOW)!.isQuit, false, '그냥 끝난 기획은 그만둠이 아니다')
})

test('[업무 개요]: 리더가 적은 개요 + 승인하며 남긴 말 + 요청 메시지·시각 + 하위 업무 진행 수 (종합 보고 줄은 빼고)', () => {
  const w = roomWork('dev', planCards({ p: { createdAt: NOW - 9000 }, plan: { feedback: '모니터는 빼고', overview: { summary: '움직임 4가지', why: '지도만 봐도 보이게', decided: '서류 전달 포함' } } }), noLab, NOW)!
  assert.deepEqual(w.overview, { summary: '움직임 4가지', why: '지도만 봐도 보이게', decided: ['서류 전달 포함', '모니터는 빼고'], requestedAt: NOW - 9000, requestChat: { room: 'dev', chatId: 1 }, done: 1, total: 3, quit: 0 })
})

test('[업무 개요]: 개요 없이 올린 옛 기획은 있는 것만 (요약·까닭 없음), 다시 기획 중 피드백은 대표가 정한 것이 아니다', () => {
  const old = roomWork('dev', planCards({ p: { fromChat: undefined, room: 'dev' } }), noLab, NOW)!
  assert.deepEqual(old.overview, { decided: [], requestedAt: NOW - 1000, done: 1, total: 3, quit: 0 })
  const revise = roomWork('dev', [card({ id: 'p', room: 'dev', status: 'doing', plan: plan({ status: 'revise', feedback: '다시 해 주세요', subtasks: [{ title: 's', detail: '', assigneeId: null, assigneeName: '' }] }) })], noLab, NOW)!
  assert.deepEqual(revise.overview.decided, [])
  assert.equal(revise.overview.total, 1)
})

test('멈춘 기획: 까닭이 없으면 reason 없음, 담당 리더가 없으면(퇴사 인계 대기) 담당 정하기', () => {
  const w = roomWork('dev', planCards({ p: { assigneeId: null }, plan: { isPaused: true } }), noLab, NOW)!
  assert.deepEqual(w.paused, { action: { kind: 'pickAssignee', taskId: 'p' } })
})

test('멈춘 기획의 멈춤 줄인데 담당이 없으면 담당 정하기', () => {
  const w = roomWork('dev', planCards({ plan: { isPaused: true }, b: { failure: fail, assigneeId: null } }), noLab, NOW)!
  assert.deepEqual(w.rows[1].action, { kind: 'pickAssignee', taskId: 'b' })
})

test('기획이 안 멈췄는데 멈춤 줄: 같은 담당에게 다시 시도 (업무 보드와 같은 길)', () => {
  const w = roomWork('dev', planCards({ b: { failure: fail } }), noLab, NOW)!
  assert.equal(w.paused, undefined)
  assert.deepEqual(w.rows[1].action, { kind: 'retry', taskId: 'b', staffId: 'park' })
})

test('한도 보류로 걸린 다음 차례만 지금 시작, 담당 없는 다음 차례는 담당 정하기 — 그 뒤 줄엔 버튼 없음', () => {
  const held = roomWork('dev', planCards(), noLab, NOW, new Set(['b']))!
  assert.deepEqual(actions(held), [['a', null], ['b', { kind: 'releaseHold', itemId: 'b' }], ['c', null], ['p:report', null]])
  const noOne = roomWork('dev', planCards({ b: { assigneeId: null } }), noLab, NOW)!
  assert.deepEqual(noOne.rows[1].action, { kind: 'pickAssignee', taskId: 'b' })
  // 보류도 아니고 담당도 있으면 곧 시작될 차례 — 버튼 없음
  assert.equal(roomWork('dev', planCards(), noLab, NOW)!.rows[1].action, undefined)
})

test('진행 중·끝난 일엔 버튼 없음: 앞 일이 진행/검토 중, 취합 중, 기획 완료', () => {
  const working = roomWork('dev', planCards({ b: { status: 'doing' } }), noLab, NOW, new Set(['c']))!
  assert.deepEqual(actions(working).filter(([, a]) => a), [])
  // 검토로 간 하위는 끝난 것으로 보고 다음 차례로
  const review = roomWork('dev', planCards({ b: { status: 'review' } }), noLab, NOW, new Set(['c']))!
  assert.deepEqual(review.rows[2].action, { kind: 'releaseHold', itemId: 'c' })
  const aggregating = roomWork('dev', planCards({ plan: { isAggregating: true }, b: { status: 'done' }, c: { status: 'done' } }), noLab, NOW)!
  assert.deepEqual(actions(aggregating).filter(([, a]) => a), [])
  const done = roomWork('dev', planCards({ p: { status: 'done', updatedAt: NOW - 1000 }, plan: { isPaused: true } }), noLab, NOW)!
  assert.equal(done.paused, undefined)
})


// 종합 보고 줄 (12-05 대표 요청): 보고가 올라와 검토로 가도 isAggregating이 남아 '진행 중'으로 보이던 것
const finished = { a: { status: 'done' as const, updatedAt: NOW - 5000 }, b: { status: 'done' as const, updatedAt: NOW - 3000 }, c: { status: 'done' as const, updatedAt: NOW - 4000 } }
const reportRow = (w: ReturnType<typeof roomWork>) => w!.rows.find((r) => r.isReport)!

test('종합 보고: 취합 중(진행 중 카드)만 진행 중 — 버튼 없음', () => {
  const r = reportRow(roomWork('dev', planCards({ plan: { isAggregating: true }, ...finished }), noLab, NOW))
  assert.equal(r.state, 'working')
  assert.equal(r.review, undefined)
})

test('종합 보고: 보고가 올라와 검토 칸이면(취합 표시가 남아도) 확인 대기 + [보기]·[확인] 정보 — 카드에 적힌 마지막 보고 id, 찾기 시작은 하위가 마지막으로 바뀐 때', () => {
  const w = roomWork('dev', planCards({ p: { status: 'review' }, plan: { isAggregating: true, reportChatId: 42 }, ...finished }), noLab, NOW)!
  const r = reportRow(w)
  assert.equal(r.state, 'review')
  assert.deepEqual(r.review, { taskId: 'p', since: NOW - 3000 })
  assert.equal(w.reportChatId, 42)
  assert.equal(w.counts.working, 0)
  // 보고 id를 적기 전 데이터면 id 없이 (화면이 방 메시지에서 찾는다)
  assert.equal(roomWork('dev', planCards({ p: { status: 'review' }, plan: { isAggregating: true }, ...finished }), noLab, NOW)!.reportChatId, undefined)
})

test('종합 보고: 완료면 완료, 취합 표시만 남은 할 일 카드(멈춤·인계 대기)는 진행 중이 아님', () => {
  const doneWork = roomWork('dev', planCards({ p: { status: 'done', updatedAt: NOW - 1000 }, plan: { reportChatId: 42 }, ...finished }), noLab, NOW)!
  const done = reportRow(doneWork)
  assert.equal(done.state, 'done')
  assert.equal(done.review, undefined)
  assert.equal(doneWork.reportChatId, 42, '확인 뒤에도 같은 마지막 보고로 이동')
  const todo = reportRow(roomWork('dev', planCards({ p: { status: 'todo' }, plan: { isAggregating: true }, ...finished }), noLab, NOW))
  assert.equal(todo.state, 'queued')
})
