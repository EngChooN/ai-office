// 대화방 보고 종류 (대표 결정 12-06): 완료 보고·중간 보고·답 — 종류가 없는 옛 보고는 업무 카드가 있으면 완료 보고, 없으면 답
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reportKindOf } from '../src/shared/types.ts'

test('보고가 아니면 종류 없음', () => {
  assert.equal(reportKindOf({}), null)
  assert.equal(reportKindOf({ taskId: 'a', reportKind: 'final' }), null)
})

test('붙은 종류를 그대로 쓴다', () => {
  assert.equal(reportKindOf({ isReport: true, reportKind: 'step', taskId: 'a' }), 'step')
  assert.equal(reportKindOf({ isReport: true, reportKind: 'reply', taskId: 'a' }), 'reply')
  assert.equal(reportKindOf({ isReport: true, reportKind: 'final' }), 'final')
})

test('옛 보고: 업무 카드가 있으면 완료 보고, 없으면 답', () => {
  assert.equal(reportKindOf({ isReport: true, taskId: 'a' }), 'final')
  assert.equal(reportKindOf({ isReport: true }), 'reply')
})
