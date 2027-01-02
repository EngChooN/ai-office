import type { ApprovalMode, Equipment } from './types'
import { POLICY_ROWS, levelOf, policyRow, withLevel, type PolicyLevel, type PolicyRowId } from './toolPolicyRows.ts'

// 직원 설정 '어디까지 맡길까요?' — 결재 방식·권한 단계·세부 조정 세 곳에서 따로 정하던 것을 하나로 (01-02 대표: 시안 feedback-0102/choices 2번).
// 결재 방식(approvalMode)과 도구 줄(equipment)을 한꺼번에 정한다. '많이'는 프로그램 실행도 알아서 하되,
// 지우기·설치·돈·외부로 보내기처럼 기다려야 하는 명령은 결재 판단(main/hired.ts)이 그대로 물어본다

export type TrustId = 'ask' | 'normal' | 'free'
export type TrustState = TrustId | 'custom'

type Lists = Pick<Equipment, 'allowedTools' | 'disallowedTools'>
export interface TrustTarget {
  approvalMode: ApprovalMode
  equipment: Lists
}

const PRESETS: Record<TrustId, { approvalMode: ApprovalMode; rows: Record<PolicyRowId, PolicyLevel> }> = {
  ask: { approvalMode: 'ask', rows: { edit: 'ask', web: 'ask', shell: 'ask', readOnly: 'ask', risky: 'ask' } },
  normal: { approvalMode: 'acceptEdits', rows: { edit: 'ask', web: 'auto', shell: 'ask', readOnly: 'auto', risky: 'ask' } },
  free: { approvalMode: 'acceptEdits', rows: { edit: 'auto', web: 'auto', shell: 'auto', readOnly: 'auto', risky: 'ask' } },
}

export const TRUST_IDS = Object.keys(PRESETS) as TrustId[]
export const isTrustId = (v: unknown): v is TrustId => (TRUST_IDS as unknown[]).includes(v)

/** 지금 값이 어느 단계와 같은지 — 한 줄이라도 다르면 'custom' */
export function trustOf(s: TrustTarget): TrustState {
  return TRUST_IDS.find((id) => s.approvalMode === PRESETS[id].approvalMode && POLICY_ROWS.every((r) => levelOf(s.equipment, r) === PRESETS[id].rows[r.id])) ?? 'custom'
}

/** 단계 고르기: 결재 방식과 권한 줄의 도구 이름만 바꾸고 나머지(매뉴얼·연결 도구 등)는 그대로 둔다 */
export function applyTrust<E extends Lists>(equipment: E, id: TrustId): { approvalMode: ApprovalMode; equipment: E } {
  const rows = Object.entries(PRESETS[id].rows) as [PolicyRowId, PolicyLevel][]
  return { approvalMode: PRESETS[id].approvalMode, equipment: rows.reduce((acc, [row, level]) => withLevel(acc, policyRow(row), level), equipment) }
}

/** '직접 정함'일 때 실제로 어떻게 되는지: 파일 고치기·인터넷 검색·프로그램 실행마다 막기·결재·알아서 */
export function trustFacts(s: TrustTarget): { id: 'edit' | 'web' | 'shell'; level: PolicyLevel }[] {
  const of = (id: PolicyRowId): PolicyLevel => {
    const level = levelOf(s.equipment, policyRow(id))
    return level === 'custom' ? 'ask' : level
  }
  return [
    { id: 'edit', level: s.approvalMode === 'acceptEdits' ? 'auto' : of('edit') },
    { id: 'web', level: of('web') },
    { id: 'shell', level: of('shell') },
  ]
}
