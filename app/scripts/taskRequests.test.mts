// 업무 요청 목록 순수 함수 (49절): 맨 위 업무 찾기·처음 요청·옛 카드 호환·반영 안 된 요청 수 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialRequestOf, makeRequest, normalizeRequests, parseRequests, requestCountsOf, topTaskId, unresolvedCountOf } from '../src/shared/taskRequests.ts'
import type { Task } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
const card = (p: Partial<Task> & { id: string }): Task =>
  ({ title: p.id, detail: '', status: 'todo', assigneeId: null, teamId: null, labId: null, result: '', createdAt: NOW - 1000, updatedAt: NOW - 1000, ...p }) as Task

test('맨 위 업무: parentId를 따라 올라가고, 고리·없는 부모에서 멈춘다', () => {
  const map = new Map([card({ id: 'p' }), card({ id: 'a', parentId: 'p' }), card({ id: 'b', parentId: 'a' }), card({ id: 'x', parentId: 'gone' }), card({ id: 'c1', parentId: 'c2' }), card({ id: 'c2', parentId: 'c1' })].map((t) => [t.id, t]))
  const get = (id: string) => map.get(id)
  assert.equal(topTaskId('b', get), 'p')
  assert.equal(topTaskId('p', get), 'p')
  assert.equal(topTaskId('x', get), 'x')
  assert.ok(['c1', 'c2'].includes(topTaskId('c1', get)))
  assert.equal(topTaskId('nope', get), 'nope')
})

test('처음 요청: 대화 지시 카드는 그 말·방·chatId, 보드 카드는 내용(없으면 제목)', () => {
  const chat = initialRequestOf(card({ id: 't', detail: '로그인 고쳐 줘', assigneeId: 'lee', fromChat: { room: null, chatId: 7 } }))
  assert.deepEqual(chat, { id: 't:initial', kind: 'initial', text: '로그인 고쳐 줘', at: NOW - 1000, chatId: 7, room: '', toStaffId: 'lee', state: 'doing' })
  const board = initialRequestOf(card({ id: 'b', title: '보드 일', room: 'dev' }))
  assert.equal(board.text, '보드 일')
  assert.equal(board.room, 'dev')
  assert.equal(board.chatId, undefined)
})

test('옛 카드 호환: 요청이 없는 맨 위 카드는 처음 요청 하나를 채운다 (하위·연습 카드는 그대로)', () => {
  assert.deepEqual(normalizeRequests(card({ id: 'old', detail: '옛 일' })).requests?.map((r) => [r.id, r.kind]), [['old:initial', 'initial']])
  assert.equal(normalizeRequests(card({ id: 'c', parentId: 'p' })).requests, undefined)
  assert.equal(normalizeRequests(card({ id: 'pr', isPractice: true })).requests, undefined)
  const kept = card({ id: 'k', requests: [makeRequest({ kind: 'add', text: 'x', at: 1, toStaffId: null }, 'r1')] })
  assert.deepEqual(normalizeRequests(kept).requests?.map((r) => r.id), ['r1'])
})

test('완료 보고 노란 표시: 검토·완료 카드에 체크 안 된 추가·수정 요청 수 (처음 요청 제외), 진행 중이면 없음', () => {
  const reqs = [
    { ...initialRequestOf(card({ id: 't' })) },
    makeRequest({ kind: 'add', text: 'a', at: 1, toStaffId: null }, 'a'),
    { ...makeRequest({ kind: 'change', text: 'b', at: 2, toStaffId: null }, 'b'), state: 'doing' as const },
    { ...makeRequest({ kind: 'add', text: 'c', at: 3, toStaffId: null }, 'c'), state: 'done' as const },
    { ...makeRequest({ kind: 'add', text: 'd', at: 4, toStaffId: null }, 'd'), state: 'skipped' as const },
  ]
  assert.equal(unresolvedCountOf({ requests: reqs }), 2)
  assert.deepEqual(requestCountsOf({ requests: reqs }), { add: 3, change: 1, unresolved: 2 })
  assert.equal(normalizeRequests(card({ id: 't', status: 'doing', requests: reqs })).unresolvedRequests, undefined)
  assert.equal(normalizeRequests(card({ id: 't', status: 'review', requests: reqs })).unresolvedRequests, 2)
  assert.equal(normalizeRequests(card({ id: 't', status: 'done', requests: reqs })).unresolvedRequests, 2)
  // 다 체크하면 지운다
  const checked = reqs.map((r) => ({ ...r, state: 'done' as const }))
  assert.equal('unresolvedRequests' in normalizeRequests(card({ id: 't', status: 'done', requests: checked, unresolvedRequests: 2 })), false)
})

test('저장된 요청 읽기: 모양이 안 맞는 줄은 버리고 빈 값은 채운다', () => {
  const list = parseRequests([
    { id: 'a', kind: 'add', text: 'x', at: 1, state: 'todo', toStaffId: 's', chatId: 3, room: '', note: '메모', checkedAt: 9 },
    { id: 'b', kind: 'weird', text: 'x', at: 1, state: 'todo' },
    { id: 'c', kind: 'change', text: 'y', at: 2, state: 'done' },
    null,
    'bad',
  ])
  assert.deepEqual(list, [
    { id: 'a', kind: 'add', text: 'x', at: 1, chatId: 3, room: '', toStaffId: 's', state: 'todo', note: '메모', checkedAt: 9 },
    { id: 'c', kind: 'change', text: 'y', at: 2, toStaffId: null, state: 'done' },
  ])
  assert.deepEqual(parseRequests(null), [])
  assert.deepEqual(parseRequests({}), [])
})

test('저장 후 다시 읽기: 다시 연 요청의 원래 상태(reopenedFrom)는 검토·완료만 남긴다', () => {
  const base = { kind: 'add', text: 'x', at: 1, state: 'todo', toStaffId: null }
  const saved = JSON.parse(JSON.stringify([
    { ...base, id: 'r', reopenedFrom: 'review' },
    { ...base, id: 'd', reopenedFrom: 'done' },
    { ...base, id: 'w', reopenedFrom: 'doing' },
    { ...base, id: 'n' },
  ]))
  assert.deepEqual(parseRequests(saved).map((r) => r.reopenedFrom), ['review', 'done', undefined, undefined])
  assert.equal('reopenedFrom' in parseRequests(saved)[2], false)
})

test('끝난 카드의 처음 요청은 반영됨 — 확인 대기·진행 중·그만둔 카드는 그대로', () => {
  const base = { id: 't', title: '제목', detail: '', createdAt: 1, assigneeId: 's', result: '', plan: null } as unknown as Task
  const initial = (over: Partial<Task>) => normalizeRequests({ ...base, ...over }).requests![0].state
  const stored = { requests: [initialRequestOf({ ...base, status: 'doing' })] }
  assert.equal(initial({ status: 'done', ...stored }), 'done')
  assert.equal(initial({ status: 'done' }), 'done')
  assert.equal(initial({ status: 'review', ...stored }), 'doing')
  assert.equal(initial({ status: 'doing' }), 'doing')
  assert.equal(initial({ status: 'done', plan: { quitAt: 2 } as Task['plan'], ...stored }), 'doing')
})
