import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isServicesEmpty } from '../src/renderer/features/knowhow/servicesEmpty.ts'

const off = { state: 'disconnected' }

test('서비스 탭 빈 화면: 연결 0개일 때만', () => {
  assert.equal(isServicesEmpty([off, off], 0), true)
  assert.equal(isServicesEmpty([], 0), true)
})

test('서비스 탭 빈 화면: 목록 서비스 하나라도 연결(오류·다시 로그인 포함)이면 아님', () => {
  assert.equal(isServicesEmpty([off, { state: 'connected' }], 0), false)
  assert.equal(isServicesEmpty([off, { state: 'needs-login' }], 0), false)
  assert.equal(isServicesEmpty([off, { state: 'error' }], 0), false)
})

test('서비스 탭 빈 화면: 직접 연결(고급)만 있어도 아님', () => {
  assert.equal(isServicesEmpty([off, off], 1), false)
})

test('서비스 탭 빈 화면: 읽는 중·읽기 실패면 아님', () => {
  assert.equal(isServicesEmpty(null, 0), false)
  assert.equal(isServicesEmpty('failed', 0), false)
})
