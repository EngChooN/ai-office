// 처리 대기 상세(질문·기획 확인·매뉴얼 단계 확인) 보내기 판단 — 새 확인 요청이면 완료 상태를 버리고, 응답을 확인한 뒤에만 완료로 본다
import assert from 'node:assert/strict'
import test from 'node:test'
import { currentSend, planRequestKey, questionRequestKey, runRequestKey, sendResult, type SendState } from '../src/renderer/features/today/pendingOutcome.ts'

test('매뉴얼: 같은 매뉴얼의 다음 단계·다시 올라온 같은 단계는 다른 요청 — 앞 단계의 완료 상태가 남지 않는다', () => {
  const step1 = { id: 'r1', stepIndex: 0, updatedAt: 100 }
  const done: SendState<'ok' | 'revise'> = { key: runRequestKey(step1), phase: 'done', act: 'ok', failKind: null }
  assert.equal(currentSend(done, runRequestKey(step1))?.phase, 'done')
  // 확인 → 다음 단계가 확인을 기다림
  assert.equal(currentSend(done, runRequestKey({ id: 'r1', stepIndex: 1, updatedAt: 200 })), null)
  // 다시 요청 → 같은 단계가 다시 끝나 확인을 기다림
  assert.equal(currentSend({ ...done, act: 'revise' }, runRequestKey({ id: 'r1', stepIndex: 0, updatedAt: 300 })), null)
})

test('기획: 다시 요청 뒤 고쳐 올린 기획안은 다른 요청 — 승인·승인 버튼이 다시 보인다', () => {
  const v1 = planRequestKey('t1', { proposedAt: 100 })
  const v2 = planRequestKey('t1', { proposedAt: 500 })
  assert.notEqual(v1, v2)
  const revised: SendState<'approve' | 'revise'> = { key: v1, phase: 'done', act: 'revise', failKind: null }
  assert.equal(currentSend(revised, v1)?.act, 'revise')
  assert.equal(currentSend(revised, v2), null)
  assert.notEqual(questionRequestKey('a1'), questionRequestKey('a2'))
})

test('보내기: true 응답만 완료, false·오류·응답 없음은 실패(까닭 구분)', async () => {
  assert.deepEqual(await sendResult(() => true), { phase: 'done', failKind: null })
  assert.deepEqual(await sendResult(async () => true), { phase: 'done', failKind: null })
  assert.deepEqual(await sendResult(async () => false), { phase: 'failed', failKind: 'stale' })
  assert.deepEqual(await sendResult(() => undefined), { phase: 'failed', failKind: 'stale' })
  assert.deepEqual(await sendResult(async () => { throw new Error('연결 끊김') }), { phase: 'failed', failKind: 'error' })
  assert.deepEqual(await sendResult(() => { throw new Error('x') }), { phase: 'failed', failKind: 'error' })
})

test('보내기: 응답이 오기 전에는 끝났다고 하지 않는다', async () => {
  let resolve!: (v: boolean) => void
  let settled = false
  const p = sendResult(() => new Promise<boolean>((r) => (resolve = r))).then((x) => ((settled = true), x))
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(settled, false)
  resolve(true)
  assert.equal((await p).phase, 'done')
})
