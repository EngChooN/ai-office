import test from 'node:test'
import assert from 'node:assert/strict'
import { stepReviewStateOf, reviewedAtOf } from '../src/shared/stepReview.ts'

const msg = (o: Record<string, unknown> = {}): any => ({ id: 10, from: 'emp1', isReport: true, reportKind: 'step', taskId: 't1', ...o })
const card = (o: Record<string, unknown> = {}): any => ({ status: 'review', assigneeId: 'emp1', reportChat: { chatId: 10 }, ...o })
const reviewed = [
  { state: 'doing', at: 1 },
  { state: 'review', at: 2 },
  { state: 'done', at: 3 },
]

test('중간 보고 + 검토 대기 + 마지막 보고 → ask', () => {
  assert.equal(stepReviewStateOf(msg(), card()), 'ask')
})
test('검토를 거쳐 완료 → done', () => {
  assert.equal(stepReviewStateOf(msg(), card({ status: 'done', history: reviewed })), 'done')
})
test('검토 이력 없이 완료(자동 통과) → null', () => {
  assert.equal(stepReviewStateOf(msg(), card({ status: 'done', history: [{ state: 'doing', at: 1 }, { state: 'done', at: 2 }] })), null)
  assert.equal(stepReviewStateOf(msg(), card({ status: 'done' })), null)
})
test('다시 요청 중(doing) → null', () => {
  assert.equal(stepReviewStateOf(msg(), card({ status: 'doing', history: reviewed })), null)
})
test('다른 메시지가 마지막 보고인 옛 보고 → null', () => {
  assert.equal(stepReviewStateOf(msg(), card({ reportChat: { chatId: 99 } })), null)
})
test('카드 없음 → null', () => {
  assert.equal(stepReviewStateOf(msg(), undefined), null)
})
test('착수 보고 → null', () => {
  assert.equal(stepReviewStateOf(msg({ reportKind: 'start' }), card()), null)
})
test('연습 보고 → null', () => {
  assert.equal(stepReviewStateOf(msg({ isPractice: true }), card()), null)
})
test('reportChat 없는 옛 카드: 담당이 올린 보고만 ask', () => {
  assert.equal(stepReviewStateOf(msg(), card({ reportChat: undefined })), 'ask')
  assert.equal(stepReviewStateOf(msg({ from: 'emp2' }), card({ reportChat: undefined })), null)
})
test('읽기 전용: 검토 대기는 숨기고 처리됨은 보임', () => {
  assert.equal(stepReviewStateOf(msg(), card(), true), null)
  assert.equal(stepReviewStateOf(msg(), card({ status: 'done', history: reviewed }), true), 'done')
})
test('reviewedAtOf: 마지막 완료 시각, 기록 없으면 updatedAt', () => {
  const history = [
    { state: 'review', at: 2 },
    { state: 'done', at: 3 },
    { state: 'doing', at: 4 },
    { state: 'review', at: 5 },
    { state: 'done', at: 6 },
  ]
  assert.equal(reviewedAtOf({ history, updatedAt: 100 } as any), 6)
  assert.equal(reviewedAtOf({ updatedAt: 100 } as any), 100)
  assert.equal(reviewedAtOf({ history: [{ state: 'review', at: 2 }], updatedAt: 100 } as any), 100)
})
