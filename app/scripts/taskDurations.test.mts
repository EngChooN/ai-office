import test from 'node:test'
import assert from 'node:assert/strict'
import { taskDurations, longestOf } from '../src/shared/taskDurations.ts'

const M = 60_000
const h = (state: string, at: number, note?: string): any => ({ state, at: at * M, ...(note ? { note } : {}) })

test('기록 없음·빈 배열 → null', () => {
  assert.equal(taskDurations(undefined, 0), null)
  assert.equal(taskDurations([], 0), null)
})
test('줄 기다림과 작업을 started로 가른다', () => {
  const d = taskDurations([h('queued', 0), h('working', 5), h('working', 17, 'started'), h('review', 47)], 90 * M)!
  assert.equal(d.line, 17 * M)
  assert.equal(d.work, 30 * M)
  assert.equal(d.review, 43 * M)
  assert.equal(d.owner, 0)
  assert.equal(longestOf(d), 'review')
})
test('started 없는 working은 통째로 작업', () => {
  const d = taskDurations([h('queued', 0), h('working', 2), h('done', 12)], 100 * M)!
  assert.equal(d.line, 2 * M)
  assert.equal(d.work, 10 * M)
  assert.equal(d.review + d.owner, 0)
})
test('대표 답 대기·done 구간은 세지 않음·rework 수', () => {
  const d = taskDurations([h('working', 0), h('awaitingUser', 10), h('working', 15), h('review', 20), h('working', 25, 'rework'), h('done', 30), h('working', 40, 'rework')], 50 * M)!
  assert.equal(d.owner, 5 * M)
  assert.equal(d.work, 10 + 5 + 5 + 10 === 30 ? 30 * M : -1)
  assert.equal(d.review, 5 * M)
  assert.equal(d.reworks, 2)
  assert.equal(longestOf(d), 'work')
})
test('마지막 구간은 now까지, 음수는 0', () => {
  assert.equal(taskDurations([h('working', 10)], 25 * M)!.work, 15 * M)
  assert.equal(taskDurations([h('working', 10)], 5 * M)!.work, 0)
  assert.equal(taskDurations([h('queued', 10), h('working', 5)], 20 * M)!.line, 0)
})
test('isClipped: 50줄이고 첫 줄이 queued 아님', () => {
  const many = (first: string) => Array.from({ length: 50 }, (_, i) => h(i === 0 ? first : 'working', i))
  assert.equal(taskDurations(many('working'), 99 * M)!.isClipped, true)
  assert.equal(taskDurations(many('queued'), 99 * M)!.isClipped, false)
  assert.equal(taskDurations(many('working').slice(0, 49), 99 * M)!.isClipped, false)
})
test('longestOf: 모두 0이면 null', () => {
  assert.equal(longestOf({ line: 0, work: 0, owner: 0, review: 0, reworks: 3, isClipped: false }), null)
})
