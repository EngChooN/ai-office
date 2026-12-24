// 결재 허락이 뒤쪽에서 막혔을 때 (BlockedError: 받는 사람 미확인·생략 있음) — 실패·'이미 처리됨'이 아니라 처리 전(idle)으로 되돌리고 이유를 남긴다
import test from 'node:test'
import assert from 'node:assert/strict'
import { decideBlockReason, runDecide, useDecidePhases } from '../src/renderer/features/today/decidePhases.ts'
import { BlockedError } from '../src/shared/errors.ts'

test('decideBlockReason: 폰 통로(code·reason)·PC IPC(글자만)·다른 오류', () => {
  assert.equal(decideBlockReason(new BlockedError('detail_truncated', '많아요')), 'detail_truncated')
  assert.equal(decideBlockReason({ status: 422, code: 'blocked', message: 'x', reason: 'recipient_unknown' }), 'recipient_unknown')
  assert.equal(decideBlockReason({ status: 422, code: 'blocked', message: 'x' }), 'blocked')
  assert.equal(decideBlockReason(new Error("Error invoking remote method 'office:decide': BlockedError: 받는 사람을 확인하지 못해")), 'blocked')
  assert.equal(decideBlockReason(new Error('연결 끊김')), null)
  assert.equal(decideBlockReason({ status: 409, code: 'already_decided', message: 'x' }), null)
  assert.equal(decideBlockReason(null), null)
})

test('runDecide: 막히면 idle + 이유, 다시 누를 수 있다(잠금 풀림) · 반려는 그대로 완료', async () => {
  const r = await runDecide('b1', true, undefined, () => {
    throw new BlockedError('detail_truncated')
  })
  assert.equal(r, 'detail_truncated')
  const e = useDecidePhases.getState().b1
  assert.equal(e.phase, 'idle')
  assert.equal(e.blockReason, 'detail_truncated')
  assert.equal(e.failKind, null)
  assert.equal(await runDecide('b1', false, undefined, () => true), null)
  assert.equal(useDecidePhases.getState().b1.phase, 'done')
})

test('runDecide: 막힘이 아닌 오류는 예전처럼 error 실패, false는 stale', async () => {
  await runDecide('b2', true, undefined, () => {
    throw new Error('끊김')
  })
  assert.equal(useDecidePhases.getState().b2.phase, 'failed')
  assert.equal(useDecidePhases.getState().b2.failKind, 'error')
  await runDecide('b3', true, undefined, () => false)
  assert.equal(useDecidePhases.getState().b3.failKind, 'stale')
})
