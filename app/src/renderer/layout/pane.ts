// 화면을 담은 칸이 좁아 폰 배치로 그리는지 — PC의 3D 사무실 기능 창(map/office3d/Office3dWindow)이 켠다.
// CSS는 칸에 붙은 data-layout="phone" data-pane이 phone:·slim:·max-md:를 켜고 md:·lg:를 끈다 (index.css). 여기 값은 화면 코드가 '한 칸 보기'를 정할 때 쓴다
import { useSyncExternalStore } from 'react'
import type { View } from '@/store'
import { getLayoutState, subscribeLayout } from './layoutState'

/** 지금 좁은 창에 그려진 화면들 (창마다 폭이 달라 화면별로 적는다) */
const panes = new Set<View>()
const listeners = new Set<() => void>()
export function setPhonePane(view: View, next: boolean) {
  if (next === panes.has(view)) return
  if (next) panes.add(view)
  else panes.delete(view)
  listeners.forEach((cb) => cb())
}

/** 폭 768 미만 — 목록과 내용이 한 칸에 번갈아 보이는 선 */
const isSmallWindow = () => window.matchMedia('(max-width: 767px)').matches
export const isSmallScreen = (view: View) => panes.has(view) || isSmallWindow()
/** 목록과 내용이 한 칸에 번갈아 보이는지: 폰 틀(폭 768 미만)이거나 좁은 칸 */
export const isOneColumnNow = (view: View) => panes.has(view) || (getLayoutState().isPhone && isSmallWindow())

const subscribePane = (cb: () => void) => {
  listeners.add(cb)
  return () => void listeners.delete(cb)
}
/** 좁은 기능 칸 안인지 (폰 앱·비서 창은 거짓) */
export const useIsPhonePane = (view: View) => useSyncExternalStore(subscribePane, () => panes.has(view))

export function subscribeOneColumn(cb: () => void) {
  const stop = subscribeLayout(cb)
  listeners.add(cb)
  window.addEventListener('resize', cb)
  return () => {
    stop()
    listeners.delete(cb)
    window.removeEventListener('resize', cb)
  }
}
