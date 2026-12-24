// 지시 구조화: 완료 기준·확인 방법 블록 (기획서 7절)

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { briefBlock, cleanBrief } from '../src/shared/taskBrief.ts'

test('cleanBrief: 문자열만 · trim · 빈 값 undefined · 500자 상한', () => {
  assert.equal(cleanBrief(undefined), undefined)
  assert.equal(cleanBrief(5), undefined)
  assert.equal(cleanBrief('   \n '), undefined)
  assert.equal(cleanBrief('  끝  '), '끝')
  assert.equal(cleanBrief('가'.repeat(600))?.length, 500)
})

test('briefBlock: 값 없음·공백만 → 빈 글', () => {
  assert.equal(briefBlock({}), '')
  assert.equal(briefBlock({ doneWhen: '  ', checkHow: '' }), '')
})

test('briefBlock: 있는 제목만 나온다', () => {
  assert.equal(briefBlock({ doneWhen: 'A' }, 'ko'), '## 완료 기준\nA')
  assert.equal(briefBlock({ checkHow: 'B' }, 'ko'), '## 확인 방법\nB')
  assert.equal(briefBlock({ doneWhen: ' A ', checkHow: 'B' }, 'ko'), '## 완료 기준\nA\n\n## 확인 방법\nB')
})

test('briefBlock: 500자 넘으면 잘라서 붙는다', () => {
  const b = briefBlock({ doneWhen: 'x'.repeat(700) }, 'ko')
  assert.equal(b, `## 완료 기준\n${'x'.repeat(500)}`)
})
