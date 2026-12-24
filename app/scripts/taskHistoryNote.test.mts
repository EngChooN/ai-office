// 카드 단계 기록의 까닭 줄 — '다시 요청'은 검토 → 진행 중으로 바뀐 그 줄에 붙이고, 단계가 그대로면 새 줄로 남긴다
import assert from 'node:assert/strict'
import test from 'node:test'
import { tagTaskHistory } from '../src/main/workStatus.ts'

test('방금 더해진 단계 줄에 까닭을 붙인다 (같은 일이 두 줄로 나오지 않게)', () => {
  const list = [
    { state: 'review' as const, at: 100 },
    { state: 'working' as const, at: 205 },
  ]
  assert.deepEqual(tagTaskHistory(list, 200, 'working', 210, 'rework'), [
    { state: 'review', at: 100 },
    { state: 'working', at: 205, note: 'rework' },
  ])
})

test('since 전의 줄이거나 이미 까닭이 있으면 건드리지 않고 새 줄을 더한다', () => {
  const old = [{ state: 'working' as const, at: 100 }]
  assert.deepEqual(tagTaskHistory(old, 200, 'working', 210, 'rework').at(-1), { state: 'working', at: 210, note: 'rework' })
  assert.equal(old.length, 1, '원래 배열은 그대로')
  const left = [{ state: 'queued' as const, at: 205, note: 'assigneeLeft' as const }]
  assert.deepEqual(tagTaskHistory(left, 200, 'queued', 210, 'rework'), [...left, { state: 'queued', at: 210, note: 'rework' }])
  assert.deepEqual(tagTaskHistory(undefined, 200, 'working', 210, 'rework'), [{ state: 'working', at: 210, note: 'rework' }])
})
