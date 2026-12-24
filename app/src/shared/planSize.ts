import { isCheckStep } from './planHandoff.ts'

export type PlanSize = 'small' | 'medium' | 'large'

/** 모르는 값은 undefined (없음과 같다) */
export function cleanSize(v: unknown): PlanSize | undefined {
  return v === 'small' || v === 'medium' || v === 'large' ? v : undefined
}

/** 크기 표시와 계획 모양이 어긋날 때의 경고 — 리더에게 알리기만 하고 승인은 막지 않는다 */
export function planSizeWarnings(size: unknown, subtasks: { title: string; role?: string }[]): ('smallMany' | 'largeNoCheck')[] {
  const s = cleanSize(size)
  if (s === 'small' && subtasks.length >= 2) return ['smallMany']
  if (s === 'large' && !subtasks.some((st) => isCheckStep(st.title, st.role ?? ''))) return ['largeNoCheck']
  return []
}
