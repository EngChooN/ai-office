// 업무 모드 이니셜 원: 원 크기(size-n·size-[Npx])에 맞는 글자 크기 (lib/initialText)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { circlePx, initialTextClass } from '../src/renderer/lib/initialText.ts'

test('size-n은 n×4px, size-[Npx]는 N px, 없으면 40px', () => {
  assert.equal(circlePx('size-5'), 20)
  assert.equal(circlePx('size-[22px]'), 22)
  assert.equal(circlePx('rounded size-12'), 48)
  assert.equal(circlePx(''), 40)
  assert.equal(circlePx('max-size-8'), 40)
})

test('기존 단위 크기는 그대로', () => {
  assert.equal(initialTextClass('size-12', '정리'), 'text-base')
  assert.equal(initialTextClass('size-10', '정리'), 'text-sm')
  assert.equal(initialTextClass('size-8', '정리'), 'text-xs')
  assert.equal(initialTextClass('size-6', '정리'), 'text-[11px]')
})

test('size-[22px]는 22px로 읽어 10px 글자', () => {
  assert.equal(initialTextClass('size-[22px]', '리드'), 'text-[10px]')
})

test('20px 이하 원에 두 글자면 9px, 한 글자면 10px', () => {
  assert.equal(initialTextClass('size-5', '리드'), 'text-[9px]')
  assert.equal(initialTextClass('size-[18px]', 'AB'), 'text-[9px]')
  assert.equal(initialTextClass('size-5', '정'), 'text-[10px]')
})
