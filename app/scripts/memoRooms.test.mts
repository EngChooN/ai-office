// 메모에서 일을 시킬 방 목록과 방 제목 (memo.md 3-5 '시킬 곳 고르기' ③·⑤)
import test from 'node:test'
import assert from 'node:assert/strict'
import { assignRooms, memoRoomTitle } from '../src/renderer/features/memo/memoRooms.ts'
import type { ChatGroup, Lab, Staff, Team } from '../src/shared/types.ts'

const team = (id: string, leadId: string | null, x: object = {}) => ({ id, name: id, leadId, kind: 'hired', color: '', ...x }) as unknown as Team
const lab = (id: string, leadId: string | null, x: object = {}) => ({ id, name: id, leadId, memberIds: [], ...x }) as unknown as Lab
const group = (id: string, x: object = {}) => ({ id, name: id, color: '', teamIds: [], labIds: [], ...x }) as unknown as ChatGroup
const person = (id: string) => ({ id, name: id }) as unknown as Staff
const list = (x: Partial<Parameters<typeof assignRooms>[0]>) => assignRooms({ teams: [], labs: [], groups: [], staff: [], heldIds: new Set(), last: '', ...x })

test('순서: 팀 → 프로젝트 → 여러 팀, 지난번 방만 맨 위. 외부 묶음·연습 방은 뺀다', () => {
  const x = {
    teams: [team('개발', '가'), team('외부', '가', { kind: 'project' }), team('연습', '가', { isPractice: true }), team('디자인', '나')],
    labs: [lab('앱', '나'), lab('연습랩', '나', { isPractice: true })],
    groups: [group('출시', { teamIds: ['개발', '디자인'], leadTeamId: '디자인' })],
    staff: [person('가'), person('나')],
  }
  assert.deepEqual(list(x).map((r) => [r.room, r.kind, r.lead?.id]), [['개발', 'team', '가'], ['디자인', 'team', '나'], ['lab:앱', 'lab', '나'], ['group:출시', 'group', '나']])
  assert.deepEqual(list({ ...x, last: 'lab:앱' }).map((r) => r.room), ['lab:앱', '개발', '디자인', 'group:출시'])
  assert.deepEqual(list({ ...x, last: 'lab:없어짐' }).map((r) => r.room), ['개발', '디자인', 'lab:앱', 'group:출시'])
})

test('못 고르는 방: 리더 없음(퇴사한 리더·주 팀 없는 옛 단체방 포함)과 한도로 보류 — 제자리에 둔다', () => {
  const rooms = list({
    teams: [team('빈팀', null), team('퇴사', '없는직원'), team('보류', '가'), team('보통', '나')],
    groups: [group('옛방', { teamIds: ['보류', '보통'] })],
    staff: [person('가'), person('나')],
    heldIds: new Set(['가']),
  })
  assert.deepEqual(rooms.map((r) => [r.name, r.blocked]), [['빈팀', 'noLead'], ['퇴사', 'noLead'], ['보류', 'leadHeld'], ['보통', null], ['옛방', 'noLead']])
})

test('방 제목: 종류대로, 전체 방·없어진 방·빠른 대화·예전 PC(값 없음)는 빈 글', () => {
  assert.deepEqual([memoRoomTitle('t1', '개발팀'), memoRoomTitle('lab:l', '앱 개편'), memoRoomTitle('group:g', '출시 준비')], ['개발팀 방', '앱 개편 프로젝트 방', '출시 준비 단체방'])
  assert.deepEqual([memoRoomTitle('', null), memoRoomTitle('t1', null), memoRoomTitle('quick:s', '이름'), memoRoomTitle(undefined, undefined)], ['', '', '', ''])
})
