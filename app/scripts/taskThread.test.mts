// 업무 대화방 화면이 글을 이어 붙이는 계산 (shared/taskThread.ts · chatRooms.ts appendChat)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendChat } from '../src/shared/chatRooms.ts'
import { applyThreadMessage, firstUnreadInThread, isThreadHandlerMissing, markThreadSeen, mergeThreadPage } from '../src/shared/taskThread.ts'
import type { ChatMessage } from '../src/shared/types.ts'

const top = (id: string) => (id === 'sub' ? 'A' : id)
const msg = (id: number, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id, ts: id, from: 's1', text: `글 ${id}`, taskId: 'A', ...extra })
const ids = (list: readonly ChatMessage[]) => list.map((m) => m.id)

test('실시간 글: 이 업무 글만 제자리에 끼우고, 바뀐 글은 갈아 끼우고, 다른 업무로 옮겨지면 뺀다', () => {
  const list = [msg(1), msg(5)]
  assert.deepEqual(ids(applyThreadMessage(list, msg(7, { taskId: 'sub' }), 'A', top, false)), [1, 5, 7])
  assert.deepEqual(ids(applyThreadMessage(list, msg(3), 'A', top, false)), [1, 3, 5])
  assert.equal(applyThreadMessage(list, msg(6, { taskId: 'B' }), 'A', top, false), list)
  assert.equal(applyThreadMessage(list, msg(5, { text: '고침' }), 'A', top, false)[1].text, '고침')
  assert.deepEqual(ids(applyThreadMessage(list, msg(5, { taskId: 'B' }), 'A', top, false)), [1])
})

test('실시간 글: 아직 안 불러온 옛 글이 바뀌어 오면 사이를 건너뛰고 끼우지 않는다', () => {
  const list = [msg(10), msg(11)]
  assert.equal(applyThreadMessage(list, msg(3), 'A', top, true), list)
  assert.deepEqual(ids(applyThreadMessage(list, msg(3), 'A', top, false)), [3, 10, 11])
})

test('최근 쪽을 다시 받으면: 이어질 때만 위로 불러 둔 글을 남긴다', () => {
  const list = [msg(1), msg(2), msg(3)]
  assert.deepEqual(mergeThreadPage(list, false, { messages: [msg(3), msg(4)], hasMore: true }), { messages: [msg(1), msg(2), msg(3), msg(4)], hasMore: false })
  // 사이가 비었으면(오래 끊김) 새 쪽만
  assert.deepEqual(mergeThreadPage(list, false, { messages: [msg(8), msg(9)], hasMore: true }), { messages: [msg(8), msg(9)], hasMore: true })
  // 앞이 없다고 하면 받은 것이 전부다
  assert.deepEqual(ids(mergeThreadPage(list, true, { messages: [msg(2)], hasMore: false }).messages), [2])
})

test('읽은 자리는 업무마다 따로, 뒤로 가지 않는다', () => {
  const seen = { baseline: 10, tasks: {} }
  assert.equal(markThreadSeen(seen, 'A', 9), seen)
  const next = markThreadSeen(seen, 'A', 12)
  assert.deepEqual(next.tasks, { A: 12 })
  assert.equal(markThreadSeen(next, 'A', 11), next)
})

test('여기부터 새 메시지: 업무 대화방에만 있는 직원 글만 센다', () => {
  const list = [msg(1, { threadOnly: true }), msg(2), msg(3, { threadOnly: true, from: 'me' }), msg(4, { threadOnly: true }), msg(5, { threadOnly: true })]
  assert.deepEqual(firstUnreadInThread(list, 1), { id: 4, count: 2 })
  assert.equal(firstUnreadInThread(list, 5), null)
})

test('단체방: 안 불러온 옛 글이 다시 보이게 바뀌어도 새 글처럼 맨 아래에 붙지 않는다', () => {
  const chat = [msg(10, { room: 'r' }), msg(12, { room: 'r' })]
  assert.equal(appendChat(chat, msg(3, { room: 'r' }), 500), chat)
  assert.deepEqual(ids(appendChat(chat, msg(11, { room: 'r' }), 500)), [10, 11, 12])
  assert.deepEqual(ids(appendChat(chat, msg(13, { room: 'r' }), 500)), [10, 12, 13])
})

test('못 불러온 까닭: 앱 뒤쪽이 예전 것일 때만 껐다 켜기 안내', () => {
  assert.equal(isThreadHandlerMissing(new Error("Error invoking remote method 'office:taskThread': Error: No handler registered for 'office:taskThread'")), true)
  assert.equal(isThreadHandlerMissing(new Error("Error invoking remote method 'office:taskThread': Error: database is locked")), false)
  assert.equal(isThreadHandlerMissing(Object.assign(new Error('unknown'), { code: 'unknown_method' })), false)
  assert.equal(isThreadHandlerMissing(null), false)
})
