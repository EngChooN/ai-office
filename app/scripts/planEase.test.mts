import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planEaseOf } from '../src/shared/planEase.ts'

test('사용량 쉬운 말 단계: 80 미만 여유 · 80 이상 아껴 · 100 이상·막힘 다 씀', () => {
  assert.equal(planEaseOf(0), 'ok')
  assert.equal(planEaseOf(79.9), 'ok')
  assert.equal(planEaseOf(80), 'save')
  assert.equal(planEaseOf(99), 'save')
  assert.equal(planEaseOf(100), 'out')
  assert.equal(planEaseOf(120), 'out')
  assert.equal(planEaseOf(40, 'rejected'), 'out')
  assert.equal(planEaseOf(null, 'rejected'), 'out')
})

test('값을 모르면 단계도 없다 (0%로 대신하지 않는다)', () => {
  assert.equal(planEaseOf(null), null)
  assert.equal(planEaseOf(Number.NaN), null)
})
