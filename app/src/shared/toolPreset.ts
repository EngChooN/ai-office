import type { Equipment } from './types'
import { POLICY_ROWS, levelOf, policyRow, withLevel, type PolicyLevel, type PolicyRowId } from './toolPolicyRows.ts'

// 장비 탭 권한 3단(안전·균형·자유): 아래 '세부 조정' 행들을 한 번에 정한다 (D3, 12-09)
// 대표 결정: '자유'도 프로그램 실행(shell)은 결재를 받는다 — 파일 읽기·고치기·검색만 알아서. 위험한 명령은 세 단계 모두 막는다

export type PresetId = 'safe' | 'balanced' | 'free'
export type PresetState = PresetId | 'custom'

type Lists = Pick<Equipment, 'allowedTools' | 'disallowedTools'>

// 파일 고치기(edit)·화면 찍기(capture)는 '막기' 칸이 없는 행이라 가장 조심스러운 값이 ask다
export const PRESETS: Record<PresetId, Record<PolicyRowId, PolicyLevel>> = {
  safe: { edit: 'ask', web: 'ask', shell: 'block', readOnly: 'ask', risky: 'block', capture: 'ask' },
  balanced: { edit: 'ask', web: 'auto', shell: 'ask', readOnly: 'auto', risky: 'block', capture: 'ask' },
  free: { edit: 'auto', web: 'auto', shell: 'ask', readOnly: 'auto', risky: 'block', capture: 'ask' },
}

export const PRESET_IDS = Object.keys(PRESETS) as PresetId[]

/** 지금 값이 어느 단계와 정확히 같은지 — 한 행이라도 다르면 'custom' */
export function presetOf(eq: Lists): PresetState {
  return PRESET_IDS.find((p) => POLICY_ROWS.every((r) => levelOf(eq, r) === PRESETS[p][r.id])) ?? 'custom'
}

/** 단계 고르기: 권한 행의 도구 이름만 바꾸고 나머지(매뉴얼·연결 도구 등)는 그대로 둔다 */
export function applyPreset<E extends Lists>(eq: E, preset: PresetId): E {
  return (Object.entries(PRESETS[preset]) as [PolicyRowId, PolicyLevel][]).reduce((acc, [id, level]) => withLevel(acc, policyRow(id), level), eq)
}
