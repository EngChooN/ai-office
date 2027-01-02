// 회의를 앱이 알아서 끝내고 정리하기 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { autoOutcome, isMeetingSettled, justAutoResolved } from '../src/shared/meetingOutcome.ts'

test('더할 말 없는 사람이 절반을 넘으면 끝낸다', () => {
  assert.equal(isMeetingSettled(1, 2), false)
  assert.equal(isMeetingSettled(2, 2), true)
  assert.equal(isMeetingSettled(2, 3), true)
  assert.equal(isMeetingSettled(0, 0), false)
})

test('할 일이 있으면 결재함에, 없으면 회의록만', () => {
  assert.deepEqual(autoOutcome('결론: 간다\n할 일:\n- [할 일] 문서 정리 (담당: 나직원)'), { kind: 'plan' })
  assert.deepEqual(autoOutcome('결론: 간다\n할 일: 없음'), { kind: 'skip' })
  assert.deepEqual(autoOutcome('결론: 간다\n할 일:\n- 없음'), { kind: 'skip' })
  assert.deepEqual(autoOutcome(''), { kind: 'skip' })
})

test('보고 있던 회의가 방금 끝났을 때만 알린다', () => {
  const at = 1
  assert.equal(justAutoResolved({ status: 'running' }, { status: 'done', outcome: { state: 'plan', at } as never }), 'plan')
  assert.equal(justAutoResolved({ status: 'running' }, { status: 'done', outcome: { state: 'skipped', at } as never }), 'skip')
  assert.equal(justAutoResolved({ status: 'running' }, { status: 'done', outcome: { state: 'pending', at } as never }), null)
  assert.equal(justAutoResolved({ status: 'done' }, { status: 'done', outcome: { state: 'plan', at } as never }), null)
  assert.equal(justAutoResolved(undefined, { status: 'done', outcome: { state: 'plan', at } as never }), null)
})
