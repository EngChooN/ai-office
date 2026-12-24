import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { createScheduleRunStore } from '../src/main/scheduleRunStore.ts'
import type { ScheduleRun } from '../src/shared/types.ts'

const run = (id: string, startedAt: number, result: ScheduleRun['result']): ScheduleRun => ({ id, scheduleId: 's1', staffId: 'w', date: '2026-12-20', trigger: 'auto', startedAt, endedAt: startedAt + 1000, result })

test('업데이트 첫 실행: 옛 예약 기록은 확인한 것으로 내리고, 그 뒤 결과만 처리 대기에 남는다', () => {
  const store = createScheduleRunStore(new DatabaseSync(':memory:'))
  store.put(run('old1', 1000, 'done'))
  store.put(run('old2', 2000, 'failed'))
  store.put(run('old3', 3000, 'missed'))
  assert.equal(store.unacked().length, 3)
  assert.equal(store.settleOldResultsOnce(5000), true)
  assert.equal(store.unacked().length, 0)
  assert.equal(store.get('old1')?.ackedAt, 5000)
  // 두 번째부터는 아무것도 하지 않는다 — 새 결과는 그대로 남는다
  store.put(run('new1', 6000, 'done'))
  assert.equal(store.settleOldResultsOnce(7000), false)
  assert.deepEqual(store.unacked().map((r) => r.id), ['new1'])
})
