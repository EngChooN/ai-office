// 업무 대화방 쪽 나누기 (db.threadChats): 다른 업무 글이 후보에 섞여도 빠짐없이 찾고, 필요한 만큼만 읽는지 실제 DB로 확인한다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'thread-chats-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
let userData = ''
g.__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const db = await import('../src/main/db.ts')
const { isShownInThread } = await import('../src/shared/taskThread.ts')
type ChatMessage = import('../src/shared/types.ts').ChatMessage
type ChatMeta = import('../src/main/db.ts').ChatMeta

after(() => {
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})
beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
})

/** 하위 업무 A1·A2는 맨 위 업무 A로 올린다 */
const topOf = (id: string) => (id === 'A1' || id === 'A2' ? 'A' : id)
const isInA = (m: ChatMessage) => isShownInThread(m, 'A', topOf)

const add = (meta: ChatMeta) => db.insertChat('me', '글', undefined, undefined, undefined, false, meta)
const link = (taskId: string): ChatMeta => ({ linkedTask: { taskId, requestId: 'r1', kind: 'add' } })
const addMany = (n: number, metaOf: (i: number) => ChatMeta) => Array.from({ length: n }, (_, i) => add(metaOf(i)))

/** A의 글: 이어진 자리(직원 글·기획안·대표 말·받는 업무)를 돌아가며 */
const own = (i: number, id = 'A'): ChatMeta => [{ taskId: id }, { plan: { taskId: id, proposedAt: 1 } }, link(id), { taskRoute: { kind: 'task' as const, taskId: id } }][i % 4]
/** 후보에는 걸리지만 업무 B의 글: 메타 안쪽에만 A가 있다 */
const mixed = (i: number, id = 'A'): ChatMeta => ({ taskId: 'B', ...own((i % 3) + 1, id) })

const ids = (list: readonly ChatMessage[]) => list.map((m) => m.id)
const assertAscending = (list: readonly number[]) => assert.ok(list.every((id, i) => i === 0 || list[i - 1] < id), 'id 오름차순')

/** 끝까지 위로 넘긴다 — 마지막 쪽만 hasMore false */
function readAll(taskIds: string[], limit: number, maxPages: number): number[] {
  let out: number[] = []
  let beforeId: number | undefined
  for (let n = 0; n < maxPages; n++) {
    const page = db.threadChats(taskIds, isInA, limit, beforeId)
    const got = ids(page.messages)
    assertAscending(got)
    out = [...got, ...out]
    if (!page.hasMore) return out
    assert.equal(got.length, limit, '더 있으면 쪽이 가득 찬다')
    beforeId = got[0]
  }
  assert.fail('마지막 쪽이 오지 않는다')
}

test('섞인 글이 최근 쪽 여러 묶음을 가득 채워도 A의 글을 빠짐없이 찾는다', () => {
  const mine = ids(addMany(5, own))
  addMany(350, mixed)
  assert.deepEqual(readAll(['A'], 100, 1), mine)

  const page = db.threadChats(['A'], isInA, 3)
  assert.deepEqual(ids(page.messages), mine.slice(-3))
  assert.equal(page.hasMore, true)
})

test('쪽이 가득 찬 뒤 섞인 글 너머에 A의 글이 하나 더 있으면 hasMore true, 없으면 false', () => {
  const first = add({ taskId: 'A' })
  addMany(300, mixed)
  const mine = ids(addMany(100, own))
  const page = db.threadChats(['A'], isInA, 100)
  assert.deepEqual(ids(page.messages), mine)
  assert.equal(page.hasMore, true)

  const last = db.threadChats(['A'], isInA, 100, mine[0])
  assert.deepEqual(ids(last.messages), [first.id])
  assert.equal(last.hasMore, false)
  assert.deepEqual(db.threadChats(['A'], isInA, 100, first.id), { messages: [], hasMore: false })
})

test('A의 글이 하나도 없으면 섞인 글이 많아도 빈 목록', () => {
  addMany(350, mixed)
  addMany(5, () => ({ taskId: 'C' }))
  add({})
  assert.deepEqual(db.threadChats(['A'], isInA, 100), { messages: [], hasMore: false })
})

for (const count of [99, 100, 101, 200, 201]) {
  test(`경계: A의 글 ${count}개에서 limit 100`, () => {
    const mine = ids(addMany(count, own))
    const page = db.threadChats(['A'], isInA, 100)
    assert.deepEqual(ids(page.messages), mine.slice(-100))
    assert.equal(page.hasMore, count > 100)
    assert.deepEqual(readAll(['A'], 100, Math.ceil(count / 100)), mine)
  })
}

for (const [count, others] of [[101, 0], [100, 1], [50, 51], [0, 101], [100, 102]]) {
  test(`경계: 후보가 묶음 크기의 배수 — A ${count}개 + 섞인 글 ${others}개`, () => {
    const mine = ids(addMany(count, own))
    addMany(others, mixed)
    const page = db.threadChats(['A'], isInA, 100)
    assert.deepEqual(ids(page.messages), mine.slice(-100))
    assert.equal(page.hasMore, count > 100)
  })
}

for (const limit of [1, 3, 100, 500]) {
  test(`beforeId로 끝까지 넘기면 빠짐·겹침이 없다 (limit ${limit})`, () => {
    const all: ChatMessage[] = []
    // 섞인 글 덩어리와 A의 글이 번갈아, 사이사이 남의 글·메타 없는 글
    for (const [mine, others] of [[40, 130], [1, 260], [105, 7], [60, 0], [4, 210]]) {
      all.push(...addMany(mine, own), add({}), add({ taskId: 'C' }), ...addMany(others, mixed))
    }
    const expected = ids(all.filter(isInA))
    assert.equal(expected.length, 210)
    assert.deepEqual(readAll(['A'], limit, Math.ceil(expected.length / limit)), expected)
  })
}

test('하위 업무 글도 함께 나온다', () => {
  const all = addMany(240, (i) => (i % 2 ? own(i >> 1, ['A', 'A1', 'A2'][i % 3]) : mixed(i, ['A', 'A1', 'A2'][i % 3])))
  const expected = ids(all.filter(isInA))
  assert.equal(expected.length, 120)
  assert.deepEqual(readAll(['A', 'A1', 'A2'], 50, 3), expected)
  // 업무 id를 하나만 주면 그 업무 글만
  assert.deepEqual(readAll(['A1'], 50, 1), ids(all.filter((m) => isShownInThread(m, 'A1', (id) => id))))
})

test('업무가 없으면 읽지 않고 빈 목록', () => {
  add({ taskId: 'A' })
  assert.deepEqual(db.threadChats([], () => assert.fail('읽지 않는다'), 100), { messages: [], hasMore: false })
})

test('글이 많아도 첫 쪽은 한 묶음만 읽는다', () => {
  const mine = ids(addMany(1500, own))
  let calls = 0
  const page = db.threadChats(['A'], (m) => (calls++, isInA(m)), 100)
  assert.deepEqual(ids(page.messages), mine.slice(-100))
  assert.equal(page.hasMore, true)
  assert.ok(calls <= 101, `거른 횟수 ${calls}`)
})
