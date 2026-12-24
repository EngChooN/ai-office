import { create } from 'zustand'

/** 사무실 그림에서 누른 대기 표시 — 누른 직원과 누른 자리(화면 좌표, CSS px). nonce가 바뀔 때마다 판을 새로 연다 */
export interface OfficeAskTarget {
  staffId: string
  x: number
  y: number
  nonce: number
}

export const useOfficeAsk = create<{ target: OfficeAskTarget | null }>(() => ({ target: null }))

/** 장면(IsoOfficeScene)이 부른다: 그 직원이 기다리는 질문·결재 판을 연다 (이미 열려 있으면 그 직원으로 바꾼다 — 판을 겹치지 않는다) */
export function openOfficeAsk(staffId: string, x: number, y: number) {
  useOfficeAsk.setState((s) => ({ target: { staffId, x, y, nonce: (s.target?.nonce ?? 0) + 1 } }))
}

export function closeOfficeAsk() {
  if (useOfficeAsk.getState().target) useOfficeAsk.setState({ target: null })
}
