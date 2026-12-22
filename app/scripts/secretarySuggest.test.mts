// 예시 칸 제안: 기록에서 후보 뽑기 · 하루 한 번 · 숨김/고정 예시 · AI 답 검사
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { collectSuggestions, markAsked, parseSuggest, suggestDue, suggestPrompt, suggestState, type SuggestSnap } from '../src/main/secretarySuggest.ts'
import { collectBrief, parsePolish } from '../src/main/secretaryBrief.ts'
import { LANGS, setLang } from '../src/shared/i18n/index.ts'
import officeMsg from '../src/shared/i18n/dict/officeMsg.ts'
import { isSuggestText, pickSuggestions, suggestAsk, suggestAskSecretary, suggestLabel } from '../src/shared/suggest.ts'

const H = 3_600_000
const D = 24 * H
const now = new Date('2026-12-22T10:00:00').getTime()
const staff = (id: string, over: object = {}) => ({ id, name: id, kind: 'hired', status: 'idle', approvals: [], ...over })
const task = (id: string, title: string, over: object = {}) => ({ id, title, detail: '', status: 'done', result: '', assigneeId: 's1', createdAt: now - 2 * D, updatedAt: now - H, ...over })
const pick = (over: object) => collectSuggestions({ staff: [staff('s1'), staff('s2')], tasks: [], ...over } as unknown as SuggestSnap, now)
const fail = (reason = '프로그램이 멈췄습니다', ago = H) => ({ status: 'todo', failure: { at: now - ago, reason } })
const keys = (list: { kind: string; title: string }[]) => list.map((x) => `${x.kind}:${x.title}`)

test('멈춘 일: 오류로 멈춘 카드와 하다 만 카드만 — 시작 전·한도 대기·줄 선 일·오래된 것·그만둔 일은 뺀다', () => {
  const stopped = { status: 'todo', history: [{ state: 'working', at: now - 3 * H }, { state: 'queued', at: now - 2 * H }] }
  const list = pick({
    staff: [staff('s1', { queuedTaskIds: ['line'] }), staff('s2')],
    planHold: { isHeld: true, items: [{ kind: 'task', id: 'held', label: '', staffId: 's1', heldAt: 0 }] },
    tasks: [
      task('f', '가격표 고치기', fail()),
      task('st', '배너 시안 만들기', stopped),
      task('new', '아직 시작 안 한 일', { status: 'todo' }),
      task('held', '한도로 기다리는 일', stopped),
      task('line', '차례를 기다리는 일', stopped),
      task('old', '지난달에 멈춘 일', fail('x', 8 * D)),
      task('pr', '연습 업무 하나', { ...fail(), isPractice: true }),
      task('big', '홈페이지 새로 만들기', { status: 'doing' }),
      task('c', '홈페이지 첫 화면', { ...fail('x', 3 * H), parentId: 'big' }),
    ],
  })
  assert.deepEqual(keys(list), ['stuck:가격표 고치기', 'stuck:배너 시안 만들기', 'stuck:홈페이지 새로 만들기'])
})

test('멈춘 일을 이미 다시 맡겼으면 더 권하지 않는다', () => {
  assert.deepEqual(pick({ tasks: [task('f', '가격표 고치기', fail()), task('n', '‘가격표 고치기’ 업무가 멈춰 있어요. 왜 멈췄는지 확인하고 이어서 끝내 주세요', { status: 'doing', createdAt: now - 1000 })] }), [])
})

test('자주 시키는 일: 숫자만 다른 비슷한 지시 두 번부터, 지난 지시를 그대로 채운다', () => {
  const tasks = [
    task('a', '12월 1주 매출 보고서 정리', { createdAt: now - 9 * D, updatedAt: now - 9 * D }),
    task('b', '12월 2주 매출 보고서 정리', { detail: '12월 2주 매출 보고서 정리\n표로 만들어 주세요', updatedAt: now - 5 * D }),
    task('c', '로고 색 고르기', { updatedAt: now - 5 * D }),
    task('d1', '확인해 줘', { updatedAt: now - 5 * D }),
    task('d2', '확인해 줘', { updatedAt: now - 5 * D }),
  ]
  const list = pick({ tasks })
  assert.deepEqual(keys(list), ['repeat:12월 2주 매출 보고서 정리'])
  assert.equal(suggestAsk(list[0]), '12월 2주 매출 보고서 정리\n표로 만들어 주세요')
  // 마지막 것이 진행 중 · 예약으로 이미 도는 일 · 직원이 만든 카드 · 하위 업무는 뺀다
  assert.deepEqual(pick({ tasks: [tasks[0], { ...tasks[1], status: 'doing' }] }), [])
  assert.deepEqual(pick({ tasks: tasks.slice(0, 2), schedules: [{ label: '매출 보고서 정리', instruction: '' }] }), [])
  assert.deepEqual(pick({ tasks: [tasks[0], { ...tasks[1], room: 'team:1' }] }), [])
  assert.deepEqual(pick({ tasks: [tasks[0], { ...tasks[1], parentId: 'x' }] }), [])
  // 너무 긴 지시는 자르지 않고 '지난번처럼'
  const long = pick({ tasks: [tasks[0], { ...tasks[1], detail: '가'.repeat(500) }] })
  assert.match(suggestAsk(long[0]), /^지난번 ‘12월 2주 매출 보고서 정리’ 업무처럼/)
})

test('제안으로 맡긴 일끼리 비슷하다고 다시 묶이지 않는다 (4개 언어)', () => {
  for (const lang of LANGS) {
    setLang(lang)
    for (const kind of ['stuck', 'repeat', 'next'] as const) assert.ok(isSuggestText(suggestAsk({ key: 'k', kind, title: 'ABC', staffId: null })), `${lang} ${kind}`)
  }
  setLang('ko')
  assert.equal(isSuggestText('매출 보고서 정리'), false)
})

test('다음 단계: 사흘 안에 끝난, 대표가 시킨 일만 — 그만둔 일·결과 없는 일은 뺀다', () => {
  const list = pick({
    tasks: [
      task('ok', '로그인 고치기', { result: '고쳤어요. 남은 일: 시험' }),
      task('empty', '결과 없는 일', {}),
      task('quit', '그만둔 일', { result: officeMsg['officeMsg.taskQuitResult'].ko }),
      task('old', '지난주 일', { result: '끝', updatedAt: now - 4 * D }),
    ],
  })
  assert.deepEqual(keys(list), ['next:로그인 고치기'])
})

test('세 종류를 번갈아 놓아 세 칸 화면에도 모두 나온다. 방에서는 그 방 직원 것만', () => {
  const list = pick({
    tasks: [
      task('f1', '가격표 고치기', fail()),
      task('f2', '배너 시안 만들기', fail()),
      task('r1', '주간 매출 정리하기', { createdAt: now - 9 * D, updatedAt: now - 9 * D }),
      task('r2', '주간 매출 정리하기', { updatedAt: now - 5 * D }),
      task('n', '로그인 화면 손보기', { result: '고쳤어요', assigneeId: 's2' }),
    ],
  })
  assert.deepEqual(list.map((x) => x.kind), ['stuck', 'repeat', 'next', 'stuck'])
  const state = suggestState(list, null, false)
  assert.equal(pickSuggestions(state, false, { max: 3 })?.length, 3)
  assert.deepEqual(pickSuggestions(state, false, { max: 3, staffIds: new Set(['s2']) })?.map((x) => x.kind), ['next'])
  assert.deepEqual(pickSuggestions(state, false, { max: 3, kinds: ['repeat'] })?.map((x) => x.kind), ['repeat'])
  assert.ok(!('source' in state.items[0]), '자료 글은 화면으로 보내지 않는다')
})

test('처음 쓰는 사람·연습 중·옛 PC는 고정 예시(null), 기록은 있는데 제안이 없으면 숨김(빈 목록)', () => {
  assert.equal(pickSuggestions(undefined, false, { max: 3 }), null)
  assert.equal(pickSuggestions({ isFirst: true, items: [] }, false, { max: 3 }), null)
  assert.equal(pickSuggestions({ isFirst: false, items: [] }, true, { max: 3 }), null)
  assert.deepEqual(pickSuggestions({ isFirst: false, items: [] }, false, { max: 3 }), [])
})

test('비밀값은 자르기 전에 가린다 — 제목·지난 지시·AI 자료', () => {
  const key = 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789'
  const list = pick({
    tasks: [
      task('f', `결제 연결 ${key}`, fail(`열쇠 ${key} 오류`)),
      task('r1', '주간 매출 정리하기', { createdAt: now - 9 * D, updatedAt: now - 9 * D }),
      task('r2', '주간 매출 정리하기', { detail: `주간 매출 정리하기 ${key}`, updatedAt: now - 5 * D }),
      task('n', '로그인 화면 손보기', { result: `${'가'.repeat(230)}${key}${'나'.repeat(600)}` }),
    ],
  })
  assert.equal(list.length, 3)
  assert.ok(!/sk-ant|abcdefgh/.test(JSON.stringify(list) + suggestPrompt(list)))
})

test('AI는 하루 한 번 이하, 새 후보가 있을 때만 — 실패한 날도 다시 부르지 않는다', () => {
  const one = pick({ tasks: [task('f', '가격표 고치기', fail())] })
  const two = pick({ tasks: [task('f', '가격표 고치기', fail()), task('g', '배너 시안 만들기', fail())] })
  assert.equal(suggestDue([], null, now), false)
  assert.equal(suggestDue(one, null, now), true)
  const asked = markAsked(one, null, now)
  assert.equal(suggestDue(one, asked, now + H), false)
  assert.equal(suggestDue(two, asked, now + H), false, '같은 날은 새 후보가 생겨도')
  assert.equal(suggestDue(one, asked, now + D), false, '다음 날이라도 새 후보가 없으면')
  assert.equal(suggestDue(two, asked, now + D), true)
  assert.equal(suggestDue(one, asked, now + D, 'en'), true, '언어를 바꾸면 다음 날 다시')
  // 사라진 후보의 글은 버리고 남은 후보의 글은 이어 쓴다
  const next = markAsked(two, { ...asked, lines: { [one[0].key]: { label: '가격표 이어서' }, gone: { label: 'x' } } }, now + D)
  assert.deepEqual(next.lines, { [one[0].key]: { label: '가격표 이어서' } })
})

test('AI 답 검사: 링크·개발 말·없는 숫자·위험한 권유는 버리고 규칙 문구가 남는다', () => {
  const list = pick({ tasks: [task('n', '로그인 화면 손보기', { result: '고쳤어요. 남은 일: 휴대폰 3대에서 확인' })] })
  const parse = (row: object) => parseSuggest(list, JSON.stringify([{ key: 's1', ...row }]))[list[0].key]
  const good = { label: '로그인 화면 휴대폰 확인', ask: '로그인 화면을 휴대폰 3대에서 확인해 주세요' }
  assert.deepEqual(parse(good), good)
  assert.equal(parse({ ...good, ask: '휴대폰 5대에서 확인해 주세요' }), undefined)
  assert.equal(parse({ ...good, ask: '옛 로그인 화면을 삭제해 주세요' }), undefined)
  assert.equal(parse({ ...good, ask: 'LoginPage.tsx 파일을 확인해 주세요' }), undefined)
  assert.equal(parse({ ...good, label: '[여기](https://a.b)' }), undefined)
  assert.equal(parse({ label: good.label }), undefined, '다음 단계는 채울 글도 있어야 한다')
  assert.deepEqual(parseSuggest(list, "You've hit your limit"), {})
  assert.deepEqual(parseSuggest(list, '[null, {"key":"s9","label":"없는 번호예요"}]'), {})
  const two = pick({ tasks: [task('n', '로그인 화면 손보기', { result: '휴대폰 3대' }), task('m', '가격표 고치기', { result: '휴대폰 3대' })] })
  assert.equal(Object.keys(parseSuggest(two, JSON.stringify([{ key: 's1', ...good }, { key: 's2', ...good }]))).length, 1, '같은 이름은 하나만')
  // 멈춘 일은 버튼 이름만 바꾸고, 채울 글은 정해진 문구 그대로
  const stuck = pick({ tasks: [task('f', '가격표 고치기', fail())] })
  assert.deepEqual(Object.values(parseSuggest(stuck, '[{"key":"s1","label":"가격표 이어서 고치기","ask":"아무 말이나 채웁니다"}]')), [{ label: '가격표 이어서 고치기' }])
})

test('요약과 한 번에 부른 답 하나에서 각자 자기 줄만 꺼낸다', () => {
  const tasks = [task('n', '로그인 화면 손보기', { result: '로그인이 풀리던 문제를 고쳤어요.' })]
  const list = pick({ tasks })
  const brief = collectBrief({ staff: [staff('s1')], tasks } as never, now - 10 * H, now)
  const raw = '[{"key":"d1","text":"이제 로그인이 풀리지 않아요."},{"key":"s1","label":"로그인 이어서 확인","ask":"로그인 화면이 잘 되는지 한 번 더 확인해 주세요"}]'
  assert.deepEqual([...parsePolish(brief, raw)], [['d1', '이제 로그인이 풀리지 않아요.']])
  assert.equal(parseSuggest(list, raw)[list[0].key].label, '로그인 이어서 확인')
})

test('다듬은 글은 화면 언어가 같을 때만 — 다르면 그 언어의 규칙 문구', () => {
  const list = pick({ tasks: [task('n', '로그인 화면 손보기', { result: '고쳤어요' })] })
  const [s] = suggestState(list, { day: '', lang: 'ko', seen: [], lines: { [list[0].key]: { label: '로그인 확인', ask: '로그인을 확인해 주세요' } } }, false).items
  assert.equal(suggestLabel(s), '로그인 확인')
  assert.equal(suggestAskSecretary(s), '직원에게 이 일을 맡겨 줘: 로그인을 확인해 주세요')
  setLang('en')
  assert.equal(suggestLabel(s), 'Next step after “로그인 화면 손보기”')
  setLang('ko')
})

test('비서 칩은 누르면 채우기만 하고 바로 보내지 않는다', () => {
  const src = fs.readFileSync(new URL('../src/renderer/features/secretary/SecretaryChat.tsx', import.meta.url), 'utf8')
  const chips = src.slice(src.indexOf('export function ExampleChips'), src.indexOf('function BriefOff'))
  assert.match(chips, /onPick\(x\.fill\)/)
  assert.doesNotMatch(chips, /secretaryAsk|askSecretary/)
})
