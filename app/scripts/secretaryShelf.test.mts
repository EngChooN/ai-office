// 비서 화면 카드 모음(확인 대기·완료·보관)·빠른 비서 찾기·사용량 단계 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { cardPhase, cardShownAt, doneRows, findHits, isCardWaiting, OLD_KEEP_MS, usageLevel, waitingRows } from '../src/shared/secretaryShelf.ts'
import { CARD_TTL_MS } from '../src/shared/secretaryTools.ts'
import type { Approval, SecretaryCard, SecretaryMessage, Staff, Task } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
const card = (id: string, status: SecretaryCard['status'], createdAt = NOW - 60_000, kind: SecretaryCard['kind'] = 'confirm'): SecretaryCard => ({
  id,
  kind,
  title: id,
  steps: [{ method: 'createTeam', label: 'a', detail: '', args: [], status: status === 'failed' ? 'failed' : 'pending' }],
  risk: 'normal',
  warnings: [],
  status,
  createdAt,
})
const msg = (id: number, c?: SecretaryCard, approvalIds?: string[]): SecretaryMessage => ({ id, ts: NOW - 100_000 + id, role: 'secretary', text: '', ...(c ? { card: c } : {}), ...(approvalIds ? { approvalIds } : {}) })
const approval = (id: string): Approval => ({ id, staffId: 's1', toolName: 'Bash', summary: 'ls', createdAt: NOW - 3_600_000 })

test('cardPhase: 10분이 지난 확인 대기는 오래된 제안, 멈춘 카드를 닫으면 closed', () => {
  assert.equal(cardPhase(card('a', 'pending'), NOW, []), 'wait')
  assert.equal(cardPhase(card('a', 'pending', NOW - CARD_TTL_MS - 1), NOW, []), 'old')
  assert.equal(cardPhase(card('a', 'expired'), NOW, []), 'old')
  assert.equal(cardPhase(card('a', 'failed'), NOW, []), 'err')
  assert.equal(cardPhase(card('a', 'failed'), NOW, ['a']), 'closed')
  assert.equal(cardPhase(card('a', 'replaced'), NOW, []), 'replaced')
  assert.equal(cardPhase(card('a', 'cancelled'), NOW, []), 'cancelled')
  assert.ok(isCardWaiting('run') && isCardWaiting('stale') && !isCardWaiting('ok') && !isCardWaiting('closed'))
})

test('확인 대기: 기다림·실행 중·멈춤 카드 + 한 시간 안 오래된 제안 + 아직 기다리는 결재 요청(중복 없이)', () => {
  const messages = [
    msg(1, card('wait', 'pending')),
    msg(2, card('done', 'done')),
    msg(3, card('fail', 'failed')),
    msg(4, card('oldRecent', 'expired', NOW - OLD_KEEP_MS + 60_000)),
    msg(5, card('oldFar', 'expired', NOW - OLD_KEEP_MS - 60_000)),
    msg(6, undefined, ['ap1', 'gone']),
    msg(7, undefined, ['ap1']),
  ]
  const rows = waitingRows(messages, new Map([['ap1', approval('ap1')]]), NOW, [])
  assert.deepEqual(
    rows.map((r) => (r.kind === 'card' ? r.card.id : `ask:${r.approval.id}`)),
    ['wait', 'fail', 'oldRecent', 'ask:ap1'],
  )
  // 멈춘 카드를 [취소]로 닫으면 확인 대기에서 빠진다
  assert.ok(!waitingRows(messages, new Map(), NOW, ['fail']).some((r) => r.kind === 'card' && r.card.id === 'fail'))
})

test('완료·보관: 전체 목록(최근 먼저)에서 확인 대기 카드는 빼고, 화면에 있는 같은 카드는 새 상태로', () => {
  const messages = [msg(10, card('x', 'failed')), msg(11, card('y', 'done'))]
  const waiting = waitingRows(messages, new Map(), NOW, [])
  // 보관 목록엔 y가 아직 '실행 중'으로 남아 있어도 화면 상태(done)를 쓴다
  const history = [msg(11, card('y', 'running')), msg(10, card('x', 'failed')), msg(2, card('old', 'cancelled'))]
  assert.deepEqual(
    doneRows(history, messages, waiting, NOW, []).map((r) => (r.kind === 'card' ? `${r.card.id}:${r.phase}` : '')),
    ['y:ok', 'old:cancelled'],
  )
  // 아직 못 받았으면(옛 PC) 화면 대화의 끝난 카드만, 최근 먼저
  assert.deepEqual(
    doneRows(null, [msg(1, card('a', 'done')), msg(2, card('b', 'cancelled'))], [], NOW, []).map((r) => (r.kind === 'card' ? r.card.id : '')),
    ['b', 'a'],
  )
})

test('빠른 비서 찾기: 업무 2줄(진행 중 먼저) + 직원 1줄, 모자라면 채워 최대 3, 빠른 대화·연습은 빼기', () => {
  const task = (id: string, title: string, status: Task['status'], updatedAt = 0): Task => ({ id, title, detail: '', status, assigneeId: 'a', teamId: null, labId: null, result: '', createdAt: 0, updatedAt })
  const staff = (id: string, name: string, role: string, extra: Partial<Staff> = {}) => ({ id, name, role, kind: 'hired', ...extra }) as Staff
  const tasks = [task('t1', '배너 색 확인', 'review'), task('t2', '배너 3종 만들기', 'doing'), task('t3', '배너 문구', 'todo'), { ...task('t4', '배너 연습', 'doing'), isPractice: true }]
  const people = [staff('a', '채컬러', '배너 디자이너'), staff('q', '배너 빠른 대화', '개발자', { isQuick: true })]
  const hits = findHits(' 배너 ', tasks, people)
  assert.deepEqual(hits.map((h) => (h.kind === 'task' ? h.task.id : h.staff.id)), ['t2', 't1', 'a'])
  assert.equal(hits[0].kind === 'task' && hits[0].who?.id, 'a')
  // 직원이 없으면 업무로 3줄
  assert.deepEqual(findHits('배너', tasks, []).map((h) => (h.kind === 'task' ? h.task.id : '')), ['t2', 't1', 't3'])
  assert.deepEqual(findHits('   ', tasks, people), [])
})

test('사용량 단계: 토큰 수 대신 적음·보통·많음', () => {
  assert.equal(usageLevel(0), 'low')
  assert.equal(usageLevel(49_999), 'low')
  assert.equal(usageLevel(50_000), 'mid')
  assert.equal(usageLevel(300_000), 'high')
})

test('비서 화면·빠른 비서: 토큰 수·window.confirm 대신 사용량 단계·앱 확인 창, 빠른 비서 [이어 보기]는 늘 보인다', () => {
  const page = fs.readFileSync(new URL('../src/renderer/features/secretary/SecretaryPage.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(page, /window\.confirm|secretary\.todayTokens/)
  assert.match(page, /usageLevel\(usageTodayTokens\)/)
  const quick = fs.readFileSync(new URL('../src/renderer/features/secretary/QuickSecretary.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(quick, /hasCard \?/)
  assert.match(quick, /<Button onClick=\{goSecretary\}>\{t\('v2sec\.quick\.continue'\)\}<\/Button>/)
  // 확인 카드: 실행→승인, 취소→반려 (dir §4)
  const confirm = fs.readFileSync(new URL('../src/renderer/features/secretary/ConfirmCard.tsx', import.meta.url), 'utf8')
  assert.match(confirm, /t\('v2sec\.card\.approve'\)/)
  assert.match(confirm, /t\('v2sec\.card\.reject'\)/)
  assert.doesNotMatch(confirm, /t\('secretary\.run'\)/)
})

test('카드 시각: 끝난 카드는 끝난 시각, 나머지·예전 카드는 만든 시각 — 카드 머리와 카드 모음이 같은 값', () => {
  const done = { ...card('t1', 'done', NOW - 120_000), finishedAt: NOW - 5_000 }
  assert.equal(cardShownAt(done), NOW - 5_000)
  assert.equal(cardShownAt(card('t2', 'done', NOW - 120_000)), NOW - 120_000) // 예전 카드(끝난 시각 없음)
  assert.equal(cardShownAt(card('t3', 'pending', NOW - 60_000)), NOW - 60_000)
  assert.equal(cardShownAt({ ...card('t4', 'cancelled', NOW - 60_000), finishedAt: NOW }), NOW - 60_000)
  // 완료·보관 줄은 메시지 시각(m.ts)이 아니라 카드 시각을 쓴다
  const rows = doneRows(null, [msg(1, done)], [], NOW, [])
  assert.equal(rows.length, 1)
  const r = rows[0]
  assert.ok(r.kind === 'card')
  assert.notEqual(r.ts, cardShownAt(r.card))
  assert.equal(cardShownAt(r.card), NOW - 5_000)
})
