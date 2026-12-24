import test from 'node:test'
import assert from 'node:assert/strict'
import { planSizeWarnings, cleanSize } from '../src/shared/planSize.ts'

const s = (...t: string[]) => t.map((title) => ({ title }))
test('size 없음·모르는 값 → 경고 없음', () => {
  assert.deepEqual(planSizeWarnings(undefined, s('a', 'b')), [])
  assert.deepEqual(planSizeWarnings('huge', s('a', 'b')), [])
  assert.equal(cleanSize('huge'), undefined)
  assert.equal(cleanSize(3), undefined)
  assert.equal(cleanSize('medium'), 'medium')
})
test('small', () => {
  assert.deepEqual(planSizeWarnings('small', s('a')), [])
  assert.deepEqual(planSizeWarnings('small', s('a', 'b')), ['smallMany'])
})
test('large', () => {
  assert.deepEqual(planSizeWarnings('large', s('구현', '코드 리뷰')), [])
  assert.deepEqual(planSizeWarnings('large', s('구현', '품질 확인')), [])
  assert.deepEqual(planSizeWarnings('large', [{ title: '구현' }, { title: '확인', role: 'QA 엔지니어' }]), [])
  assert.deepEqual(planSizeWarnings('large', s('기획', '구현')), ['largeNoCheck'])
  assert.deepEqual(planSizeWarnings('medium', s('기획', '구현')), [])
})
