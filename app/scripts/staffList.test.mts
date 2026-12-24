// 직원 목록(2.0 staff): 두 구역·급한 순·거르기(찾기·상태·팀)·요약 숫자 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_FILTER, PRESENCE_DOT_CLASS, TEAM_NONE, badgeKindOf, heldStaffIds, isFilterOn, matchesStaff, shownHold, splitStaff, statusCounts } from '../src/renderer/features/staffView.ts'

type S = Parameters<typeof splitStaff>[0][number]
const mk = (id: string, status: S['status'], o: Partial<S> = {}): S => ({ id, name: id, role: '디자이너', status, statusSince: 0, awaitingTeam: false, approvals: [], teamId: null, ...o })
const ap = { id: 'a' } as S['approvals'][number]

test('확인 기다림·문제는 처리 대기 구역, 나머지는 급한 순(일하는 중 → 팀원 기다림 → 쉬는 중 → 퇴근)', () => {
  const list = [mk('rest', 'idle'), mk('off', 'offline'), mk('lead', 'idle', { awaitingTeam: true }), mk('err', 'error'), mk('work', 'working'), mk('wait', 'waiting')]
  const { need, rest } = splitStaff(list)
  assert.deepEqual(need.map((s) => s.id), ['wait', 'err'])
  assert.deepEqual(rest.map((s) => s.id), ['work', 'lead', 'rest', 'off'])
})

test('같은 상태면 오래 기다린 직원부터', () => {
  const { need } = splitStaff([mk('b', 'waiting', { statusSince: 200 }), mk('a', 'waiting', { statusSince: 100 })])
  assert.deepEqual(need.map((s) => s.id), ['a', 'b'])
})

test('결재가 남아 있으면 상태가 바뀌기 전이어도 확인 기다림', () => {
  assert.equal(badgeKindOf(mk('x', 'working', { approvals: [ap] })), 'wait')
  assert.equal(badgeKindOf(mk('x', 'error', { approvals: [ap] })), 'err')
  assert.equal(badgeKindOf(mk('x', 'netWait')), 'net')
})

test('거르기: 이름·직무(보이는 이름 포함) 찾기, 상태, 팀·팀 없음', () => {
  const teams = [{ id: 't1' }]
  const a = mk('김분석', 'working', { role: '리서처', teamId: 't1' })
  const b = mk('한색감', 'idle', { teamId: 'gone' })
  assert.equal(matchesStaff(a, { ...EMPTY_FILTER, query: '분석' }, 'Researcher', teams), true)
  assert.equal(matchesStaff(a, { ...EMPTY_FILTER, query: 'research' }, 'Researcher', teams), true)
  assert.equal(matchesStaff(a, { ...EMPTY_FILTER, status: 'rest' }, '', teams), false)
  assert.equal(matchesStaff(a, { ...EMPTY_FILTER, team: 't1' }, '', teams), true)
  assert.equal(matchesStaff(a, { ...EMPTY_FILTER, team: TEAM_NONE }, '', teams), false)
  // 없어진 팀 id를 가진 직원은 '팀 없음'
  assert.equal(matchesStaff(b, { ...EMPTY_FILTER, team: TEAM_NONE }, '', teams), true)
  assert.equal(isFilterOn(EMPTY_FILTER), false)
  assert.equal(isFilterOn({ ...EMPTY_FILTER, query: ' ' }), false)
})

test('요약 숫자: 팀원 기다림·인터넷 기다림은 일하는 중, 퇴근은 쉬는 중', () => {
  const n = statusCounts([mk('a', 'working'), mk('b', 'netWait'), mk('c', 'idle', { awaitingTeam: true }), mk('d', 'offline'), mk('e', 'waiting'), mk('f', 'error')])
  assert.deepEqual(n, { wait: 1, err: 1, work: 3, held: 0, rest: 1 })
})

test('요약 숫자·점 색: 진행 줄이 오류로 끝난 쉬는 중 직원은 문제 생김으로 센다 (사무실 범례와 같게)', () => {
  const failed = { ...mk('g', 'idle'), progress: { state: 'error' } } as unknown as ReturnType<typeof mk>
  assert.deepEqual(statusCounts([failed, mk('h', 'idle')]), { wait: 0, err: 1, work: 0, held: 0, rest: 1 })
  assert.equal(PRESENCE_DOT_CLASS[badgeKindOf(failed)], 'bg-(--err)')
  assert.equal(PRESENCE_DOT_CLASS[badgeKindOf(mk('a', 'idle'), true)], 'bg-(--wait)')
})

test('한도로 보류: 쉬는 중인 직원만 held로 바뀌고 따로 센다, 일하는 중·확인·퇴근은 그대로', () => {
  const held = heldStaffIds([{ staffId: 'a' }, { staffId: 'b' }, { staffId: 'c' }, { staffId: 'd' }])
  assert.equal(badgeKindOf(mk('a', 'idle'), true), 'held')
  assert.equal(badgeKindOf(mk('a', 'idle')), 'rest')
  assert.equal(badgeKindOf(mk('b', 'working'), true), 'work')
  assert.equal(badgeKindOf(mk('d', 'offline'), true), 'off')
  const list = [mk('a', 'idle'), mk('b', 'working'), mk('c', 'waiting'), mk('d', 'offline'), mk('e', 'idle')]
  assert.deepEqual(statusCounts(list, held), { wait: 1, err: 0, work: 1, held: 1, rest: 2 })
  assert.equal(matchesStaff(mk('a', 'idle'), { ...EMPTY_FILTER, status: 'held' }, '', [], held), true)
  assert.equal(matchesStaff(mk('a', 'idle'), { ...EMPTY_FILTER, status: 'rest' }, '', [], held), false)
  // 보류는 쉬는 중보다 위
  assert.deepEqual(splitStaff([mk('a', 'idle'), mk('z', 'idle')], heldStaffIds([{ staffId: 'z' }])).rest.map((s) => s.id), ['z', 'a'])
})

test('보류 표시(shownHold)는 직원 목록 배지와 같은 우선순위 — 결재가 남으면 확인 기다림이 먼저 (사무실 말풍선도 같은 함수)', () => {
  const h = { id: 't1' }
  assert.equal(shownHold({ ...mk('a', 'idle'), progress: null }, h), h)
  assert.equal(shownHold({ ...mk('a', 'idle', { approvals: [ap] }), progress: null }, h), null)
  assert.equal(badgeKindOf(mk('a', 'idle', { approvals: [ap] }), true), 'wait')
  assert.equal(shownHold({ ...mk('a', 'working'), progress: null }, h), null)
  assert.equal(shownHold({ ...mk('a', 'idle', { awaitingTeam: true }), progress: null }, h), null)
  assert.equal(shownHold({ ...mk('a', 'offline'), progress: null }, h), null)
  assert.equal(shownHold({ ...mk('a', 'idle'), progress: { state: 'error' } } as Parameters<typeof shownHold>[0], h), null) // 진행 줄 오류 = 문제 생김
  assert.equal(shownHold({ ...mk('a', 'idle'), progress: null }, null), null)
  // 쉬는 중인데 진행 줄만 오류: 목록 배지도 패널·사무실처럼 '문제 생김' (보류로 보이지 않는다)
  const errIdle = { ...mk('a', 'idle'), progress: { state: 'error' } } as Parameters<typeof shownHold>[0]
  assert.equal(badgeKindOf(errIdle, true), 'err')
  assert.equal(badgeKindOf(errIdle), 'err')
})
