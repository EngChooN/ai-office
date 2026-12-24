// 플랜 한도 보류 판단 단위 테스트 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heldOfStaff, heldTaskMap, isStartLocked, planHold, type HeldItem } from '../src/shared/planHold.ts'
import type { PlanUsage } from '../src/shared/types.ts'

const NOW = 1_000_000
const u = (type: string, percent: number | null, resetsAt: number | null, status: PlanUsage['status'] = 'allowed'): PlanUsage => ({ type, percent, resetsAt, status, updatedAt: NOW })

test('사용률이 95% 이상이고 회복 전이면 보류, 가장 늦은 회복 시각에 재개', () => {
  const h = planHold([u('five_hour', 96, NOW + 100), u('seven_day', 99, NOW + 500)], NOW)
  assert.equal(h.isHeld, true)
  assert.equal(h.resumeAt, NOW + 500)
  assert.equal(h.type, 'seven_day')
})

test('낮거나 이미 리셋된 값·모델별 창은 보류하지 않는다', () => {
  assert.equal(planHold([u('five_hour', 80, NOW + 100)], NOW).isHeld, false)
  assert.equal(planHold([u('five_hour', 99, NOW - 1)], NOW).isHeld, false)
  assert.equal(planHold([u('seven_day_opus', 100, NOW + 100, 'rejected')], NOW).isHeld, false)
  assert.equal(planHold([], NOW).isHeld, false)
})

test('막힌(rejected) 창은 사용률을 몰라도 보류, 바로 시작하면 그 시각까지 보류 안 함', () => {
  assert.equal(planHold([u('five_hour', null, NOW + 100, 'rejected')], NOW).isHeld, true)
  assert.equal(planHold([u('five_hour', 99, NOW + 100)], NOW, NOW + 100).isHeld, false)
  assert.equal(planHold([u('five_hour', 99, NOW + 200)], NOW + 100, NOW + 100).isHeld, true)
})

test('보류 항목: 카드 id 표는 업무만, 직원 항목은 가장 먼저 보류된 것', () => {
  const it = (kind: HeldItem['kind'], id: string, staffId: string, heldAt: number): HeldItem => ({ kind, id, staffId, label: id, heldAt, resumeAt: NOW + 100 })
  const items = [it('task', 't2', 's1', 20), it('schedule', 'sc', 's1', 5), it('task', 't1', 's1', 10), it('task', 't3', 's2', 1)]
  assert.deepEqual([...heldTaskMap(items).keys()], ['t2', 't1', 't3'])
  assert.equal(heldOfStaff(items, 's1')?.id, 'sc')
  assert.equal(heldOfStaff(items, 's3'), null)
  assert.equal(heldTaskMap(undefined).size, 0)
})

test('[바로 시작] 잠금은 요청 중인 그 항목에만 — 다음 보류로 바뀌거나 요청이 끝나면 풀린다', () => {
  assert.equal(isStartLocked('A', 'A'), true)
  assert.equal(isStartLocked('A', 'B'), false) // A를 시작한 뒤 같은 직원의 B가 보이면 누를 수 있다
  assert.equal(isStartLocked(null, 'A'), false) // 성공·실패 뒤
})
