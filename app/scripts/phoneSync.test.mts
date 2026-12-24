import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isQuietAt, lastQuietWindow, quietHhmm, quietWaiting, syncTone, SYNC_OLD_MS } from '../src/shared/phoneSync.ts'

// 시안 12개 6번 폰: 마지막 확인 줄·쉬는 동안 기다리는 일
const q = { isOn: true, startMin: 22 * 60, endMin: 8 * 60 }
const t = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime()

test('알림 받지 않는 시간: 밤을 넘기는 구간', () => {
  assert.equal(isQuietAt(q, 23 * 60), true)
  assert.equal(isQuietAt(q, 7 * 60 + 59), true)
  assert.equal(isQuietAt(q, 8 * 60), false)
  assert.equal(isQuietAt({ ...q, isOn: false }, 23 * 60), false)
  assert.equal(isQuietAt(null, 23 * 60), false)
  assert.equal(quietHhmm(8 * 60 + 5), '08:05')
})

test('마지막 확인 상태', () => {
  const now = t(21, 14)
  assert.equal(syncTone({ lastSyncAt: now - 60_000, now, isFailed: false, isConnected: true }), 'ok')
  assert.equal(syncTone({ lastSyncAt: now - SYNC_OLD_MS - 1, now, isFailed: false, isConnected: true }), 'old')
  assert.equal(syncTone({ lastSyncAt: null, now, isFailed: false, isConnected: true }), 'first')
  assert.equal(syncTone({ lastSyncAt: now - 60_000, now, isFailed: true, isConnected: true }), 'fail')
  assert.equal(syncTone({ lastSyncAt: now - 60_000, now, isFailed: false, isConnected: false }), 'fail')
})

test('가장 최근 쉬는 구간', () => {
  const inside = lastQuietWindow(q, t(21, 2))
  assert.deepEqual(inside, { start: t(20, 22), end: t(21, 8), isNow: true })
  const after = lastQuietWindow(q, t(21, 9))
  assert.deepEqual(after, { start: t(20, 22), end: t(21, 8), isNow: false })
  assert.equal(lastQuietWindow({ ...q, isOn: false }, t(21, 9)), null)
})

test('쉬는 동안 기다리는 일 건수', () => {
  const made = [t(20, 23), t(21, 3), t(21, 8, 30), t(20, 20)]
  assert.deepEqual(quietWaiting(q, t(21, 9), made), { count: 2, isNow: false })
  assert.deepEqual(quietWaiting(q, t(21, 4), made), { count: 2, isNow: true })
  // 끝난 지 3시간 넘으면 안 보임
  assert.equal(quietWaiting(q, t(21, 11, 30), made), null)
  // 0건·꺼짐이면 안 보임
  assert.equal(quietWaiting(q, t(21, 9), [t(21, 8, 30)]), null)
  assert.equal(quietWaiting({ ...q, isOn: false }, t(21, 9), made), null)
})
