// '이런 방법도 있어요' 한 장의 열림 상태 — 처음 안내 끝 창의 [다음]과 도움말(?) '이런 방법도 있어요' 줄이 같이 쓴다
// 처음 안내 흐름 안에서만 저절로 열리므로 이미 안내를 마친 사람에게는 뜨지 않는다 (12-2)
import { create } from 'zustand'

/**
 * onboarding: 끝 창 다음 (주 버튼 [첫 직원 데려오기] · [건너뛰기]) / help: 도움말에서 다시 보기 (주 버튼 [닫기])
 * phone: 휴대폰 '연결 직후 한 장' — 되는 일·PC에서만 되는 일 위에 폰 카드 3장 (주 버튼 [알겠어요], 폰 도움말에서도 이 모양으로 다시 연다)
 */
export type WaysMode = 'onboarding' | 'help' | 'phone'

interface WaysState {
  isOpen: boolean
  /** 닫히는 동안 모양이 바뀌지 않게 닫아도 그대로 둔다 */
  mode: WaysMode
}

export const useWaysStore = create<WaysState>(() => ({ isOpen: false, mode: 'help' }))
export const openWays = (mode: WaysMode) => useWaysStore.setState({ isOpen: true, mode })
export const closeWays = () => useWaysStore.setState({ isOpen: false })
