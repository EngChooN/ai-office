// 데스크톱 단체방 직원 줄 요약·방 목록 ↑↓ 키 이동 단위 테스트 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextFocusIndex, summarizeRoomPeople } from '../src/shared/chatRoomLayout.ts'

test('직원 줄 요약: 전체 수와 일하는 사람 수', () => {
  assert.deepEqual(summarizeRoomPeople([{ status: 'working' }, { status: 'idle' }, { status: 'waiting' }, { status: 'working' }]), { total: 4, working: 2 })
  assert.deepEqual(summarizeRoomPeople([]), { total: 0, working: 0 })
})

test('방 목록 ↑↓: 끝에서 멈추고, Home·End로 처음·끝, 다른 키는 무시', () => {
  assert.equal(nextFocusIndex(-1, 5, 'ArrowDown'), 0)
  assert.equal(nextFocusIndex(4, 5, 'ArrowDown'), 4)
  assert.equal(nextFocusIndex(0, 5, 'ArrowUp'), 0)
  assert.equal(nextFocusIndex(2, 5, 'Home'), 0)
  assert.equal(nextFocusIndex(2, 5, 'End'), 4)
  assert.equal(nextFocusIndex(2, 5, 'a'), null)
  assert.equal(nextFocusIndex(0, 0, 'ArrowDown'), null)
})
