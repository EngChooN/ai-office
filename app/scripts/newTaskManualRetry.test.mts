// 새 업무 창: 카드는 만들었는데 매뉴얼 시작만 실패 → 다시 시도 때 카드를 또 만들지 않는다 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createThenStartManual, type CreatedCard } from '../src/renderer/features/work/newTaskSend.ts'

type Card = { id: string }

function harness(startResults: unknown[]) {
  const calls = { create: 0, start: [] as string[] }
  let n = 0
  const deps = {
    upload: async () => ['a1'],
    createTask: async () => {
      calls.create++
      return { id: `card-${++n}` }
    },
    startManual: async (task: Card) => {
      calls.start.push(task.id)
      const r = startResults.shift()
      if (r instanceof Error) throw r
      return r
    },
  }
  return { calls, deps }
}

test('매뉴얼 시작 실패 뒤 다시 시도: 카드는 1번만 만들고, 같은 카드 id로 시작만 2번', async () => {
  const { calls, deps } = harness([new Error('run fail'), { id: 'run-1' }])
  let remembered: CreatedCard<Card, string> | null = null
  const first = await createThenStartManual({ key: 'k', remembered, ...deps })
  assert.equal(first.ok, false)
  if (!first.ok) remembered = first.created
  const second = await createThenStartManual({ key: 'k', remembered, ...deps })
  assert.equal(second.ok, true)
  assert.equal(calls.create, 1)
  assert.deepEqual(calls.start, ['card-1', 'card-1'])
})

test('입력이 바뀌면(key 다름) 기억한 카드는 버리고 새로 만든다', async () => {
  const { calls, deps } = harness([new Error('run fail'), { id: 'run-1' }])
  const first = await createThenStartManual({ key: 'k1', remembered: null, ...deps })
  assert.equal(first.ok, false)
  const second = await createThenStartManual({ key: 'k2', remembered: first.ok ? null : first.created, ...deps })
  assert.equal(second.ok, true)
  assert.equal(calls.create, 2)
  assert.deepEqual(calls.start, ['card-1', 'card-2'])
})

test('매뉴얼 시작 결과가 undefined·null이면 실패(카드는 기억)', async () => {
  for (const empty of [undefined, null]) {
    const { calls, deps } = harness([empty])
    const r = await createThenStartManual({ key: 'k', remembered: null, ...deps })
    assert.equal(r.ok, false, `결과 ${empty}는 실패여야 함`)
    assert.equal(r.ok ? null : r.created?.task.id, 'card-1')
    assert.equal(calls.create, 1)
  }
})

test('카드 만들기 자체가 실패하면 기억할 카드가 없다', async () => {
  const r = await createThenStartManual({
    key: 'k',
    remembered: null,
    upload: async () => [],
    createTask: async () => {
      throw new Error('create fail')
    },
    startManual: null,
  })
  assert.equal(r.ok, false)
  assert.equal(r.ok ? 'x' : r.created, null)
})

test('매뉴얼 없이(startManual null) 보내면 카드만 만들고 성공', async () => {
  const { calls, deps } = harness([])
  const r = await createThenStartManual({ key: 'k', remembered: null, ...deps, startManual: null })
  assert.equal(r.ok, true)
  assert.equal(calls.create, 1)
  assert.equal(calls.start.length, 0)
})
