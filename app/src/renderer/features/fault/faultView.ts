// 고장 도우미 화면 계산 (FaultCard) — 버튼 순서·브라우저 잡은 직원 찾기. 시험: scripts/faultView.test.mts
import type { FaultAction, FaultKind } from '../../../shared/faultTriage.ts'
import type { CheckStep } from '../../../main/faultDiagnose.ts'
import type { Staff } from '../../../shared/types.ts'

export type Step = CheckStep

/** 버튼 순서: 같은 문제가 3번 넘게 이어지면 [문제 알리기]를 맨 앞으로 */
export function orderedActions(actions: FaultAction[], count: number): FaultAction[] {
  if (count < 3 || !actions.includes('report')) return actions
  return ['report', ...actions.filter((a) => a !== 'report')]
}

/** 점검의 브라우저 줄 detail('이름' 또는 '이름 (idle)') → 잡고 있는 직원 */
export function lockHolderOf(steps: Step[] | null, staff: Pick<Staff, 'id' | 'name'>[]): { name: string; isIdle: boolean; id?: string } | null {
  const s = steps?.find((x) => x.id === 'browserLock')
  if (!s || s.ok || !s.detail) return null
  const m = /^(.*?)( \(idle\))?$/.exec(s.detail)!
  const name = m[1]
  return { name, isIdle: Boolean(m[2]), id: staff.find((x) => x.name === name)?.id }
}

/** 처리 이력의 '멈춤' 줄 문구 키: 고장 카드가 떠 있으면 그 분류 제목, 없으면 실패 상자 제목과 같게 (오류 원문은 [자세히]로 접는다) */
export function failedLineKey(fault: { kind: FaultKind } | null | undefined): string {
  return fault ? `fault.${fault.kind}.title` : 'pending.fail.taskTitle'
}
