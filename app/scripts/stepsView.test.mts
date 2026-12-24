// 단계 카드 자리: 직원+일마다 최신 하나 · 끝난 카드는 마지막으로 바뀐 자리 · 진행 중은 맨 아래 (shared/stepsView.ts)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ChatMessage, LogEntry, Staff } from '../src/shared/types.ts'
import type { WorkSteps } from '../src/shared/workSteps.ts'
import { chatSteps, logSteps } from '../src/shared/stepsView.ts'
import { roomFeed, staffFeed } from '../src/shared/deskPet.ts'

const steps = (over: Partial<WorkSteps> = {}): WorkSteps => ({ items: [{ text: '하나', state: 'done' }, { text: '둘', state: 'doing' }], isLive: false, ...over })
const msg = (id: number, from: string, over: Partial<ChatMessage> = {}): ChatMessage => ({ id, ts: id * 10, from, text: `글 ${id}`, room: 'r', ...over })
const log = (id: number, over: Partial<LogEntry> = {}): LogEntry => ({ id, staffId: 'a', ts: id * 10, type: 'reply', text: `글 ${id}`, ...over })
const live = (id: string, chatId: number, workId: string, over: object = {}) => ({ id, liveSteps: { chatId, room: 'r', logId: chatId, taskId: workId, steps: steps({ isLive: true, workId, at: 999 }), ...over } }) as Pick<Staff, 'id' | 'liveSteps'>
const room = (rows: ChatMessage[], staff: Pick<Staff, 'id' | 'liveSteps'>[] = []) => chatSteps(rows, staff, { room: 'r' }, (m) => m, (m, ts) => ({ ...m, ts }), (m) => m.ts)
const ids = (list: readonly { id: number }[]) => list.map((x) => x.id)

test('같은 직원·같은 일은 최신 하나만, 다른 직원·다른 일은 그대로', () => {
  const rows = [msg(1, 'a', { steps: steps({ workId: 'w1' }) }), msg(2, 'b', { steps: steps({ workId: 'w1' }) }), msg(3, 'a', { steps: steps({ workId: 'w2' }) }), msg(4, 'a', { steps: steps({ workId: 'w1' }) })]
  assert.deepEqual(ids(room(rows).rows), [2, 3, 4])
})

test('끝난 카드는 마지막으로 바뀐 시각 자리로 옮기고 그 시각을 보인다', () => {
  const { rows } = room([msg(1, 'a', { steps: steps({ workId: 'w', at: 25 }) }), msg(2, 'me'), msg(3, 'a')])
  assert.deepEqual(rows.map((m) => [m.id, m.ts]), [[2, 20], [1, 25], [3, 30]])
})

test('진행 중이면 글 사이에서 빠지고 맨 아래에 — 카드를 올린 글을 아직 안 불러왔어도', () => {
  const r = room([msg(5, 'a', { steps: steps({ workId: 'w' }) }), msg(6, 'me')], [live('b', 2, 'x'), live('a', 5, 'w')])
  assert.deepEqual([ids(r.rows), ids(r.live)], [[6], [2, 5]])
})

test('다른 방에서 하는 일은 이 방 아래에 뜨지 않고, 업무 대화방에는 그 업무 것만', () => {
  assert.equal(room([], [live('a', 1, 'w', { room: 'other' })]).live.length, 0)
  const thread = (threadId: string) => chatSteps([] as ChatMessage[], [live('a', 1, 'sub')], { threadId, topOf: (x) => (x === 'sub' ? 'top' : x) }, (m) => m, (m) => m, (m) => m.ts).live.length
  assert.deepEqual([thread('top'), thread('else')], [1, 0])
})

test('어느 일인지 안 적힌 옛 카드: 멈춘 채 남았고 더 새 카드가 있으면 감추고, 다 끝난 카드는 둔다', () => {
  const done = steps({ items: [{ text: '하나', state: 'done' }] })
  // 12-23 실제 순서: 업무 표시 없는 멈춘 카드 → 업무 대화방용 새 카드
  assert.deepEqual(ids(room([msg(1, 'a', { steps: done }), msg(2, 'a', { steps: steps() }), msg(3, 'a', { taskId: 't', threadOnly: true, steps: steps() })]).rows), [1, 3])
  assert.deepEqual(ids(logSteps([log(1, { steps: done }), log(2, { steps: steps() }), log(3, { steps: steps() })], { id: 'a' }).rows), [1, 3])
})

test('정리할 것이 없으면 같은 목록을 그대로 돌려준다 (다시 그리지 않게)', () => {
  const rows = [msg(1, 'me'), msg(2, 'a', { steps: steps({ workId: 'w' }) })]
  assert.equal(room(rows).rows, rows)
})

test('바탕화면 비서의 직원 대화·대화방도 같은 규칙', () => {
  const staff = live('a', 1, 'w')
  const own = staffFeed([log(1, { type: 'tool', steps: steps({ workId: 'w' }) }), log(2)], '에이', 10, staff)
  assert.deepEqual(own.map((x) => x.key), ['log:2', 'log:1'])
  const shared = roomFeed([msg(1, 'a', { steps: steps({ workId: 'w' }) }), msg(2, 'me')], 'r', (x) => x, 1, [staff])
  assert.deepEqual(shared.map((x) => x.key), ['chat:1'])
})
