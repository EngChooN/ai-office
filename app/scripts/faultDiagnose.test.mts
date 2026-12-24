// 연결 점검 순서·콜백 — node --test --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/faultDiagnose.test.mts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runConnectionCheck, type CheckStep } from '../src/main/faultDiagnose.ts'

const good = {
  fetchOk: async () => true,
  findBinary: () => '/bin/codex',
  loginStatus: async () => ({ ok: true }),
  trialRun: async () => ({ ok: true }),
  lockHolder: () => null,
}

test('모두 정상이면 5단계가 차례로 흘러가고 모두 ok', async () => {
  const seen: CheckStep[] = []
  const r = await runConnectionCheck({ ...good, onStep: (s) => seen.push(s) })
  assert.deepEqual(r.map((s) => s.id), ['internet', 'binary', 'login', 'trial', 'browserLock'])
  assert.deepEqual(seen, r)
  assert.equal(r.every((s) => s.ok), true)
})

test('인터넷이 없으면 시험 실행은 하지 않는다', async () => {
  let ran = false
  const r = await runConnectionCheck({ ...good, fetchOk: async () => { throw new Error('ENOTFOUND') }, trialRun: async () => { ran = true; return { ok: true } } })
  assert.equal(r[0].ok, false)
  assert.equal(r[3].ok, false)
  assert.equal(ran, false)
})

test('프로그램 없음·로그인 실패·잠금 보유 쉬는 직원이 표시된다', async () => {
  const r = await runConnectionCheck({ ...good, findBinary: () => null, loginStatus: async () => ({ ok: false, detail: 'not logged in' }), lockHolder: () => ({ staffId: 's1', name: '채널운영', idle: true }) })
  assert.equal(r[1].ok, false)
  assert.equal(r[2].detail, 'not logged in')
  assert.equal(r[4].ok, false)
  assert.match(r[4].detail, /채널운영/)
})

test('단계가 오래 걸리면 실패로 처리하고 콜백 오류는 무시한다', async () => {
  const r = await runConnectionCheck({ ...good, timeoutMs: 20, loginStatus: () => new Promise(() => {}), onStep: () => { throw new Error('x') } })
  assert.equal(r[2].ok, false)
  assert.equal(r.length, 5)
})
