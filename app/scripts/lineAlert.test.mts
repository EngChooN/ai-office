import test from 'node:test'
import assert from 'node:assert/strict'
import { countedLine, fullLine, lineAlertOf, moveCandidates, LINE_ALERT_WAIT_MS, LINE_ALERT_COOLDOWN_MS } from '../src/shared/lineAlert.ts'

const MIN = 60_000
const q = (n: number, queuedAt = 0) => Array.from({ length: n }, (_, i) => ({ taskId: `t${i}`, queuedAt }))
const base = { now: 20 * MIN, lastAlertAt: null, wasLong: false, alertedTaskIds: new Set<string>() }

test('줄 2건 20분 → 알림 없음', () => {
  assert.deepEqual(lineAlertOf({ ...base, queue: q(2) }), { kind: null, isLong: false })
})
test('A: 3건이 되는 순간만, 내려갔다 다시 3건이면 또', () => {
  assert.deepEqual(lineAlertOf({ ...base, queue: q(3, 19 * MIN) }), { kind: 'count', isLong: true })
  assert.equal(lineAlertOf({ ...base, queue: q(4, 19 * MIN), wasLong: true }).kind, null)
  assert.equal(lineAlertOf({ ...base, queue: q(2, 19 * MIN), wasLong: true }).isLong, false)
  assert.equal(lineAlertOf({ ...base, queue: q(3, 19 * MIN), wasLong: false }).kind, 'count')
})
test('B: 맨 앞 30분 초과 1회', () => {
  const now = LINE_ALERT_WAIT_MS + 1
  const r = lineAlertOf({ ...base, now, queue: q(1, 0) })
  assert.deepEqual(r, { kind: 'slow', isLong: false, slowTaskId: 't0' })
  assert.equal(lineAlertOf({ ...base, now, queue: q(1, 0), alertedTaskIds: new Set(['t0']) }).kind, null)
  assert.equal(lineAlertOf({ ...base, now: LINE_ALERT_WAIT_MS, queue: q(1, 0) }).kind, null)
})
test('쿨다운 안에서는 A·B 없음, isLong은 정확', () => {
  const now = 40 * MIN
  const last = now - LINE_ALERT_COOLDOWN_MS + 1
  assert.deepEqual(lineAlertOf({ ...base, now, lastAlertAt: last, queue: q(3, 0) }), { kind: null, isLong: true })
  assert.deepEqual(lineAlertOf({ ...base, now, lastAlertAt: last, queue: q(1, 0) }), { kind: null, isLong: false })
  assert.equal(lineAlertOf({ ...base, now, lastAlertAt: now - LINE_ALERT_COOLDOWN_MS, queue: q(1, 0) }).kind, 'slow')
})
test('취합 항목은 줄 길이에서 제외', () => {
  const queue = [...q(2, 19 * MIN), { taskId: 'agg', queuedAt: 0, isAggregate: true }]
  assert.deepEqual(lineAlertOf({ ...base, queue }), { kind: null, isLong: false })
  const r = lineAlertOf({ ...base, now: 50 * MIN, queue: [{ taskId: 'agg', queuedAt: 0, isAggregate: true }, ...q(1, 40 * MIN)] })
  assert.equal(r.kind, null)
})

const st = (id: string, o: object = {}) => ({ id, role: 'dev', isBusy: false, queueLength: 0, ...o })
const card = { taskId: 't', staffId: 'me', isPlanChild: false }
test('후보: 같은 직무·쉬는 중·줄 빔만', () => {
  const staff = [
    st('me', { isBusy: true, queueLength: 2 }),
    st('a'), st('busy', { isBusy: true }), st('line', { queueLength: 1 }),
    st('other', { role: 'qa' }), st('pad', { role: ' dev ' }),
  ]
  assert.deepEqual(moveCandidates(card, staff).candidates, ['a', 'pad'])
})
test('후보: 연습·임시 제외, 최대 2명, 같은 팀 먼저', () => {
  const staff = [
    st('me'), st('p', { isPractice: true }), st('tmp', { isTemp: true }),
    st('x1', { teamId: 'B' }), st('x2', { teamId: 'B' }), st('y', { teamId: 'A' }),
  ]
  assert.deepEqual(moveCandidates(card, staff, 'A').candidates, ['y', 'x1'])
  assert.deepEqual(moveCandidates(card, staff).candidates, ['x1', 'x2'])
})
test('기획 하위 → 빈 목록 + plan', () => {
  assert.deepEqual(moveCandidates({ ...card, isPlanChild: true }, [st('me'), st('a')]), { candidates: [], blocked: 'plan' })
})

const item = (id: string, isAggregate = false) => ({ taskId: id, queuedAt: 0, isAggregate })
const run = (parked: ReturnType<typeof item>[], queue: ReturnType<typeof item>[]) =>
  lineAlertOf({ ...base, now: 5 * MIN, queue: fullLine(parked, queue) })
test('보관 줄만 3건 → 줄 김', () => {
  assert.equal(run([item('a'), item('b'), item('c')], []).kind, 'count')
})
test('보관 1건 + 대기 2건 합산 → 줄 김', () => {
  assert.equal(run([item('a')], [item('b'), item('c')]).kind, 'count')
})
test('취합 차례 항목은 합산에서 제외', () => {
  assert.equal(run([item('a'), item('b'), item('g', true)], []).kind, null)
})
test('보관 줄 없으면 기존과 같음', () => {
  const queue = [item('a'), item('b')]
  assert.deepEqual(fullLine(undefined, queue), queue)
  assert.deepEqual(run([], queue), lineAlertOf({ ...base, now: 5 * MIN, queue }))
})
test('줄 알림 건수: 취합이 섞인 줄은 취합을 빼고 센다 (보관 줄 포함)', () => {
  const line = countedLine([item('a'), item('g1', true)], [item('b'), item('g2', true), item('c')])
  assert.equal(line.length, 3)
  assert.deepEqual(line.map((q) => q.taskId), ['a', 'b', 'c'])
})
test('줄 알림 건수: 취합 없는 평소 줄은 전체 길이 그대로', () => {
  assert.equal(countedLine(undefined, [item('a'), item('b'), item('c')]).length, 3)
  assert.equal(countedLine([item('a')], [item('b')]).length, 2)
})
