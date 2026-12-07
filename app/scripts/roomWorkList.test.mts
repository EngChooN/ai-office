// 대화방 '이 방의 업무' 목록: 지금 업무·지난 업무(끝난 날별, 30일 안) — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isStaleItem, PAST_MS, roomWorkList, taskEndedAt } from '../src/shared/roomWork.ts'
import type { Task, TaskRequest } from '../src/shared/types.ts'
import officeMsg from '../src/shared/i18n/dict/officeMsg.ts'

// 날 묶음이 시간대에 흔들리지 않게 로컬 정오를 기준으로
const NOW = new Date(2027, 0, 20, 12, 0, 0).getTime()
const DAY = 24 * 60 * 60 * 1000
const card = (p: Partial<Task> & { id: string }): Task =>
  ({ title: p.id, detail: '', status: 'todo', assigneeId: null, teamId: null, labId: null, result: '', createdAt: NOW - 1000, updatedAt: NOW - 1000, ...p }) as Task
const plan = (p: Partial<NonNullable<Task['plan']>> = {}): NonNullable<Task['plan']> => ({ spec: '', subtasks: [], status: 'waiting', feedback: '', isAggregating: false, proposedAt: NOW, ...p })
const noLab = () => undefined
const req = (kind: TaskRequest['kind'], state: TaskRequest['state']): TaskRequest => ({ id: `${kind}-${state}-${Math.random()}`, kind, text: 'x', at: NOW, toStaffId: null, state })

test('방 구분·연습 제외·하위 카드 제외, 방 값 없음·\'\'은 전체 방', () => {
  const tasks = [
    card({ id: 'a', room: 'dev', status: 'doing' }),
    card({ id: 'b', fromChat: { room: 'design', chatId: 1 }, status: 'doing' }),
    card({ id: 'c', room: 'dev', status: 'doing', isPractice: true }),
    card({ id: 'p', room: 'dev', status: 'doing', plan: plan({ status: 'approved', childIds: ['k'] }) }),
    card({ id: 'k', parentId: 'p', status: 'doing' }),
    card({ id: 'g', room: '', status: 'doing' }),
    // 방이 정해지지 않은 카드(담당 소속 방)는 어느 방에도 안 든다 (roomWork와 같다)
    card({ id: 'n', status: 'doing' }),
  ]
  assert.deepEqual(roomWorkList('dev', tasks, noLab, NOW).current.map((x) => x.taskId).sort(), ['a', 'p'])
  assert.deepEqual(roomWorkList(null, tasks, noLab, NOW).current.map((x) => x.taskId), ['g'])
  assert.deepEqual(roomWorkList('', tasks, noLab, NOW).current.map((x) => x.taskId), ['g'])
})

test('기획/대화 kind, 대화 카드 chatId', () => {
  const l = roomWorkList('dev', [card({ id: 'p', room: 'dev', plan: plan() }), card({ id: 'c', fromChat: { room: 'dev', chatId: 7 }, updatedAt: NOW })], noLab, NOW)
  assert.deepEqual(l.current.map((x) => [x.taskId, x.kind, x.chatId]), [['c', 'chat', 7], ['p', 'plan', undefined]])
})

test('current: 열린 카드 전부 updatedAt 최근 순, 상태는 taskRowState', () => {
  const tasks = [
    card({ id: 'a', room: 'dev', status: 'todo', updatedAt: NOW - 3000 }),
    card({ id: 'b', room: 'dev', status: 'doing', updatedAt: NOW - 1000 }),
    card({ id: 'c', room: 'dev', status: 'review', updatedAt: NOW - 2000 }),
  ]
  const l = roomWorkList('dev', tasks, noLab, NOW)
  assert.deepEqual(l.current.map((x) => [x.taskId, x.state]), [['b', 'working'], ['c', 'review'], ['a', 'queued']])
  assert.equal(l.current[0].endedAt, undefined)
  assert.deepEqual(l.past, [])
})

test('past 30일 경계: 29일 전은 들어가고 31일 전은 olderCount', () => {
  const tasks = [card({ id: 'in', room: 'dev', status: 'done', updatedAt: NOW - 29 * DAY }), card({ id: 'out', room: 'dev', status: 'done', updatedAt: NOW - 31 * DAY })]
  const l = roomWorkList('dev', tasks, noLab, NOW)
  assert.deepEqual(l.past.flatMap((g) => g.items.map((x) => x.taskId)), ['in'])
  assert.equal(l.olderCount, 1)
  assert.equal(PAST_MS, 30 * DAY)
})

test('날 묶음: 최근 날 먼저, 묶음 안은 끝난 시각 최근 순, day 키·dayStart', () => {
  const tasks = [
    card({ id: 'a', room: 'dev', status: 'done', updatedAt: NOW - 2 * 3600_000 }),
    card({ id: 'b', room: 'dev', status: 'done', updatedAt: NOW - 1 * 3600_000 }),
    card({ id: 'c', room: 'dev', status: 'done', updatedAt: NOW - DAY }),
    card({ id: 'd', room: 'dev', status: 'done', updatedAt: NOW - 3 * DAY + 3600_000 }),
  ]
  const l = roomWorkList('dev', tasks, noLab, NOW)
  assert.deepEqual(l.past.map((g) => [g.day, g.items.map((x) => x.taskId)]), [['2027-01-20', ['b', 'a']], ['2027-01-19', ['c']], ['2027-01-17', ['d']]])
  assert.equal(l.past[0].dayStart, new Date(2027, 0, 20).getTime())
})

test('끝난 시각은 단계 기록의 마지막 done, 없으면 updatedAt', () => {
  const t = card({ id: 'a', room: 'dev', status: 'done', updatedAt: NOW - 1000, history: [{ state: 'done', at: NOW - 40 * DAY }, { state: 'working', at: NOW - 39 * DAY }, { state: 'done', at: NOW - 5 * DAY }, { state: 'review', at: NOW - 2000 }] })
  assert.equal(taskEndedAt(t), NOW - 5 * DAY)
  assert.equal(taskEndedAt({ updatedAt: 9 }), 9)
  const l = roomWorkList('dev', [t], noLab, NOW)
  assert.equal(l.past[0].items[0].endedAt, NOW - 5 * DAY)
  // 단계 기록이 오래됐으면 updatedAt이 최근이어도 olderCount
  const old = roomWorkList('dev', [{ ...t, history: [{ state: 'done' as const, at: NOW - 40 * DAY }] }], noLab, NOW)
  assert.deepEqual([old.past.length, old.olderCount], [0, 1])
})

test('그만둔 카드는 지난 업무에 state quit', () => {
  const t = card({ id: 'p', room: 'dev', status: 'done', result: officeMsg['officeMsg.planQuitResult'].ko, plan: plan({ status: 'approved', quitAt: NOW - 1000 }) })
  assert.equal(roomWorkList('dev', [t], noLab, NOW).past[0].items[0].state, 'quit')
})

test('sub: 하위 카드 완료 수/전체 (그만둔 하위는 완료 아님), childIds 없으면 subtasks 수', () => {
  const tasks = [
    card({ id: 'p', room: 'dev', status: 'doing', plan: plan({ status: 'approved', childIds: ['a', 'b', 'c'] }) }),
    card({ id: 'a', parentId: 'p', status: 'done' }),
    card({ id: 'b', parentId: 'p', status: 'done', result: officeMsg['officeMsg.planQuitChild'].ko }),
    card({ id: 'c', parentId: 'p', status: 'doing' }),
    card({ id: 'q', room: 'dev', status: 'todo', updatedAt: NOW - 5000, plan: plan({ subtasks: [{ title: 's1', detail: '', assigneeId: null, assigneeName: '' }, { title: 's2', detail: '', assigneeId: null, assigneeName: '' }] }) }),
    card({ id: 'chat', room: 'dev', status: 'doing', updatedAt: NOW - 9000 }),
  ]
  const l = roomWorkList('dev', tasks, noLab, NOW)
  assert.deepEqual(l.current.map((x) => [x.taskId, x.sub]), [['p', { done: 1, total: 3 }], ['q', { done: 0, total: 2 }], ['chat', undefined]])
})

test('요청 수: 추가·수정 (처음 요청 제외) · 반영 안 된 수', () => {
  const t = card({ id: 'a', room: 'dev', status: 'doing', requests: [req('initial', 'doing'), req('add', 'todo'), req('add', 'done'), req('change', 'doing'), req('change', 'skipped'), req('change', 'done')] })
  assert.deepEqual(roomWorkList('dev', [t], noLab, NOW).current[0].requests, { add: 2, change: 3, unresolved: 2 })
  assert.deepEqual(roomWorkList('dev', [card({ id: 'b', room: 'dev' })], noLab, NOW).current[0].requests, { add: 0, change: 0, unresolved: 0 })
})

test('pastAll: 30일 제한 없이 모두, olderCount 0', () => {
  const tasks = [card({ id: 'in', room: 'dev', status: 'done', updatedAt: NOW - 2 * DAY }), card({ id: 'out', room: 'dev', status: 'done', updatedAt: NOW - 60 * DAY })]
  const l = roomWorkList('dev', tasks, noLab, NOW, { pastAll: true })
  assert.deepEqual(l.past.flatMap((g) => g.items.map((x) => x.taskId)), ['in', 'out'])
  assert.equal(l.olderCount, 0)
})

test('오래 그대로(51절): 시작 전 업무만, 7일을 넘겨 손대지 않았을 때', () => {
  const tasks = [
    card({ id: 'old', room: 'dev', updatedAt: NOW - 8 * DAY }),
    card({ id: 'week', room: 'dev', updatedAt: NOW - 7 * DAY }),
    card({ id: 'fresh', room: 'dev', updatedAt: NOW - 2 * DAY }),
    card({ id: 'doing', room: 'dev', status: 'doing', updatedAt: NOW - 20 * DAY }),
    card({ id: 'failed', room: 'dev', failure: { reason: 'x', at: NOW - 20 * DAY }, updatedAt: NOW - 20 * DAY }),
  ]
  const l = roomWorkList('dev', tasks, noLab, NOW)
  assert.deepEqual(l.current.filter((x) => isStaleItem(x, NOW)).map((x) => x.taskId), ['old'])
})

test('그만둔 일반 카드(taskQuitResult 줄)는 지난 업무에 그만둠으로', () => {
  const quitLine = officeMsg['officeMsg.taskQuitResult'].ko
  const l = roomWorkList('dev', [card({ id: 'q', room: 'dev', status: 'done', result: `${quitLine}\n보고`, updatedAt: NOW - DAY })], noLab, NOW)
  assert.equal(l.current.length, 0)
  assert.equal(l.past[0].items[0].state, 'quit')
})
