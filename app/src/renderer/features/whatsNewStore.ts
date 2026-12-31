// '새로워진 점' 창의 열림 상태 — 저절로 뜬 창과 '업데이트 소식'의 다시 보기가 같이 쓴다. 새 버전 안내 창은 이 값을 보고 겹치지 않게 닫힌 뒤에 뜬다
import { create } from 'zustand'

/** 큰 안내 창이 따로 있는 판 */
export type WhatsNewEdition = '2.0' | '2.1'

interface WhatsNewState {
  isOpen: boolean
  /** 다시 보기로 열었는지 — 본 버전 기록을 건드리지 않고, 목록 아래 버튼은 [닫기] 하나다. 닫히는 동안 모양이 바뀌지 않게 닫아도 그대로 둔다 */
  isReplay: boolean
  /** 열 때마다 1씩 — 다시 열면 늘 목록 맨 위에서 시작한다 */
  openSeq: number
  /** 다시 볼 판 */
  edition: WhatsNewEdition
  /** 2.1 첫 장면 — 새 건물의 천이 걷히는 사무실 위에 카드 한 장만 뜬 상태 (Office3dView가 이 값을 보고 장면을 튼다) */
  isIntro: boolean
}

export const useWhatsNewStore = create<WhatsNewState>(() => ({ isOpen: false, isReplay: false, openSeq: 0, edition: '2.1', isIntro: false }))
const open = (isReplay: boolean, edition: WhatsNewEdition, isIntro = false) => useWhatsNewStore.setState((s) => ({ isOpen: true, isReplay, edition, isIntro, openSeq: s.openSeq + 1 }))

/** 업데이트 뒤 처음 켜서 저절로 띄운다 */
export const openWhatsNew = (isIntro = false) => open(false, '2.1', isIntro)
/** '업데이트 소식' 화면의 [새로워진 점 다시 보기] */
export const openWhatsNewAgain = (edition: WhatsNewEdition) => open(true, edition)
/** 첫 장면에서 [달라진 점 보기] */
export const endWhatsNewIntro = () => useWhatsNewStore.setState({ isIntro: false })
export const closeWhatsNew = () => useWhatsNewStore.setState({ isOpen: false })

/** '새로워진 점' 창이 지금 열려 있는지 */
export const useIsWhatsNewOpen = () => useWhatsNewStore((s) => s.isOpen)
