// 담당 대기열에 줄 선 카드(staff.queuedTaskIds)는 데이터가 doing·working이라도 화면에 '순서 기다림'(waitTurn)으로 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { badgeOf, cardActions, groupBoard, subKind, sortSubtasks, subtaskStats, workSummary } from '../src/renderer/features/work/boardModel.ts'
import { roomWork, roomWorkList, taskRowState } from '../src/shared/roomWork.ts'
import { isWaitingTurn, queuedIdSet } from '../src/shared/todayQueue.ts'
import type { Staff, Task } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
const card = (p: Partial<Task> & { id: string }): Task =>
  ({ title: p.id, detail: '', status: 'todo', assigneeId: null, teamId: null, labId: null, result: '', createdAt: NOW - 1000, updatedAt: NOW - 1000, ...p }) as Task
const working = { state: 'working' as const, waitingSince: null, reviewCommit: null }
const plan = (p: Partial<NonNullable<Task['plan']>> = {}): NonNullable<Task['plan']> => ({ spec: '', subtasks: [], status: 'approved', feedback: '', isAggregating: false, proposedAt: NOW, ...p })
const noLab = () => undefined

const staff = [{ id: 'kim', queuedTaskIds: ['q1', 'q2'] }, { id: 'lee' }, { id: 'park', queuedTaskIds: ['p'] }] as Pick<Staff, 'id' | 'queuedTaskIds'>[]
const queued = queuedIdSet(staff)

const doingNow = card({ id: 'a', status: 'doing', assigneeId: 'kim', work: working })
const inLine = card({ id: 'q1', status: 'doing', assigneeId: 'kim', work: working })

test('queuedIdSet·isWaitingTurn: 직원 대기열 id를 모으고, 진행 중 칸이면서 줄 선 카드만 참', () => {
  assert.deepEqual([...queued].sort(), ['p', 'q1', 'q2'])
  assert.equal(isWaitingTurn(inLine, queued), true)
  assert.equal(isWaitingTurn(doingNow, queued), false)
  assert.equal(isWaitingTurn({ id: 'q2', status: 'todo' }, queued), false)
  assert.equal(isWaitingTurn(inLine, undefined), false)
})

test('업무 보드 배지: 줄 선 카드는 waitTurn, 줄 안 선 진행 중 카드는 working, 기획 부모는 원래대로', () => {
  assert.equal(badgeOf(inLine, NOW, queued), 'waitTurn')
  assert.equal(badgeOf(doingNow, NOW, queued), 'working')
  // queued를 안 넘기면 예전처럼
  assert.equal(badgeOf(inLine, NOW), 'working')
  const parent = card({ id: 'p', status: 'doing', assigneeId: 'park', work: working, plan: plan({ childIds: ['c'] }) })
  assert.equal(badgeOf(parent, NOW, queued), 'working')
  // 다시 요청한 카드가 줄 서면 '대기 · 다시 요청함'
  assert.equal(badgeOf({ ...inLine, reworkAt: NOW - 500 }, NOW, queued), 'reworked')
})

test('카드 버튼: 줄 선 카드는 멈추기만, 하는 중 카드는 대화·멈추기', () => {
  const o = { hasChat: true, runChecking: false, hasRun: false }
  assert.deepEqual(cardActions(inLine, o, queued), ['stop'])
  assert.deepEqual(cardActions(doingNow, o, queued), ['chat', 'stop'])
})

test('보드 묶음·설명 줄: 순서 기다림은 진행 중 수에 안 들고 진행 중 카드 뒤로', () => {
  assert.deepEqual(workSummary([inLine, doingNow], queued), { doing: 1, waiting: 1, held: 0, failed: 0 })
  const later = { ...inLine, updatedAt: NOW }
  assert.deepEqual(groupBoard([later, doingNow], queued).work.map((x) => x.id), ['a', 'q1'])
})

test('하위 업무: 줄 선 하위는 waitTurn, 필터 수는 할 일 칸으로 센다', () => {
  assert.equal(subKind(inLine, queued), 'waitTurn')
  assert.equal(subKind(doingNow, queued), 'working')
  assert.equal(subKind(inLine), 'working')
  assert.deepEqual(subtaskStats([inLine, doingNow], queued), { all: 2, failed: 0, working: 1, todo: 1, review: 0, done: 0, quit: 0 })
  assert.deepEqual(sortSubtasks([inLine, doingNow], queued).map((x) => x.id), ['a', 'q1'])
})

test('대화방 줄 상태: 줄 선 카드는 waitTurn, 줄 안 선 진행 중 카드는 working', () => {
  assert.equal(taskRowState(inLine, queued), 'waitTurn')
  assert.equal(taskRowState(doingNow, queued), 'working')
  assert.equal(taskRowState(inLine), 'working')
  // 실패·대표 답 기다림이 앞선다
  assert.equal(taskRowState({ ...inLine, work: { state: 'awaitingUser', waitingSince: 1, reviewCommit: null } }, queued), 'waiting')
})

test('이 방의 업무: 기획 하위 줄과 목록 줄에 순서 기다림, 기획 부모 카드는 원래대로', () => {
  const tasks = [
    card({ id: 'p', title: '기획', assigneeId: 'park', status: 'doing', fromChat: { room: 'dev', chatId: 1 }, plan: plan({ childIds: ['a', 'q1'] }) }),
    { ...doingNow, parentId: 'p' },
    { ...inLine, parentId: 'p' },
    card({ id: 'q2', status: 'doing', assigneeId: 'kim', work: working, fromChat: { room: 'dev', chatId: 2 } }),
  ]
  const w = roomWork('dev', tasks, noLab, NOW, new Set(), queued)!
  assert.deepEqual(w.rows.filter((r) => !r.isReport).map((r) => [r.id, r.state]), [['a', 'working'], ['q1', 'waitTurn']])
  assert.equal(w.counts.waitTurn, 1)
  assert.equal(w.counts.working, 1)
  const list = roomWorkList('dev', tasks, noLab, NOW, { queued })
  const byId = Object.fromEntries(list.current.map((x) => [x.taskId, x.state]))
  assert.equal(byId.p, 'working')
  assert.equal(byId.q2, 'waitTurn')
  // queued 없이 부르면 예전처럼
  assert.equal(roomWorkList('dev', tasks, noLab, NOW).current.find((x) => x.taskId === 'q2')?.state, 'working')
})
