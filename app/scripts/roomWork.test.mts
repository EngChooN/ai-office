// 대화방 '이 방의 업무'·진행 요약: 방의 지금 업무 고르기와 하위 업무 줄 상태 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RECENT_MS, roomWork, taskRowState } from '../src/shared/roomWork.ts'
import type { Task } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
const card = (p: Partial<Task> & { id: string }): Task =>
  ({ title: p.id, detail: '', status: 'todo', assigneeId: null, teamId: null, labId: null, result: '', createdAt: NOW - 1000, updatedAt: NOW - 1000, ...p }) as Task
const plan = (p: Partial<NonNullable<Task['plan']>> = {}): NonNullable<Task['plan']> => ({ spec: '', subtasks: [], status: 'waiting', feedback: '', isAggregating: false, proposedAt: NOW, ...p })
const noLab = () => undefined

test('줄 상태: 완료·실패·대표 답 기다림·검토·진행·시작 전', () => {
  assert.equal(taskRowState({ status: 'done' }), 'done')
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

test('방의 업무: 기획 카드가 없으면 끝나지 않은 일반 카드 한 장, 끝난 기획 카드는 최근 것만', () => {
  const open = card({ id: 'c', title: '배너', fromChat: { room: 'dev', chatId: 1 }, status: 'doing' })
  assert.deepEqual(roomWork('dev', [open], noLab, NOW)!.rows.map((r) => r.id), ['c'])
  const done = card({ id: 'p', fromChat: { room: 'dev', chatId: 1 }, status: 'done', plan: plan({ status: 'approved' }), updatedAt: NOW - 1000 })
  assert.equal(roomWork('dev', [done], noLab, NOW)?.taskId, 'p')
  assert.equal(roomWork('dev', [{ ...done, updatedAt: NOW - RECENT_MS - 1 }], noLab, NOW), null)
  assert.equal(roomWork('dev', [], noLab, NOW), null)
})

test('방의 업무: 하위 업무 카드의 방은 기획 카드를 따라가고, 랩 카드는 랩 방', () => {
  const lab = card({ id: 'L', labId: 'lab1', status: 'doing' })
  assert.equal(roomWork('lab:lab1', [lab], (id) => `lab:${id}`, NOW)?.taskId, 'L')
  assert.equal(roomWork('lab:lab1', [lab], noLab, NOW), null)
})
