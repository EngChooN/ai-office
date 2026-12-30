// 3D 사무실의 기능 칸 — 사무실을 떠나지 않고 앱의 다른 화면을 오른쪽 칸(직원 패널과 같은 자리)에 연다.
// 앱 안에서는 어디서나 setView로 화면을 바꾸므로, 3D 사무실이 떠 있는 동안 그 이동을 받아 창으로 돌린다
import { create } from 'zustand'
import { useOffice, type View } from '@/store'
import { closeOfficeAsk } from '@/map/officeAskOpen'
import { useOffice3dMode } from '@/map/office3d/office3dMode'
import { isTutorialRunning } from '@shared/tutorial'
import { windowMove } from './officeWindowRule'

interface OfficeWindowState {
  view: View | null
  /** 넓게 보기 — 사무실을 다 덮는다. 닫으면 풀린다 */
  isWide: boolean
}
export const useOfficeWindow = create<OfficeWindowState>(() => ({ view: null, isWide: false }))
export const closeOfficeWindow = () => useOfficeWindow.setState({ view: null, isWide: false })

/** 직원 패널이 같은 자리를 쓰는 중 — 기능 칸은 그 뒤에서 기다린다 */
const isStaffOpen = (s: Pick<ReturnType<typeof useOffice.getState>, 'selectedId' | 'staff'>) => s.selectedId !== null && s.staff.some((x) => x.id === s.selectedId)
export const useIsWindowCovered = () => useOffice(isStaffOpen)

/** 사무실 그림·직원 목록에서 고른 직원은 기능 칸과 자리를 바꾼다 — 돌아갈 화면을 남기지 않아 패널에 ‹가 없다. 기능 칸 안에서 고른 직원은 ‹로 그 화면에 돌아간다 (12-30 대표) */
export const selectFromOffice = (id: string) => {
  closeOfficeWindow()
  useOffice.getState().select(id)
}

/** 기능 칸이 사무실을 다 덮고 있는지 */
export const useIsWindowWide = () => {
  const isCovered = useIsWindowCovered()
  return useOfficeWindow((s) => s.view !== null && s.isWide) && !isCovered
}

/** 지금 보고 있는 화면 — 사무실 기능 칸이 보이면 그 화면, 아니면 본문 */
export const shownViewNow = (): View => {
  const s = useOffice.getState()
  return (isStaffOpen(s) ? null : useOfficeWindow.getState().view) ?? s.view
}
export const useShownView = (): View => {
  const page = useOffice((s) => s.view)
  const isCovered = useIsWindowCovered()
  const view = useOfficeWindow((s) => s.view)
  return (isCovered ? null : view) ?? page
}
/** 그 화면이 지금 보이는지 — 본문이든 사무실 창이든 */
export const useIsViewOpen = (view: View) => {
  const isPage = useOffice((s) => s.view === view)
  const isWindow = useOfficeWindow((s) => s.view === view)
  const isCovered = useIsWindowCovered()
  return isPage || (isWindow && !isCovered)
}

/** 폰 배치는 화면이 좁아 창 대신 본문으로 옮긴다 (뒤로 가기로 사무실에 돌아온다) */
const isPhoneNow = () => document.documentElement.matches('[data-layout=phone]')

/** 3D 사무실이 떠 있는 동안 부른다. 돌려준 함수로 끝낸다 */
export function catchOfficeMoves(): () => void {
  let isTourEnding = false
  const stop = useOffice.subscribe((s, prev) => {
    // 둘러보기는 닫힌 바로 뒤에 '오늘의 업무'로 옮긴다 — 그 이동까지 안내로 본다
    if (prev.isCoachTourOpen && !s.isCoachTourOpen) {
      isTourEnding = true
      setTimeout(() => (isTourEnding = false), 0)
    }
    const move = windowMove({ from: prev.view, to: s.view, isWorkMode: s.settings.isWorkMode, isGuide: isTutorialRunning(s.tutorial) || s.isCoachTourOpen || isTourEnding || s.tourRequest !== prev.tourRequest, isDirect: isPhoneNow() })
    if (move !== 'window') return
    closeOfficeAsk()
    useOfficeWindow.setState({ view: s.view })
    // 자리는 하나다: 직원을 보다가 다른 기능을 열면 그 기능으로 바뀐다. 직원과 화면을 함께 연 이동은 직원을 남긴다
    useOffice.setState(s.selectedId === prev.selectedId ? { view: 'map', selectedId: null } : { view: 'map' })
  })
  // 창이 떠 있을 때 '사무실로'를 누르면 화면 값은 그대로라 이동이 생기지 않는다 — 부른 순간에 창을 닫는다
  const { setView } = useOffice.getState()
  const setViewHere = (view: View) => {
    if (view === 'map') closeOfficeWindow()
    setView(view)
  }
  useOffice.setState({ setView: setViewHere })
  return () => {
    stop()
    if (useOffice.getState().setView === setViewHere) useOffice.setState({ setView })
    // 언어를 바꿔 화면 전체를 다시 그릴 때는 보던 창을 남긴다
    const mode = useOffice3dMode.getState()
    if (useOffice.getState().view !== 'map' || !mode.isOn || mode.hasFailed) closeOfficeWindow()
  }
}
