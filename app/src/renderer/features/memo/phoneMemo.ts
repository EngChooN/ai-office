// 휴대폰 메모의 갈림 (memo.md 3-11·3-12·9-15) — 쓰기 켬/끔, 한 칸 보기, 아래 탭에서 온 부탁. 글 쓰는 부품은 불러오지 않는다(폰 틀이 바로 읽는다)
import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { getLayoutState, subscribeLayout } from '@/layout/layoutState'
import { useMobileUi } from '@/mobile/ui'
import { IS_TOUCH } from '@/shell'

declare const __MEMO_PHONE_WRITE__: boolean | undefined

/** 휴대폰에서 글쓰기를 켜고 끄는 단 한 곳. 실제 휴대폰에서 합격하면 true로 바꾼다 (memo.md 9-13 대표 확인표) */
const IS_PHONE_WRITE_READY = false
/** 시험용 앱만 켠다: `MEMO_PHONE_WRITE=1 npm run build:mobile` (vite.mobile.config.mts) */
const IS_TEST_APP = typeof __MEMO_PHONE_WRITE__ !== 'undefined' && __MEMO_PHONE_WRITE__

/** 글을 쓸 수 있는 화면인지. 거짓이면 읽기·체크·시키기만 된다 — PC는 늘 참 */
export const CAN_WRITE = !IS_TOUCH || IS_PHONE_WRITE_READY || IS_TEST_APP

/** 목록과 글이 한 칸에 번갈아 보이는 폰 (대화 화면과 같은 선: 폭 768 미만) */
export const isOneColumn = () => getLayoutState().isPhone && window.matchMedia('(max-width: 767px)').matches
const listen = (cb: () => void) => {
  const stop = subscribeLayout(cb)
  window.addEventListener('resize', cb)
  return () => {
    stop()
    window.removeEventListener('resize', cb)
  }
}
export const useIsOneColumn = () => useSyncExternalStore(listen, isOneColumn)

/** PC와 끊긴 동안 — 마지막으로 본 글을 읽기만 한다. PC 창은 늘 거짓 */
export const useIsMemoOffline = () => useMobileUi((s) => s.wasOpen && s.connection !== 'open')

/** 아래 탭 '메모'를 누르면 목록부터 — 화면을 아직 안 불러왔어도 열리는 순간 받아 간다 */
export const useMemoTab = create<{ isListWanted: boolean }>(() => ({ isListWanted: false }))
export const askMemoList = () => useMemoTab.setState({ isListWanted: true })
