// 데스크톱 단체방 직원 줄 요약·방 목록 ↑↓ 키 이동 단위 테스트 — pnpm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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

test('PC 방 목록은 실제 너비로만 목록/띠가 바뀌고, 수동 고정·접기 선택은 없다', () => {
  const page = readFileSync(new URL('../src/renderer/features/ChatPage.tsx', import.meta.url), 'utf8')
  const list = readFileSync(new URL('../src/renderer/features/ChatRoomList.tsx', import.meta.url), 'utf8')
  const rail = readFileSync(new URL('../src/renderer/features/ChatRoomRail.tsx', import.meta.url), 'utf8')

  const side = readFileSync(new URL('../src/renderer/features/ChatRoomSide.tsx', import.meta.url), 'utf8')
  assert.match(page, /const isListFolded = useIsRoomListFolded\(chatRef\)/)
  assert.match(side, /return useIsNarrower\(ref, LIST_FOLD_WIDTH\)/)
  // 여백이 다른 단체방·회의실 상자가 같은 창 폭에서 같은 값을 얻도록 바깥 폭(border-box)으로 잰다 — 안쪽 폭이면 경계 폭에서 둘이 어긋난다
  assert.match(side, /ro\.observe\(el, \{ box: 'border-box' \}\)/)
  assert.doesNotMatch(side, /contentRect/)
  assert.doesNotMatch(page, /useRoomListPref|setListPref/)
  assert.doesNotMatch(list, /onCollapse|onPin|chat\.side\.(?:collapse|pin)/)
  assert.doesNotMatch(rail, /onPin/)
})

test('PC 회의실 화면 왼쪽에도 단체방과 같은 방 목록(같은 접힘 기준) — 폰은 위 탭 줄로 오가므로 숨긴다', () => {
  const meeting = readFileSync(new URL('../src/renderer/features/MeetingPage.tsx', import.meta.url), 'utf8')
  assert.match(meeting, /const isRoomListFolded = useIsRoomListFolded\(boxRef\)/)
  assert.match(meeting, /<div className="phone:hidden [^"]*max-md:hidden[^"]*">\s*<ChatRoomSide current=\{undefined\} isFolded=\{isRoomListFolded\} \/>/)
  // 회의실 화면에 놓인 목록: 방은 '보는 중'이 아니고(view === 'chat'일 때만), 누르면 단체방으로 가서 그 방을 연다
  const hooks = readFileSync(new URL('../src/renderer/features/chatRoomHooks.ts', import.meta.url), 'utf8')
  assert.match(hooks, /const isActive = isChatView && !isQuickView/)
  assert.match(hooks, /select: \(\) => openChatRoom\(room\)/)
})
