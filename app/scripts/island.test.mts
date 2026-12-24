// 다이나믹 아일랜드 판정 (한도 단계·위험 결재·알림 순서·한 줄 알림·숫자) — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertRank, clampPage, isRiskyApproval, islandAlerts, lineAlert, lineMore, pillCounts, sortAlerts, topPlanUsage, usageLevelOf } from '../src/shared/island.ts'
import type { IslandAlert } from '../src/shared/island.ts'
import type { Approval, PlanUsage } from '../src/shared/types.ts'

const pu = (type: string, percent: number | null, extra: Partial<PlanUsage> = {}): PlanUsage => ({ type, percent, resetsAt: null, status: 'allowed', updatedAt: 1, ...extra })
const ap = (id: string, createdAt: number, extra: Partial<Approval> = {}): Approval => ({ id, staffId: 's', toolName: 'Edit', summary: 'x', createdAt, ...extra })
const al = (key: string, kind: IslandAlert['kind'], at: number, extra: Partial<IslandAlert> = {}): IslandAlert => ({ key, kind, at, isTransient: kind === 'done' || (kind === 'note' && extra.tone !== 'err'), ...extra })
const keys = (list: readonly IslandAlert[]) => list.map((a) => a.key)

test('usageLevelOf 경계', () => {
  assert.equal(usageLevelOf(79.9), null)
  assert.equal(usageLevelOf(80), 'warn')
  assert.equal(usageLevelOf(94.9), 'warn')
  assert.equal(usageLevelOf(95), 'over')
  assert.equal(usageLevelOf(100), 'over')
  assert.equal(usageLevelOf(null), null)
  assert.equal(usageLevelOf(undefined), null)
  assert.equal(usageLevelOf(0), null)
})

test('topPlanUsage: null 건너뜀·같으면 앞의 것·빈 목록 null', () => {
  const a = pu('five_hour', null)
  const b = pu('seven_day', 50)
  const c = pu('seven_day_opus', 90)
  assert.equal(topPlanUsage([a, b, c]), c)
  assert.equal(topPlanUsage([a]), null)
  assert.equal(topPlanUsage([]), null)
  const d = pu('x', 90)
  assert.equal(topPlanUsage([c, d]), c)
  assert.equal(topPlanUsage([d, c]), d)
})

test('isRiskyApproval', () => {
  const q = [{ question: 'q', options: [] }] as unknown as Approval['questions']
  assert.equal(isRiskyApproval({ questions: q }), false)
  assert.equal(isRiskyApproval({ questions: q, waitReason: 'question' }), false)
  assert.equal(isRiskyApproval({}), true)
  assert.equal(isRiskyApproval({ impact: { files: 'change', external: 'none', money: 'none' } }), false)
  assert.equal(isRiskyApproval({ impact: { files: 'none', external: 'none', money: 'none' } }), false)
  assert.equal(isRiskyApproval({ impact: { files: 'none', external: 'fetch', money: 'unknown' } }), false)
  assert.equal(isRiskyApproval({ impact: { files: 'delete', external: 'none', money: 'none' } }), true)
  assert.equal(isRiskyApproval({ impact: { files: 'none', external: 'send', money: 'none' } }), true)
  assert.equal(isRiskyApproval({ impact: { files: 'unknown', external: 'none', money: 'none' } }), true)
  assert.equal(isRiskyApproval({ impact: { files: 'none', external: 'unknown', money: 'none' } }), true)
  assert.equal(isRiskyApproval({ impact: { files: 'none', external: 'none', money: 'unknown' } }), true)
  const safe = { files: 'change', external: 'none', money: 'none' } as const
  assert.equal(isRiskyApproval({ impact: safe, waitReason: 'risky' }), true)
  assert.equal(isRiskyApproval({ impact: safe, waitReason: 'danger-path' }), true)
  assert.equal(isRiskyApproval({ impact: safe, waitReason: 'command' }), false)
})

test('islandAlerts: 결재·질문·오류·한도·완료 생성과 key', () => {
  const q = [{ question: 'q', options: [] }] as unknown as Approval['questions']
  const list = islandAlerts({
    staff: [
      { id: 'kim', status: 'waiting', statusSince: 5, approvals: [ap('a1', 10, { taskId: 't9' }), ap('a2', 11, { questions: q })] },
      { id: 'lee', status: 'error', statusSince: 20, approvals: [] },
      { id: 'off', status: 'offline', statusSince: 1, approvals: [ap('a3', 12)] },
      { id: 'park', status: 'idle', statusSince: 1, approvals: [] },
    ],
    planUsage: [pu('five_hour', 82, { resetsAt: 999, updatedAt: 30 }), pu('seven_day', null)],
    doneTasks: [{ id: 't1', assigneeId: 'kim', updatedAt: 40 }, { id: 't2', assigneeId: null, updatedAt: 41 }],
  })
  assert.deepEqual(keys(list), ['ask:a1', 'ask:a2', 'error:lee:20', 'ask:a3', 'usage:warn:five_hour:999', 'done:t1:40', 'done:t2:41'])
  const [a1, a2, err, a3, usage, d1, d2] = list
  assert.deepEqual(a1, { key: 'ask:a1', kind: 'ask', at: 10, staffId: 'kim', approvalId: 'a1', isQuestion: false, taskId: 't9', isTransient: false })
  assert.equal(a2.isQuestion, true)
  assert.equal(err.staffId, 'lee')
  assert.equal(err.at, 20)
  assert.equal(a3.staffId, 'off')
  assert.deepEqual(usage, { key: 'usage:warn:five_hour:999', kind: 'usage', at: 30, level: 'warn', percent: 82, isTransient: false })
  assert.deepEqual(d1, { key: 'done:t1:40', kind: 'done', at: 40, taskId: 't1', staffId: 'kim', isTransient: true })
  assert.equal(d2.staffId, undefined)
  // 95 이상은 over, resetsAt 없으면 0
  const over = islandAlerts({ staff: [], planUsage: [pu('seven_day', 96)] })
  assert.deepEqual(keys(over), ['usage:over:seven_day:0'])
  assert.equal(over[0].level, 'over')
  // 79는 알림 없음
  assert.deepEqual(islandAlerts({ staff: [], planUsage: [pu('seven_day', 79)] }), [])
})

test('alertRank·sortAlerts: 결재 → 오류·95 → 80 → 완료, 같은 순위 FIFO, 완료는 최근 먼저', () => {
  assert.equal(alertRank({ kind: 'ask' }), 0)
  assert.equal(alertRank({ kind: 'error' }), 1)
  assert.equal(alertRank({ kind: 'usage', level: 'over' }), 1)
  assert.equal(alertRank({ kind: 'usage', level: 'warn' }), 2)
  assert.equal(alertRank({ kind: 'done' }), 3)
  assert.equal(alertRank({ kind: 'note', tone: 'err' }), 1)
  assert.equal(alertRank({ kind: 'note', tone: 'ok' }), 3)
  assert.equal(alertRank({ kind: 'note' }), 3)
  const list = [
    al('done:old', 'done', 1),
    al('usage:warn', 'usage', 2, { level: 'warn' }),
    al('ask:new', 'ask', 50),
    al('done:new', 'done', 60),
    al('error:b', 'error', 30),
    al('usage:over', 'usage', 20, { level: 'over' }),
    al('ask:old', 'ask', 40),
    al('note:err', 'note', 25, { tone: 'err' }),
    al('note:ok', 'note', 55, { tone: 'ok' }),
  ]
  const sorted = sortAlerts(list)
  assert.deepEqual(keys(sorted), ['ask:old', 'ask:new', 'usage:over', 'note:err', 'error:b', 'usage:warn', 'done:new', 'note:ok', 'done:old'])
  // 원래 배열은 그대로
  assert.equal(list[0].key, 'done:old')
})

test('lineAlert: 닫은 것·켜기 전 완료 건너뜀, 결재가 완료보다 먼저', () => {
  const ask = al('ask:a', 'ask', 5)
  const done = al('done:t', 'done', 100)
  const oldDone = al('done:old', 'done', 10)
  assert.equal(lineAlert([done, ask], new Set(), 0), ask)
  assert.equal(lineAlert([done, ask], new Set(['ask:a']), 0), done)
  assert.equal(lineAlert([oldDone], new Set(), 50), null)
  assert.equal(lineAlert([oldDone, done], new Set(), 50), done)
  // 결재는 isTransient가 아니라 shownSince보다 이르러도 보인다
  assert.equal(lineAlert([ask], new Set(), 50), ask)
  assert.equal(lineAlert([ask, done], new Set(['ask:a', 'done:t']), 0), null)
  assert.equal(lineAlert([], new Set(), 0), null)
})

test('pillCounts·lineMore: 결재 3 + 오류 1 → 외 3건, 알약 asks 3 more 1', () => {
  const list = [al('ask:1', 'ask', 1), al('ask:2', 'ask', 2), al('ask:3', 'ask', 3), al('error:x', 'error', 4), al('done:t', 'done', 5), al('note:n', 'note', 6)]
  assert.deepEqual(pillCounts(list), { asks: 3, more: 1 })
  const shown = lineAlert(list, new Set(), 0)
  assert.equal(shown?.key, 'ask:1')
  assert.equal(lineMore(list, shown), 3)
  // 완료가 보이면 셈에서 빼지 않는다
  assert.equal(lineMore(list, { kind: 'done' }), 4)
  assert.equal(lineMore(list, null), 4)
  assert.equal(lineMore([], { kind: 'ask' }), 0)
  assert.deepEqual(pillCounts([al('usage:w', 'usage', 1, { level: 'warn' })]), { asks: 0, more: 1 })
})

test('clampPage', () => {
  assert.equal(clampPage(0, 0), 0)
  assert.equal(clampPage(3, 0), 0)
  assert.equal(clampPage(2, 3), 2)
  assert.equal(clampPage(3, 3), 2)
  assert.equal(clampPage(5, 2), 1)
  assert.equal(clampPage(-1, 4), 0)
  assert.equal(clampPage(1, 4), 1)
})

test('연습 중에는 연습 직원 알림이 먼저 온 진짜 결재보다 앞, 나머지 순서는 그대로', () => {
  const at = (key: string, staffId: string, n: number): IslandAlert => ({ key, kind: 'ask', at: n, staffId, isTransient: false })
  const list = [at('real1', 's1', 1), at('real2', 's2', 2), at('practice', 'p1', 9)]
  const first = new Set(['p1'])
  assert.deepEqual(sortAlerts(list, first).map((a) => a.key), ['practice', 'real1', 'real2'])
  assert.equal(lineAlert(list, new Set(), 0, first)?.key, 'practice')
  assert.equal(lineAlert(list, new Set(), 0)?.key, 'real1')
})
