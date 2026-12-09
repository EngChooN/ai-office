// 권한 3단(안전·균형·자유): 단계 ↔ 행 값 왕복, 한 행만 바꾸면 직접 조정, 다른 필드 보존 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRESETS, PRESET_IDS, applyPreset, presetOf } from '../src/shared/toolPreset.ts'
import { POLICY_ROWS, levelOf, policyLevels, policyRow, withLevel } from '../src/shared/toolPolicyRows.ts'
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

test('세 단계 모두 행마다 고를 수 있는 칸만 쓰고, 6행을 빠짐없이 정한다', () => {
  for (const p of PRESET_IDS) for (const r of POLICY_ROWS) assert.ok(policyLevels(r).includes(PRESETS[p][r.id]), `${p}.${r.id}`)
})

test('applyPreset → presetOf 왕복이 같은 단계 (어느 단계에서 출발해도)', () => {
  for (const from of PRESET_IDS) {
    for (const to of PRESET_IDS) {
      const eq = applyPreset(applyPreset(base(), from), to)
      assert.equal(presetOf(eq), to, `${from} → ${to}`)
      for (const r of POLICY_ROWS) assert.equal(levelOf(eq, r), PRESETS[to][r.id], `${to}.${r.id}`)
    }
  }
})

test('한 행만 바꾸면 custom', () => {
  const eq = applyPreset(base(), 'balanced')
  assert.equal(presetOf(withLevel(eq, policyRow('web'), 'block')), 'custom')
  assert.equal(presetOf(withLevel(applyPreset(base(), 'free'), policyRow('capture'), 'auto')), 'custom')
})

test('권한 행이 아닌 필드와 다른 도구 이름은 그대로 둔다', () => {
  const eq = applyPreset(base(), 'free')
  const b = base()
  assert.deepEqual(eq.skills, b.skills)
  assert.deepEqual(eq.mcpServers, b.mcpServers)
  assert.equal(eq.lightModelOff, true)
  assert.equal(eq.helpers, true)
  assert.ok(eq.allowedTools.includes('mcp__notion__search'))
  assert.ok(eq.disallowedTools.includes('mcp__x__y'))
})

test('위험한 명령은 세 단계 모두 막음', () => {
  for (const p of PRESET_IDS) assert.equal(levelOf(applyPreset(base(), p), policyRow('risky')), 'block', p)
})

test('대표 결정: 자유도 프로그램 실행은 매번 물어보고, 파일 보기·고치기·검색만 알아서', () => {
  const eq = applyPreset(base(), 'free')
  assert.equal(levelOf(eq, policyRow('shell')), 'ask')
  assert.equal(levelOf(eq, policyRow('edit')), 'auto')
  assert.equal(levelOf(eq, policyRow('readOnly')), 'auto')
  assert.equal(levelOf(eq, policyRow('web')), 'auto')
  assert.ok(!eq.allowedTools.includes('Bash'))
})

test('안전은 프로그램 실행을 막는다', () => {
  assert.equal(levelOf(applyPreset(base(), 'safe'), policyRow('shell')), 'block')
})
