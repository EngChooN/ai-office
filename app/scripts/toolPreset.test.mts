// 어디까지 맡길까요? (매번 물어보기·보통·많이 맡기기): 단계 ↔ 값 왕복, 한 줄만 달라도 직접 정함, 다른 칸 보존 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TRUST_IDS, applyTrust, isTrustId, trustFacts, trustOf } from '../src/shared/toolPreset.ts'
import { POLICY_ROWS, levelOf, policyRow, withLevel } from '../src/shared/toolPolicyRows.ts'
import type { Equipment } from '../src/shared/types.ts'

const base = (): Equipment => ({
  mcpServers: ['notion', 'browser'],
  skills: ['report'],
  allowedTools: ['mcp__notion__search'],
  disallowedTools: ['mcp__x__y'],
  monthlyBudgetUsd: 0,
  lightModelOff: true,
  helpers: true,
})

test('어느 단계에서 출발해도 고른 단계가 된다', () => {
  for (const from of TRUST_IDS) for (const to of TRUST_IDS) assert.equal(trustOf(applyTrust(applyTrust(base(), from).equipment, to)), to, `${from} → ${to}`)
})

test('한 줄이나 결재 방식만 달라도 직접 정함', () => {
  const s = applyTrust(base(), 'normal')
  assert.equal(trustOf({ ...s, equipment: withLevel(s.equipment, policyRow('web'), 'block') }), 'custom')
  assert.equal(trustOf({ ...s, approvalMode: 'ask' }), 'custom')
})

test('권한 줄이 아닌 칸과 다른 도구 이름은 그대로 둔다', () => {
  const { equipment: eq } = applyTrust(base(), 'free')
  const b = base()
  assert.deepEqual(eq.skills, b.skills)
  assert.deepEqual(eq.mcpServers, b.mcpServers)
  assert.equal(eq.lightModelOff, true)
  assert.equal(eq.helpers, true)
  assert.ok(eq.allowedTools.includes('mcp__notion__search'))
  assert.ok(eq.disallowedTools.includes('mcp__x__y'))
})

test('위험한 명령은 어느 단계에서도 알아서 하지 않는다', () => {
  for (const id of TRUST_IDS) assert.notEqual(levelOf(applyTrust(base(), id).equipment, policyRow('risky')), 'auto', id)
})

test('보통은 프로그램 실행을 물어보고, 많이 맡기기는 알아서 한다', () => {
  assert.ok(!applyTrust(base(), 'normal').equipment.allowedTools.includes('Bash'))
  assert.equal(levelOf(applyTrust(base(), 'free').equipment, policyRow('shell')), 'auto')
  for (const r of POLICY_ROWS) assert.equal(levelOf(applyTrust(base(), 'ask').equipment, r), 'ask', r.id)
})

test('직접 정함일 때 지금 어떤지 한 줄로 — 결재 방식이 파일 고치기를 정한다', () => {
  const s = { approvalMode: 'acceptEdits' as const, equipment: base() }
  assert.equal(trustOf(s), 'custom')
  assert.deepEqual(trustFacts(s), [{ id: 'edit', level: 'auto' }, { id: 'web', level: 'ask' }, { id: 'shell', level: 'ask' }])
  assert.equal(isTrustId('free'), true)
  assert.equal(isTrustId('custom'), false)
})
