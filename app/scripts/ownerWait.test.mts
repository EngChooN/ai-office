import test from 'node:test'
import assert from 'node:assert/strict'
import { ownerWaitDue, OWNER_WAIT_REMIND_MS } from '../src/shared/workWait.ts'

const MIN = 60_000
const tk = (id: string, state: string, waitingSince: number | null | undefined): any => ({
  id, title: id, status: 'doing', assigneeId: 's',
  work: { state, waitingSince, reviewCommit: null },
})
const none = new Set<string>()
const NOW = 100 * MIN

test('59분 없음 / 60분 대상', () => {
  assert.equal(OWNER_WAIT_REMIND_MS, 60 * MIN)
  assert.deepEqual(ownerWaitDue([tk('a', 'awaitingUser', NOW - 59 * MIN)], NOW, none), [])
  const r = ownerWaitDue([tk('a', 'awaitingUser', NOW - 60 * MIN)], NOW, none)
  assert.equal(r.length, 1)
  assert.equal(r[0].key, `a:${NOW - 60 * MIN}`)
})
test('이미 보낸 대기 없음, 새 waitingSince는 다시', () => {
  const since = NOW - 70 * MIN
  assert.deepEqual(ownerWaitDue([tk('a', 'awaitingUser', since)], NOW, new Set([`a:${since}`])), [])
  assert.equal(ownerWaitDue([tk('a', 'awaitingUser', since + MIN)], NOW, new Set([`a:${since}`])).length, 1)
})
test('waitingSince 없음·이상한 값 → 없음', () => {
  for (const v of [null, undefined, NaN, -5, 0, Infinity, 'x' as any]) {
    assert.deepEqual(ownerWaitDue([tk('a', 'awaitingUser', v)], NOW, none), [])
  }
})
test('검토·완료 카드는 대상 아님', () => {
  const old = NOW - 90 * MIN
  assert.deepEqual(ownerWaitDue([tk('a', 'review', old), tk('b', 'done', old), tk('c', 'working', old)], NOW, none), [])
})
test('여러 건: 오래 기다린 순', () => {
  const r = ownerWaitDue([tk('new', 'awaitingUser', NOW - 61 * MIN), tk('old', 'awaitingUser', NOW - 95 * MIN)], NOW, none)
  assert.deepEqual(r.map((x) => x.task.id), ['old', 'new'])
})
