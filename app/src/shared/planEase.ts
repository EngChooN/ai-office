// 사용량을 쉬운 말 단계로 (시안 12개 9번 가안) — 80% 미만 여유 · 80% 이상 아껴 쓰기 · 100%(또는 막힘) 다 씀.
// 남은 업무 건수 같은 추정은 근거가 없어 만들지 않는다. 값을 모르면 null (0%로 대신하지 않는다)

export type PlanEase = 'ok' | 'save' | 'out'

/** 80% 알림과 같은 기준 */
export const PLAN_EASE_SAVE_PERCENT = 80

export function planEaseOf(percent: number | null, status?: string): PlanEase | null {
  if (status === 'rejected') return 'out'
  if (percent === null || !Number.isFinite(percent)) return null
  if (percent >= 100) return 'out'
  if (percent >= PLAN_EASE_SAVE_PERCENT) return 'save'
  return 'ok'
}
