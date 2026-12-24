import { create } from 'zustand'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import { sanitizeConnectGuide, type ConnectGuide } from '@shared/connectGuide'

// 연결 안내 창(ConnectGuideDialog)을 어디서든 여는 문 + 진행 저장 한 곳.
// 창은 App이 하나만 그린다 — 오늘 화면 카드·메뉴판 줄·도움말 줄·설정·PC 전환 메뉴가 모두 openConnectGuide를 부른다

/** pick = 기기 고르기 · phone = 휴대폰 시작 화면 · pc = 다른 PC 방향 고르기 · resume = 하던 단계로 바로 */
export type GuideStart = 'pick' | 'phone' | 'pc' | 'resume'

interface GuideState {
  start: GuideStart | null
  /** 안내 창의 휴대폰 마지막 단계가 떠 있어 허락을 직접 묻는 중 — 이때만 공용 허락 창(DeviceRequestDialog)이 비킨다 */
  isAskingPhone: boolean
}

export const useConnectGuideUi = create<GuideState>(() => ({ start: null, isAskingPhone: false }))

export function openConnectGuide(start: GuideStart) {
  if (!IS_REMOTE_SCREEN) useConnectGuideUi.setState({ start })
}
export const closeConnectGuide = () => useConnectGuideUi.setState({ start: null })

// updateSettings는 connectGuide를 통째로 덮고 화면 값은 조금 늦게 따라온다 — 연달아 저장할 때 앞의 것이 지워지지 않게
// 마지막에 저장한 값 위에 이어서 바꾼다 (이 값을 쓰는 곳은 이 PC 창뿐이다 — plan.md §13-4)
let latest: ConnectGuide | null = null

export const readConnectGuide = (): ConnectGuide => latest ?? sanitizeConnectGuide(useOffice.getState().settings.connectGuide)

/** change가 같은 객체를 돌려주면 저장하지 않는다 */
export function saveConnectGuide(change: (g: ConnectGuide) => ConnectGuide) {
  const before = readConnectGuide()
  const next = change(before)
  if (next === before) return
  latest = next
  void window.office.updateSettings({ connectGuide: next })
}
