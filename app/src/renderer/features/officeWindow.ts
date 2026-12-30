// 3D 사무실의 기능 창 — 사무실을 떠나지 않고 앱의 다른 화면을 창으로 연다.
// 앱 안에서는 어디서나 setView로 화면을 바꾸므로, 3D 사무실이 떠 있는 동안 그 이동을 받아 창으로 돌린다
import { create } from 'zustand'
import { useOffice, type View } from '@/store'
import { closeOfficeAsk } from '@/map/officeAskOpen'
import { useOffice3dMode } from '@/map/office3d/office3dMode'
import { isTutorialRunning } from '@shared/tutorial'
import { windowMove } from './officeWindowRule'

export const useOfficeWindow = create<{ view: View | null }>(() => ({ view: null }))
export const closeOfficeWindow = () => useOfficeWindow.setState({ view: null })

/** 지금 보고 있는 화면 — 사무실 창이 떠 있으면 창의 화면, 아니면 본문 */
export const shownViewNow = (): View => useOfficeWindow.getState().view ?? useOffice.getState().view
export const useShownView = (): View => {
  const page = useOffice((s) => s.view)
  return useOfficeWindow((s) => s.view) ?? page
}
/** 그 화면이 지금 보이는지 — 본문이든 사무실 창이든 */
export const useIsViewOpen = (view: View) => {
  const isPage = useOffice((s) => s.view === view)
  const isWindow = useOfficeWindow((s) => s.view === view)
  return isPage || isWindow
}

/** 폰 배치는 화면이 좁아 창 대신 본문으로 옮긴다 (뒤로 가기로 사무실에 돌아온다) */
const isPhoneNow = () => document.documentElement.matches('[data-layout=phone]')

let isPassing = false
/** 창에 띄운 화면을 본문으로 크게 연다 */
export function expandOfficeWindow() {
  const { view } = useOfficeWindow.getState()
  if (!view) return
  isPassing = true
  useOffice.getState().setView(view)
  isPassing = false
}

/** 3D 사무실이 떠 있는 동안 부른다. 메뉴판(sidebarId, 좁을 때는 '더 보기' 시트)에서 누른 이동은 본문을 바꾼다. 돌려준 함수로 끝낸다 */
export function catchOfficeMoves(sidebarId: string): () => void {
  let isSidebar = false
  const mark = (e: Event) => {
    isSidebar = e.target instanceof Element && e.target.closest(`#${sidebarId}, [data-rail-sheet]`) !== null
    // 이 누름이 끝난 뒤의 이동(알림 등)은 메뉴판에서 온 것이 아니다
    if (isSidebar) setTimeout(() => (isSidebar = false), 0)
  }
  document.addEventListener('click', mark, true)
  let isTourEnding = false
  const stop = useOffice.subscribe((s, prev) => {
    // 둘러보기는 닫힌 바로 뒤에 '오늘의 업무'로 옮긴다 — 그 이동까지 안내로 본다
    if (prev.isCoachTourOpen && !s.isCoachTourOpen) {
      isTourEnding = true
      setTimeout(() => (isTourEnding = false), 0)
    }
    const move = windowMove({ from: prev.view, to: s.view, isWorkMode: s.settings.isWorkMode, isGuide: isTutorialRunning(s.tutorial) || s.isCoachTourOpen || isTourEnding || s.tourRequest !== prev.tourRequest, isDirect: isPassing || isSidebar || isPhoneNow() })
    if (move !== 'window') return
    closeOfficeAsk()
    useOfficeWindow.setState({ view: s.view })
    useOffice.setState({ view: 'map' })
  })
  // 창이 떠 있을 때 '사무실로'를 누르면 화면 값은 그대로라 이동이 생기지 않는다 — 부른 순간에 창을 닫는다
  const { setView } = useOffice.getState()
  const setViewHere = (view: View) => {
    if (view === 'map') closeOfficeWindow()
    setView(view)
  }
  useOffice.setState({ setView: setViewHere })
  return () => {
    document.removeEventListener('click', mark, true)
    stop()
    if (useOffice.getState().setView === setViewHere) useOffice.setState({ setView })
    // 언어를 바꿔 화면 전체를 다시 그릴 때는 보던 창을 남긴다
    const mode = useOffice3dMode.getState()
    if (useOffice.getState().view !== 'map' || !mode.isOn || mode.hasFailed) closeOfficeWindow()
  }
}
