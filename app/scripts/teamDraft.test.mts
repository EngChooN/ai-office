// 말로 적어 팀·직원 만들기: AI가 준 초안을 다듬는 규칙
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkTeamDraftInput, parseTeamDraft, TEAM_DRAFT_MAX, TEAM_REQUEST_MAX, teamDraftPrompt } from '../src/shared/teamDraft.ts'
import { checkArgs, V2_METHODS } from '../src/main/remote/v2.ts'

const free = [{ id: 'a1', name: '민지', role: '마케터' }]
const person = (x: object = {}) => ({ staffId: null, name: '하늘', role: '마케터', duty: '글을 써요', guide: '- 친근하게' , ...x })
const answer = (x: object) => JSON.stringify({ name: '홍보팀', description: '홍보해요', members: [person()], ...x })

test('앞뒤에 말이 붙거나 코드 블록으로 감싼 답도 읽고, 못 읽는 답은 null', () => {
  assert.equal(parseTeamDraft('네!\n```json\n' + answer({}) + '\n```', [], [])?.members[0].name, '하늘')
  for (const bad of ['', '모르겠어요', '{"name":', answer({ members: [] }), answer({ members: [{ name: '직무 없음' }] }), '[]']) assert.equal(parseTeamDraft(bad, [], []), null, bad)
})

test('기존 직원은 팀 없는 사람만 쓰고 이름·직무는 앱의 값을 쓴다. 모르는 id는 새 직원으로 본다', () => {
  const d = parseTeamDraft(answer({ members: [person({ staffId: 'a1', name: '가짜', role: '사장' }), person({ staffId: 'a1' }), person({ staffId: 'nope' })] }), free, ['민지'])!
  assert.deepEqual(d.members.map((m) => [m.staffId, m.name, m.role, m.guide]), [['a1', '민지', '마케터', ''], [null, '하늘', '마케터', '- 친근하게']])
})

test('이름이 겹치면 숫자를 붙이고, 사람 수와 글 길이를 막는다', () => {
  const d = parseTeamDraft(answer({ name: '가'.repeat(99), members: Array.from({ length: 9 }, () => person({ guide: 'x'.repeat(9999) })) }), [], ['하늘'])!
  assert.deepEqual(d.members.map((m) => m.name), ['하늘2', '하늘3', '하늘4', '하늘5', '하늘6'])
  assert.equal(d.members.length, TEAM_DRAFT_MAX)
  assert.equal(d.name.length, 40)
  assert.equal(d.members[0].guide.length, 2000)
})

test('입력: 빈 글은 거절, 바꿀 점이 있을 때만 지금 초안을 함께 보낸다', () => {
  for (const bad of [null, [], 'x', {}, { request: '  ' }, { request: 3 }]) assert.equal(checkTeamDraftInput(bad), null)
  const draft = { name: '홍보팀', description: '', members: [person()] }
  assert.equal(checkTeamDraftInput({ request: '홍보', draft })?.draft, undefined)
  const both = checkTeamDraftInput({ request: 'x'.repeat(9999), draft, change: '한 명만' })!
  assert.equal(both.request.length, TEAM_REQUEST_MAX)
  assert.equal(both.draft?.members.length, 1)
  assert.match(teamDraftPrompt(both, free, ['민지']), /한 명만[\s\S]*a1/)
  assert.doesNotMatch(teamDraftPrompt({ request: '홍보' }, [], []), /지금 초안/)
})

test('휴대폰에서도 부를 수 있다', () => {
  assert.equal(V2_METHODS.draftTeam.cls, 'R')
  assert.equal(checkArgs(V2_METHODS.draftTeam.args, [{ request: '홍보' }]), null)
})
