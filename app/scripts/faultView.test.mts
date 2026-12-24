// 고장 도우미 화면 계산 (renderer/features/fault/faultView.ts) + 화면 글자 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { failedLineKey, lockHolderOf, orderedActions } from '../src/renderer/features/fault/faultView.ts'

const D = DICT as Record<string, unknown>

test('같은 문제가 3번 넘으면 [문제 알리기]를 맨 앞으로, 아니면 그대로', () => {
  assert.deepEqual(orderedActions(['restart', 'check', 'report'], 1), ['restart', 'check', 'report'])
  assert.deepEqual(orderedActions(['restart', 'check', 'report'], 3), ['report', 'restart', 'check'])
  assert.deepEqual(orderedActions(['relogin', 'later'], 5), ['relogin', 'later'])
})

test('브라우저 줄에서 잡은 직원 찾기: 이름·쉬는지·id', () => {
  const staff = [{ id: 's8', name: '김버전' }, { id: 's1', name: '정리드' }]
  const step = (detail: string, ok = false) => [{ id: 'browserLock' as const, ok, detail }]
  assert.deepEqual(lockHolderOf(step('김버전 (idle)'), staff), { name: '김버전', isIdle: true, id: 's8' })
  assert.deepEqual(lockHolderOf(step('정리드'), staff), { name: '정리드', isIdle: false, id: 's1' })
  assert.deepEqual(lockHolderOf(step('없는사람 (idle)'), staff), { name: '없는사람', isIdle: true, id: undefined })
  assert.equal(lockHolderOf(step('', true), staff), null)
  assert.equal(lockHolderOf(null, staff), null)
})

test('처리 이력 멈춤 줄: 고장 카드가 있으면 분류 제목, 없으면 실패 상자 제목', () => {
  assert.equal(failedLineKey({ kind: 'D' }), 'fault.D.title')
  assert.equal(failedLineKey(undefined), 'pending.fail.taskTitle')
  assert.ok(D[failedLineKey({ kind: 'D' })] && D[failedLineKey(null)])
})

test('분류 A~J 제목·설명, 버튼 12종, 점검 5단계 이름과 실패 설명이 사전에 있다', () => {
  for (const k of 'ABCDEFGHIJ') for (const f of ['title', 'body']) assert.ok(D[`fault.${k}.${f}`], `${k}.${f}`)
  for (const a of ['relogin', 'restart', 'check', 'report', 'install', 'releaseBrowserLock', 'reloadWindow', 'disconnect', 'switchProvider', 'autoRetryAt', 'later', 'wait']) assert.ok(D[`fault.btn.${a}`], a)
  for (const s of ['internet', 'binary', 'login', 'trial', 'browserLock']) {
    assert.ok(D[`fault.check.${s}`], s)
    assert.ok(D[`faultUi.step.${s}.fail`], `${s}.fail`)
  }
})
