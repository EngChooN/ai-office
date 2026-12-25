// 토큰 예산 알림 키·한도 파싱 단위 테스트 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { budgetAlertScope, linkPlanReset, nextBudgetAlert, parseTokens, periodStart, planAlertScope, pruneAlertKeys, stampPlanKey } from '../src/shared/budget.ts'

test('한도 입력 파싱: 단위·쉼표·빈 값·잘못된 값', () => {
  assert.equal(parseTokens('5M'), 5_000_000)
  assert.equal(parseTokens('1.5m'), 1_500_000)
  assert.equal(parseTokens('340K'), 340_000)
  assert.equal(parseTokens('1,000,000'), 1_000_000)
  assert.equal(parseTokens(' 2 000 '), 2_000)
  assert.equal(parseTokens(''), 0)
  assert.equal(parseTokens('   '), 0)
  assert.equal(parseTokens('abc'), null)
  assert.equal(parseTokens('-5M'), null)
  assert.equal(parseTokens('5MB'), null)
})

test('주는 월요일 0시부터, 일요일은 그 전 월요일 주에 속한다', () => {
  const monday = new Date(2026, 9, 19).getTime()
  assert.equal(periodStart('week', new Date(2026, 9, 21, 15)), monday)
  assert.equal(periodStart('week', new Date(2026, 9, 19, 0, 30)), monday)
  assert.equal(periodStart('week', new Date(2026, 9, 25, 23)), monday)
  assert.equal(periodStart('day', new Date(2026, 9, 21, 15)), new Date(2026, 9, 21).getTime())
  assert.equal(periodStart('month', new Date(2026, 9, 21, 15)), new Date(2026, 9, 1).getTime())
})

test('한도가 바뀌면 같은 기간이라도 알림 키가 달라진다', () => {
  const start = periodStart('day', new Date(2026, 9, 21))
  assert.notEqual(budgetAlertScope('day', start, 'tok', 5_000_000), budgetAlertScope('day', start, 'tok', 8_000_000))
})

test('80% → 100% 순서로 넘으면 각각 한 번씩 알린다', () => {
  const scope = 'day:1:tok:100'
  const warned = new Set<string>()
  assert.equal(nextBudgetAlert(scope, 0.5, warned), null)
  const first = nextBudgetAlert(scope, 0.85, warned)!
  assert.deepEqual(first, { ratio: 0.8, keys: [`${scope}:0.8`] })
  first.keys.forEach((k) => warned.add(k))
  assert.equal(nextBudgetAlert(scope, 0.9, warned), null)
  assert.deepEqual(nextBudgetAlert(scope, 1.0, warned), { ratio: 1, keys: [`${scope}:0.8`, `${scope}:1`] })
})

test('한 번에 80%·100%를 다 넘으면 100%만 알리고 80%도 알린 것으로 표시', () => {
  const scope = 'day:1:tok:100'
  const alert = nextBudgetAlert(scope, 1.3, new Set())!
  assert.equal(alert.ratio, 1)
  assert.deepEqual(alert.keys, [`${scope}:0.8`, `${scope}:1`])
  assert.equal(nextBudgetAlert(scope, 1.5, new Set(alert.keys)), null)
})

test('한도를 올리면 새 범위로 80%·100%가 다시 울린다', () => {
  const start = periodStart('day', new Date(2026, 9, 21))
  const old = budgetAlertScope('day', start, 'tok', 100)
  const warned = new Set([`${old}:0.8`, `${old}:1`])
  const raised = budgetAlertScope('day', start, 'tok', 200)
  assert.equal(nextBudgetAlert(raised, 0.6, warned), null)
  assert.equal(nextBudgetAlert(raised, 0.8, warned)?.ratio, 0.8)
})

test('저장된 알림 키는 지금 기간 것만 남긴다 (재시작 중복 방지 + 지난 기간 정리)', () => {
  const now = new Date(2026, 9, 21, 15)
  const today = budgetAlertScope('day', periodStart('day', now), 'tok', 100)
  const yesterday = budgetAlertScope('day', periodStart('day', new Date(2026, 9, 20)), 'tok', 100)
  const thisMonthUsd = budgetAlertScope('month', periodStart('month', now), 'usd', 50)
  const lastWeek = budgetAlertScope('week', periodStart('week', new Date(2026, 9, 12)), 'tok', 100)
  const keys = [`${today}:0.8`, `${yesterday}:1`, `${thisMonthUsd}:1`, `${lastWeek}:0.8`, 'garbage', '2026-10:0.8']
  assert.deepEqual(pruneAlertKeys(keys, now), [`${today}:0.8`, `${thisMonthUsd}:1`])
})

test('요금제 사용량: 알린 키가 정리에서 살아남고, 초기화 시각이 조금 흔들려도 같은 기간이면 다시 알리지 않는다', () => {
  const now = new Date(2026, 11, 24, 10)
  const reset = new Date(2026, 11, 24, 14).getTime()
  const first = nextBudgetAlert(planAlertScope('seven_day', reset, [], now), 0.82, new Set())!
  const kept = new Set(pruneAlertKeys(first.keys, now))
  assert.deepEqual([...kept], [`plan:seven_day:${reset}:0.8`])
  for (const drift of [0, 1000, -90_000]) assert.equal(nextBudgetAlert(planAlertScope('seven_day', reset + drift, kept, now), 0.85, kept), null)
  // 100%는 따로 한 번, 다른 창·다음 기간은 새로 알린다
  assert.equal(nextBudgetAlert(planAlertScope('seven_day', reset, kept, now), 1, kept)?.ratio, 1)
  assert.equal(nextBudgetAlert(planAlertScope('codex:seven_day', reset, kept, now), 0.8, kept)?.ratio, 0.8)
  assert.equal(nextBudgetAlert(planAlertScope('seven_day', reset + 7 * 86_400_000, kept, now), 0.8, kept)?.ratio, 0.8)
  // 기간이 지나면 버린다
  assert.deepEqual(pruneAlertKeys(kept, new Date(reset + 2 * 3_600_000)), [])
})

test('요금제 사용량: 초기화 시각을 모르면 하루에 한 번', () => {
  const now = new Date(2026, 11, 24, 10)
  const kept = new Set(pruneAlertKeys(nextBudgetAlert(planAlertScope('five_hour', null, [], now), 0.9, new Set())!.keys, now))
  assert.equal(kept.size, 1)
  assert.equal(nextBudgetAlert(planAlertScope('five_hour', null, kept, new Date(2026, 11, 24, 20)), 0.9, kept), null)
  assert.equal(nextBudgetAlert(planAlertScope('five_hour', null, kept, new Date(2026, 11, 25, 3)), 0.9, kept)?.ratio, 0.8)
})

test('요금제 사용량: 초기화 시각을 모르고 알린 뒤 같은 기간의 진짜 시각이 오면 다시 알리지 않고, 새 기간이면 알린다', () => {
  const HOUR = 3_600_000
  const at = new Date(2026, 11, 24, 10)
  const alerted = (window: string, now = at) => pruneAlertKeys(nextBudgetAlert(planAlertScope(window, null, [], now), 0.85, new Set())!.keys, now)
  /** 뒤늦게 시각이 온 때(now)에 다시 알리는지 */
  const again = (window: string, resetsAt: number, now: Date, percent = 0.86) => {
    const kept = new Set(linkPlanReset(window, resetsAt, pruneAlertKeys(alerted(window), now)))
    return { ratio: nextBudgetAlert(planAlertScope(window, resetsAt, kept, now), percent, kept)?.ratio, kept }
  }
  // 5시간 창: 13시에 끝나는 기간은 10시에 알린 그 기간 — 조용히, 100%는 따로 한 번
  const noon = new Date(2026, 11, 24, 12)
  const same = again('five_hour', at.getTime() + 3 * HOUR, noon)
  assert.equal(same.ratio, undefined)
  assert.deepEqual([...same.kept], [`plan:five_hour:${at.getTime() + 3 * HOUR}:0.8`], '진짜 시각으로 바꿔 적는다')
  assert.equal(again('five_hour', at.getTime() + 3 * HOUR, noon, 1).ratio, 1)
  // 같은 날이어도 다음 5시간 기간이면 새로 알린다
  assert.equal(again('five_hour', at.getTime() + 8 * HOUR, new Date(2026, 11, 24, 16)).ratio, 0.8)
  // 7일 창은 며칠 뒤에 시각이 와도 같은 기간 (정리에서도 살아남는다), GPT도 같다
  const later = new Date(2026, 11, 27, 9)
  assert.equal(again('seven_day', new Date(2026, 11, 29).getTime(), later).ratio, undefined)
  assert.equal(again('codex:seven_day', new Date(2026, 11, 29).getTime(), later).ratio, undefined)
  assert.equal(again('seven_day', new Date(2027, 0, 1).getTime(), new Date(2026, 11, 26)).ratio, 0.8)
  // 다른 창의 기록은 건드리지 않는다
  assert.deepEqual(linkPlanReset('seven_day', new Date(2026, 11, 29).getTime(), alerted('five_hour')), alerted('five_hour'))
  // 이은 뒤 시각이 다시 비어도 그 기간이 끝날 때까지는 조용히
  const linked = again('seven_day', new Date(2026, 11, 29).getTime(), later).kept
  assert.equal(nextBudgetAlert(planAlertScope('seven_day', null, linked, new Date(2026, 11, 28)), 0.9, linked), null)
})

test('요금제 사용량: 초기화 시각이 왔다 갔다 해도 기간마다 문턱별로 한 번 (office.ts checkPlanUsage와 같은 순서)', () => {
  /** [시, 초기화 시, 사용률]을 차례로 넣고 알린 [시, 문턱]을 모은다 */
  const run = (window: string, steps: [number, number | null, number][]) => {
    let warned = new Set<string>()
    const told: [number, number][] = []
    for (const [h, resetH, used] of steps) {
      const now = new Date(2026, 11, 24, h)
      const resetsAt = resetH === null ? null : new Date(2026, 11, 24, resetH).getTime()
      if (resetsAt !== null) warned = new Set(linkPlanReset(window, resetsAt, warned))
      const alert = nextBudgetAlert(planAlertScope(window, resetsAt, warned, now), used, warned)
      if (!alert) continue
      told.push([h, alert.ratio])
      for (const key of alert.keys) warned.add(stampPlanKey(key, now))
      warned = new Set(pruneAlertKeys(warned, now))
    }
    return told
  }
  // 아침 기간 80%, 오후 기간 100%를 모두 시각 없이 알린 뒤 오후 기간의 시각이 온다
  assert.deepEqual(run('five_hour', [[10, null, 0.8], [14, null, 1], [15, 18, 1], [16, null, 1]]), [[10, 0.8], [14, 1]])
  // 새 기간의 시각이 왔다가 다시 비어도 그 기간엔 조용히, 끝나면 같은 날이라도 다시 알린다
  assert.deepEqual(run('five_hour', [[10, null, 0.8], [15, 18, 1], [16, null, 1], [19, null, 0.8]]), [[10, 0.8], [15, 1], [19, 0.8]])
  // 길이를 모르는 창: 한참 뒤에 끝나는 기간도 같은 기간
  assert.deepEqual(run('overage', [[10, null, 0.8], [12, 24 * 8, 0.8]]), [[10, 0.8]])
  assert.deepEqual(run('codex:300m', [[10, null, 0.8], [12, 14, 0.8], [15, 19, 0.8]]), [[10, 0.8], [15, 0.8]])
})
