// 말로 적어 만들기·바꾸기: 프로젝트 초안, 업무 지침, 직원 설정 — AI 답 검사와 만들 계획 검사
import assert from 'node:assert/strict'
import test from 'node:test'
import { lineDiff } from '../src/shared/lineDiff.ts'
import { checkStart } from '../src/shared/office3dStarts.ts'
import { checkProjectDraftInput, parseProjectDraft, PROJECT_TASKS_MAX, projectDraftPrompt } from '../src/shared/projectDraft.ts'
import { checkGuideInput, GUIDE_MAX, parseGuide, parseStaffChange, staffChangePrompt, type StaffNow, type StaffOptions } from '../src/shared/staffTalk.ts'

const staff = [{ id: 's1', name: '하늘', role: '마케터' }]

test('프로젝트 초안: 앞뒤 말은 버리고, 사람이 빠지거나 겹쳐도 할 일의 담당이 맞는다', () => {
  const d = parseProjectDraft(
    '네!\n```json\n' +
      JSON.stringify({
        kind: 'shop',
        name: '빵집 알리기',
        goal: '첫 손님 백 명',
        members: [{ staffId: 's1' }, { name: '', role: '' }, { name: '하늘', role: '디자이너', guide: '- 시안 두 개' }, { staffId: 's1' }],
        tasks: [
          { title: '계획', by: 0 },
          { title: '없는 사람 일', by: 1 },
          { title: '그림', by: 2 },
          { title: '겹친 사람 일', by: 3 },
          { title: '엉뚱한 차례', by: 99 },
          { title: '  ' },
        ],
      }) +
      '\n```',
    staff,
  )
  assert.ok(d)
  assert.equal(d.kind, 'shop')
  // 새 사람 이름은 지금 있는 직원과 겹치지 않게
  assert.deepEqual(d.members.map((m) => [m.staffId, m.name]), [['s1', '하늘'], [null, '하늘2']])
  assert.deepEqual(d.tasks.map((x) => x.by), [0, 0, 1, 0, 0])
})

test('프로젝트 초안: 이름·사람·할 일 중 하나라도 없으면 버린다', () => {
  const full = { kind: '??', name: 'a', members: [{ name: 'b', role: 'c' }], tasks: Array.from({ length: 20 }, (_, i) => ({ title: `${i}` })) }
  const d = parseProjectDraft(JSON.stringify(full), [])
  assert.equal(d?.kind, 'free')
  assert.equal(d?.tasks.length, PROJECT_TASKS_MAX)
  for (const k of ['name', 'members', 'tasks']) assert.equal(parseProjectDraft(JSON.stringify({ ...full, [k]: undefined }), []), null, k)
  assert.equal(parseProjectDraft('죄송해요', []), null)
})

test('프로젝트 입력: 바꿔 달라는 말이 있을 때만 지금 초안을 싣는다', () => {
  assert.equal(checkProjectDraftInput({ request: ' ' }), null)
  const draft = { kind: 'app', name: 'n', goal: 'g', members: [{ staffId: null, name: 'a', role: 'r', duty: 'd', guide: 'x' }], tasks: [{ title: 't', detail: '', doneWhen: '', by: 0 }] }
  assert.deepEqual(checkProjectDraftInput({ request: 'r', draft }), { request: 'r' })
  const input = checkProjectDraftInput({ request: 'r', draft, change: '줄여 줘' })
  assert.deepEqual(input?.draft, draft)
  assert.match(projectDraftPrompt(input!, staff), /줄여 줘/)
})

test('만들 계획: 할 일이 없으면 거절하고, 이상한 값은 버린다', () => {
  assert.equal(checkStart({ key: 'free', what: 'x', plan: { goal: '', memberIds: [], tasks: [] } }), null)
  assert.equal(checkStart({ key: 'free', what: 'x', plan: 'no' }), null)
  const ok = checkStart({ key: 'shop', what: 'x', plan: { goal: ' g ', memberIds: ['s1', 3], tasks: [{ title: ' t ', detail: 'd', doneWhen: 'w', staffId: 's1' }, null, { title: '' }] } })
  assert.deepEqual(ok?.plan, { goal: 'g', memberIds: ['s1'], tasks: [{ title: 't', detail: 'd', doneWhen: 'w', staffId: 's1' }] })
})

test('업무 지침: 코드 블록을 벗기고, 비었으면 버리고, 길이를 지킨다', () => {
  assert.equal(parseGuide('```\n- 짧게\n- 친절하게\n```'), '- 짧게\n- 친절하게')
  assert.equal(parseGuide('  '), null)
  assert.equal(parseGuide('가'.repeat(GUIDE_MAX + 5))?.length, GUIDE_MAX)
  assert.equal(checkGuideInput({ request: '', guide: 'a' }), null)
})

const now: StaffNow = { name: '하늘', role: '마케터', guide: '- 먼저 묻기', provider: 'claude', model: 'default', effort: 'default', memory: 'normal', fast: false, isAutonomous: false, teamId: 't1' }
const options: StaffOptions = { models: ['default', 'haiku', 'opus'], teams: [{ id: 't1', name: '홍보' }], providers: ['claude'] }
const change = (set: unknown, cant: unknown = []) => parseStaffChange(JSON.stringify({ set, cant }), now, options)

test('직원 설정: 지금과 다른 값만, 고를 수 있는 값만 남긴다', () => {
  assert.deepEqual(change({ name: '하늘', guide: '- 먼저 묻기', model: 'default', memory: 'normal', fast: false, teamId: 't1' })?.set, {})
  assert.deepEqual(change({ model: 'gpt-x', effort: 'huge', memory: 7, fast: 'yes', teamId: 'nope', provider: 'codex' })?.set, {})
  assert.deepEqual(change({ isAutonomous: true, effort: 'high', teamId: null })?.set, { isAutonomous: true, effort: 'high', teamId: null })
  assert.equal(parseStaffChange('음…', now, options), null)
})

test('직원 설정: 결재 방식·폴더·도구는 AI가 넣어도 버리고 못 바꾼다고만 알린다', () => {
  const r = change({ approvalMode: 'acceptEdits', cwd: '/', equipment: {} }, ['approval', 'folder', '이상한 값'])
  assert.deepEqual(r, { set: {}, cant: ['approval', 'folder'] })
})

test('직원 설정: AI 종류를 바꾸면 예전 AI의 모델은 같이 바꾸지 않는다', () => {
  const both = { ...options, providers: ['claude', 'codex'] as const }
  assert.deepEqual(parseStaffChange(JSON.stringify({ set: { provider: 'codex', model: 'opus' } }), now, both)?.set, { provider: 'codex' })
  assert.match(staffChangePrompt('덜 물어봐', now, options), /덜 물어봐/)
})

test('줄 견주기: 넣은 줄과 지운 줄만 표시하고, 이어 붙이면 원래 두 글이 된다', () => {
  const a = '- 하나\n- 둘\n- 셋'
  const b = '- 하나\n- 새 줄\n- 셋\n- 넷'
  const d = lineDiff(a, b)
  assert.deepEqual(d.map((x) => x.kind), ['same', 'del', 'add', 'same', 'add'])
  assert.equal(d.filter((x) => x.kind !== 'add').map((x) => x.text).join('\n'), a)
  assert.equal(d.filter((x) => x.kind !== 'del').map((x) => x.text).join('\n'), b)
})
