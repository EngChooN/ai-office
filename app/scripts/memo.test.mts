// 메모 공용 규칙 (shared/memo.ts) — 3-5 업무 만들기 표 · 3-6 상태 표 · 3-7 시킨 뒤 고침 · 줄 목록 검사
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMemoOpen, MEMO_STATE_ORDER, busyLineIds, editedLineIds, memoCountsOf, memoStateOf, memoTaskTitle, planMemoAssign, sanitizeMemoLines, type MemoLine, type MemoStatus } from '../src/shared/memo.ts'
import type { Task } from '../src/shared/types.ts'

const L = (id: string, kind: MemoLine['kind'], text: string, extra: Partial<MemoLine> = {}): MemoLine => ({ id, kind, indent: 0, text, ...(kind === 'todo' ? { checked: false } : {}), ...extra })
const none = new Set<string>()

// ── 3-6 상태 표 (한 행씩) ─────────────────────────────

type Card = Pick<Task, 'status' | 'work' | 'plan' | 'failure'>
const card = (p: Partial<Card> & { state?: NonNullable<Card['work']>['state'] }): Card => ({
  status: p.status ?? 'doing',
  work: p.state ? { state: p.state, waitingSince: p.state === 'awaitingUser' ? 1 : null, reviewCommit: null } : undefined,
  plan: p.plan ?? null,
  failure: p.failure,
})
const plan = (status: 'waiting' | 'approved', quitAt?: number) => ({ status, quitAt }) as unknown as Task['plan']

test('3-6 상태: 차례 기다림 — 담당이 다른 일을 하는 중', () => {
  assert.deepEqual(memoStateOf(card({ status: 'doing', state: 'working' }), { isWaitingTurn: true }), { state: 'waitingTurn', released: null, taskGone: false })
  // 할 일 칸 카드의 보드 상태는 늘 '대기'라 줄 선 증거가 아니다 — 줄에도 보관에도 없으면 멈춤 (아래 시험)
  assert.equal(memoStateOf(card({ status: 'todo', state: 'queued' })).state, 'stopped')
  assert.equal(memoStateOf(card({ status: 'todo', state: 'queued' }), { isHeld: true }).state, 'waitingTurn')
  assert.equal(memoStateOf(card({ status: 'doing', state: 'queued' })).state, 'waitingTurn')
})
test('3-6 상태: 계획 확인 필요 — 리더가 계획을 올림', () => {
  assert.equal(memoStateOf(card({ status: 'doing', state: 'awaitingUser', plan: plan('waiting') })).state, 'planReview')
})
test('3-6 상태: 진행 중', () => {
  assert.equal(memoStateOf(card({ status: 'doing', state: 'working' })).state, 'working')
  // 승인된 계획이 돌아가는 중도 진행 중
  assert.equal(memoStateOf(card({ status: 'doing', state: 'working', plan: plan('approved') })).state, 'working')
})
test('3-6 상태: 확인 필요 — 결재·질문을 올림', () => {
  assert.equal(memoStateOf(card({ status: 'doing', state: 'awaitingUser' })).state, 'needsReply')
})
test('3-6 상태: 검토 대기 — 보고가 와서 확인을 기다림', () => {
  assert.equal(memoStateOf(card({ status: 'review', state: 'review' })).state, 'review')
})
test('3-6 상태: 완료', () => {
  assert.equal(memoStateOf(card({ status: 'done', state: 'done' })).state, 'done')
})
test('3-6 상태: 실패 — 할 일로 돌아온 카드', () => {
  assert.equal(memoStateOf(card({ status: 'todo', state: 'queued', failure: { at: 1, reason: 'x' } })).state, 'failed')
})
test('3-6 상태: 취소·삭제 → 표시가 풀림 (카드가 없음)', () => {
  assert.deepEqual(memoStateOf(undefined, { end: 'none' }), { state: null, released: 'cancelled', taskGone: true })
  assert.deepEqual(memoStateOf(undefined, { end: 'cancelled' }), { state: null, released: 'cancelled', taskGone: true })
})
test('3-6 상태: 완료 후 정리로 카드가 사라진 것은 취소가 아니라 완료', () => {
  assert.deepEqual(memoStateOf(undefined, { end: 'cleaned' }), { state: 'done', released: null, taskGone: true })
})
test('3-6 상태: 그만두기 → 표시가 풀림, 되돌리면(그만둠 표시가 없어지면) 같은 상태로 돌아옴', () => {
  const doing = card({ status: 'doing', state: 'working' })
  assert.deepEqual(memoStateOf({ ...doing, status: 'done', work: { state: 'done', waitingSince: null, reviewCommit: null } }, { quitAt: 5 }), { state: null, released: 'quit', taskGone: false })
  // 승인된 기획을 그만둔 것은 plan.quitAt으로도 알아본다
  assert.equal(memoStateOf(card({ status: 'done', state: 'done', plan: plan('approved', 9) })).released, 'quit')
  assert.equal(memoStateOf(doing, { quitAt: null }).state, 'working')
})
test('3-6 상태: 우선순위 — 그만둠 > 실패 > 완료 > 검토 > 계획 > 확인 필요', () => {
  assert.equal(memoStateOf(card({ status: 'todo', failure: { at: 1, reason: '' }, state: 'queued' }), { quitAt: 1 }).released, 'quit')
  assert.equal(memoStateOf(card({ status: 'review', state: 'review', plan: plan('waiting') })).state, 'review')
})

test('시킨 일 수는 끝나지 않은 것만 센다 (완료·풀림은 제외)', () => {
  const s = (state: MemoStatus['state'], released: MemoStatus['released'] = null): MemoStatus => ({ state, released, taskGone: false })
  const c = memoCountsOf([s('working'), s('needsReply'), s('done'), s(null, 'cancelled'), s('waitingTurn')])
  assert.equal(c.open, 3)
  assert.deepEqual(c.byState, { working: 1, needsReply: 1, done: 1, waitingTurn: 1 })
})

// ── 3-5 업무 만들기 표 ────────────────────────────────

const plain = (lines: MemoLine[], lineIds: string[], mode: 'each' | 'bundle' = 'each', busy = none) => planMemoAssign({ noteTitle: '주간 메모', lines, lineIds, mode, busy })

test('3-5: 할 일 줄 1개 → 업무 1장, 이름은 그 줄의 글, 내용은 줄 + 딸린 설명', () => {
  const lines = [L('h', 'heading', '로그인'), L('a', 'todo', '버튼 색 고치기'), L('a1', 'text', '파랑으로', { indent: 1 }), L('b', 'todo', '다른 일')]
  const r = plain(lines, ['a'])
  assert.equal(r.drafts.length, 1)
  assert.equal(r.drafts[0].title, '버튼 색 고치기')
  assert.deepEqual(r.drafts[0].lineIds, ['a', 'a1'])
  assert.match(r.drafts[0].detail, /^메모 「주간 메모」 › 로그인\n\n- \[ \] 버튼 색 고치기\n {2}파랑으로$/)
})

test('3-5: 글만 고르면 1장 — 맨 위가 제목 줄이면 그 제목, 아니면 맨 윗줄', () => {
  const lines = [L('h', 'heading', '**큰** 계획'), L('p', 'text', '본문 한 줄'), L('q', 'text', '둘째')]
  assert.equal(plain(lines, ['h', 'p']).drafts[0].title, '큰 계획')
  assert.equal(plain(lines, ['p', 'q']).drafts[0].title, '본문 한 줄')
  assert.deepEqual(plain(lines, ['p', 'q']).drafts[0].lineIds, ['p', 'q'])
  assert.equal(plain(lines, ['p', 'q']).drafts.length, 1)
})

test('3-5: 할 일 여러 개 따로따로 → 줄마다 1장 (노트 순서)', () => {
  const lines = [L('a', 'todo', 'A'), L('b', 'todo', 'B'), L('c', 'todo', 'C')]
  const r = plain(lines, ['c', 'a', 'b'], 'each')
  assert.deepEqual(
    r.drafts.map((d) => d.title),
    ['A', 'B', 'C'],
  )
  assert.ok(r.drafts.every((d) => !d.bundle))
})

test('3-5: 할 일 여러 개 한 일로 묶기 → 1장, "첫 줄 외 n건", 내용은 체크 목록', () => {
  const lines = [L('a', 'todo', 'A'), L('b', 'todo', 'B'), L('c', 'todo', 'C')]
  const r = plain(lines, ['a', 'b', 'c'], 'bundle')
  assert.equal(r.drafts.length, 1)
  assert.equal(r.drafts[0].title, 'A 외 2건')
  assert.ok(r.drafts[0].bundle)
  assert.match(r.drafts[0].detail, /- \[ \] A\n- \[ \] B\n- \[ \] C$/)
})

test('3-5: 글 + 할 일 여러 개 따로따로 → 줄마다 1장, 함께 고른 글이 모든 업무에 붙고 달린 줄은 첫 업무에만', () => {
  const lines = [L('p', 'text', '배경 설명'), L('a', 'todo', 'A'), L('b', 'todo', 'B')]
  const r = plain(lines, ['p', 'a', 'b'], 'each')
  assert.equal(r.drafts.length, 2)
  assert.ok(r.drafts.every((d) => d.detail.includes('함께 고른 글\n배경 설명')))
  assert.deepEqual(r.drafts[0].lineIds, ['p', 'a'])
  assert.deepEqual(r.drafts[1].lineIds, ['b'])
})

test('3-5: 글 + 할 일 줄 1개 → 1장, 이름은 그 할 일 줄, 내용은 고른 글 전체', () => {
  const lines = [L('p', 'text', '배경'), L('a', 'todo', '이것 하기')]
  const r = plain(lines, ['p', 'a'])
  assert.equal(r.drafts.length, 1)
  assert.equal(r.drafts[0].title, '이것 하기')
  assert.match(r.drafts[0].detail, /배경\n- \[ \] 이것 하기$/)
})

test('3-5: 글 + 할 일 여러 개 한 일로 묶기 → 1장, 이름은 맨 위 제목 줄(없으면 맨 윗줄)', () => {
  const lines = [L('h', 'heading', '이번 주'), L('a', 'todo', 'A'), L('b', 'todo', 'B')]
  const r = plain(lines, ['h', 'a', 'b'], 'bundle')
  assert.equal(r.drafts.length, 1)
  assert.equal(r.drafts[0].title, '이번 주')
})

test('3-5: 업무 이름은 모양 기호를 빼고 80자까지, "외 n건"을 붙여도 80자', () => {
  assert.equal(memoTaskTitle('**굵게** 글').length, 4)
  const long = 'ㄱ'.repeat(200)
  assert.equal(memoTaskTitle(long).length, 80)
  const lines = [L('a', 'todo', long), L('b', 'todo', 'B')]
  assert.ok(plain(lines, ['a', 'b'], 'bundle').drafts[0].title.length <= 80)
  assert.match(plain(lines, ['a', 'b'], 'bundle').drafts[0].title, /외 1건$/)
})

test('3-5: 업무가 한 장일 때만 고친 이름을 쓴다', () => {
  const lines = [L('a', 'todo', 'A'), L('b', 'todo', 'B')]
  assert.equal(planMemoAssign({ noteTitle: 'n', lines, lineIds: ['a'], mode: 'each', busy: none, title: '내가 고침' }).drafts[0].title, '내가 고침')
  assert.equal(planMemoAssign({ noteTitle: 'n', lines, lineIds: ['a', 'b'], mode: 'each', busy: none, title: '내가 고침' }).drafts[0].title, 'A')
})

test('3-8: 이미 시킨 줄·체크한 줄·없는 줄은 뒤쪽에서도 뺀다', () => {
  const lines = [L('a', 'todo', 'A'), L('b', 'todo', 'B', { checked: true }), L('c', 'todo', 'C'), L('d', 'text', '글')]
  const r = plain(lines, ['a', 'b', 'c', 'x', 'd'], 'each', new Set(['a', 'd']))
  assert.deepEqual(
    r.drafts.map((d) => d.title),
    ['C'],
  )
  assert.deepEqual(r.rejected.map((x) => `${x.lineId}:${x.reason}`).sort(), ['a:duplicate', 'b:checked', 'd:duplicate', 'x:missing'])
  // 전부 막히면 업무가 없다
  assert.equal(plain(lines, ['a'], 'each', new Set(['a'])).drafts.length, 0)
})

test('3-8: 시킨 줄에 딸린 설명이 이미 다른 업무에 가 있으면 다시 보내지 않는다', () => {
  const lines = [L('a', 'todo', 'A'), L('a1', 'text', '설명', { indent: 1 })]
  const r = plain(lines, ['a'], 'each', new Set(['a1']))
  assert.deepEqual(r.drafts[0].lineIds, ['a'])
})

test('busyLineIds: 풀린 표시와 표시를 뗀 기록의 줄은 다시 시킬 수 있다', () => {
  const live: MemoStatus = { state: 'working', released: null, taskGone: false }
  const done: MemoStatus = { state: 'done', released: null, taskGone: false }
  const gone: MemoStatus = { state: null, released: 'cancelled', taskGone: true }
  const busy = busyLineIds([
    { link: { lineIds: ['a'], end: 'none' }, status: live },
    { link: { lineIds: ['b'], end: 'none' }, status: done },
    { link: { lineIds: ['c'], end: 'cancelled' }, status: gone },
    { link: { lineIds: ['d'], end: 'unmarked' }, status: done },
  ])
  assert.deepEqual([...busy].sort(), ['a', 'b'])
})

// ── 3-7 시킨 뒤 고침 ──────────────────────────────────

test('시킨 뒤 고침: 글자가 달라진 줄만 — 굵게만 바꾸거나 원래대로 되돌리면 아니다, 지운 줄은 세지 않는다', () => {
  const link = { baseLines: [{ id: 'a', text: '원래 글' }, { id: 'b', text: '둘째' }, { id: 'c', text: '셋째' }] }
  assert.deepEqual(editedLineIds(link, [L('a', 'text', '원래 글'), L('b', 'text', '둘째'), L('c', 'text', '셋째')]), [])
  assert.deepEqual(editedLineIds(link, [L('a', 'text', '**원래** 글'), L('b', 'text', '둘째')]), [])
  assert.deepEqual(editedLineIds(link, [L('a', 'text', '원래 글 고침'), L('b', 'text', '둘째')]), ['a'])
})

// ── 줄 목록 검사 ──────────────────────────────────────

test('줄 목록: 모양이 틀리거나 번호가 겹치면 거절 (번호를 몰래 새로 매기지 않는다)', () => {
  assert.ok(sanitizeMemoLines([{ id: 'a', kind: 'todo', indent: 1, text: 'x', checked: true }]))
  assert.equal(sanitizeMemoLines([{ id: 'a', kind: 'text', indent: 0, text: 'x' }, { id: 'a', kind: 'text', indent: 0, text: 'y' }]), null)
  assert.equal(sanitizeMemoLines([{ id: 'a', kind: 'quote', indent: 0, text: 'x' }]), null)
  assert.equal(sanitizeMemoLines([{ id: 'a', kind: 'text', indent: 2, text: 'x' }]), null)
  assert.equal(sanitizeMemoLines('nope'), null)
  assert.equal(sanitizeMemoLines([{ id: '', kind: 'text', indent: 0, text: '' }]), null)
})

test('3-6 상태: 멈춤 — 할 일 칸인데 줄에도 없고 보관 중도 아니면 아무도 하지 않는 것, 보관 중이면 차례 기다림 그대로', () => {
  const todo = card({ status: 'todo' })
  assert.deepEqual(memoStateOf(todo), { state: 'stopped', released: null, taskGone: false })
  assert.equal(memoStateOf(todo, { isHeld: true }).state, 'waitingTurn')
  assert.equal(memoStateOf(todo, { isWaitingTurn: true }).state, 'waitingTurn')
  // 실패·계획 확인·그만둠은 멈춤보다 앞선다
  assert.equal(memoStateOf(card({ status: 'todo', failure: { at: 1, reason: 'x' } as never })).state, 'failed')
  assert.equal(memoStateOf(todo, { quitAt: 1 }).state, null)
})
test('3-6 멈춤: 안 끝난 일로 세고 순서는 실패 다음', () => {
  const s = memoStateOf(card({ status: 'todo' }))
  assert.equal(isMemoOpen(s), true)
  assert.equal(memoCountsOf([s]).open, 1)
  assert.equal(memoCountsOf([s]).byState.stopped, 1)
  assert.equal(MEMO_STATE_ORDER.stopped, MEMO_STATE_ORDER.failed + 1)
  assert.ok(MEMO_STATE_ORDER.stopped < MEMO_STATE_ORDER.review)
})
