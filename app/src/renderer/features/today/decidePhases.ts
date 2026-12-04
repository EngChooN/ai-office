// 결재 처리 상태 (목록 줄 배지 '처리 중 · 승인 보내는 중'·'처리 실패'를 상세 밖에서도 보이게)
import { create } from 'zustand'
import type { DecidePhase } from '../useDecide'

export interface DecidePhaseEntry {
  phase: DecidePhase
  allow: boolean
  at: number
}

export const useDecidePhases = create<Record<string, DecidePhaseEntry>>(() => ({}))

/**
 * 상세가 처리 상태를 배지 저장소에 알린다. 값이 같으면 다시 넣지 않는다 — zustand는 같은 값이어도 구독자를 깨우므로,
 * 저장소를 통째로 구독하는 부모(결재함·오늘의 업무)가 다시 그려지고 상세 effect가 또 돌아 'Maximum update depth exceeded'가 났다
 */
export function noteDecidePhase(id: string, entry: DecidePhaseEntry): void {
  const prev = useDecidePhases.getState()[id]
  if (prev && prev.phase === entry.phase && prev.allow === entry.allow && prev.at === entry.at) return
  useDecidePhases.setState({ [id]: entry })
}
