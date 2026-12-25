import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DETAIL_GAP, detailOffset, offsetOnScroll } from '../src/renderer/features/today/detailFollow.ts'

test('맨 위에서 누르면 상세 자리는 그대로', () => {
  assert.equal(detailOffset(298, 120), 0)
})

test('내려가서 아래 줄을 누르면 상세 윗변이 머리 바로 밑에 온다', () => {
  const gridTop = -624
  const off = detailOffset(gridTop, 120)
  assert.equal(gridTop + off, 120 + DETAIL_GAP)
})

test('아래로 더 내리면 그대로 두고(긴 상세 읽기), 위로 올리면 머리 밑에 붙어 따라 올라가 맨 위에서 0', () => {
  const off = detailOffset(-624, 120)
  assert.equal(offsetOnScroll(off, -900, 120), off)
  assert.equal(offsetOnScroll(off, -300, 120), 120 + DETAIL_GAP + 300)
  assert.equal(offsetOnScroll(off, 298, 120), 0)
})
