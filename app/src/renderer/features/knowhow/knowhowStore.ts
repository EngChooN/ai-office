// 매뉴얼·지식 바깥에서 여는 입구 (옛 '능력 추가' 창 자리): 직원 도구 탭·폰 미리보기는 '매뉴얼 추가'의 가져오기 갈래로,
// 고장 도우미(다시 로그인)·설정 바로가기·가져오기 빈 목록은 서비스 탭으로 (시안 knowhow-2026)
import { create } from 'zustand'
import { useOffice } from '@/store'

export type ManualAddWay = 'describe' | 'templates' | 'direct' | 'import'

interface KnowhowUi {
  /** 매뉴얼 탭이 받아 '매뉴얼 추가' 창을 이 갈래로 연다 (nonce로 같은 요청을 한 번만) */
  manualAdd: { way: ManualAddWay; nonce: number } | null
  /** 서비스 탭이 받아 목록을 펼치고, serviceId가 있으면 그 서비스 카드를 바로 연다 */
  serviceFocus: { serviceId?: string; nonce: number } | null
}

export const useKnowhowUi = create<KnowhowUi>(() => ({ manualAdd: null, serviceFocus: null }))

/** 매뉴얼 탭으로 가서 '매뉴얼 추가' 창을 연다 */
export const openManualAdd = (way: ManualAddWay = 'import') => {
  useKnowhowUi.setState((s) => ({ manualAdd: { way, nonce: (s.manualAdd?.nonce ?? 0) + 1 } }))
  useOffice.getState().setView('manuals')
}

/** 서비스 탭으로 간다 — serviceId를 주면 그 서비스 카드를 연다 */
export const openServices = (serviceId?: string) => {
  useKnowhowUi.setState((s) => ({ serviceFocus: { serviceId, nonce: (s.serviceFocus?.nonce ?? 0) + 1 } }))
  useOffice.getState().setView('services')
}
