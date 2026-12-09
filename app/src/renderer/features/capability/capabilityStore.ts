// 직원 능력 추가 창 상태 (대표 결정 A안: 탭 2개 한 창 — 업무 방법 가져오기·서비스 연결). 매뉴얼실 머리·직원 패널 능력 칸·고장 도우미(I 다시 로그인)에서 연다
import { create } from 'zustand'

export type CapabilityTab = 'skill' | 'service'

interface CapabilityUi {
  open: { tab: CapabilityTab; serviceId?: string; nonce: number } | null
}

export const useCapabilityUi = create<CapabilityUi>(() => ({ open: null }))

/** serviceId를 주면 서비스 연결 탭에서 그 서비스 카드를 바로 연다 */
export const openCapability = (tab: CapabilityTab = 'skill', serviceId?: string) =>
  useCapabilityUi.setState((s) => ({ open: { tab, serviceId, nonce: (s.open?.nonce ?? 0) + 1 } }))
export const closeCapability = () => useCapabilityUi.setState({ open: null })
