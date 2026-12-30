// 사무실 모드의 화면: 메뉴판(PC)·아래 탭(휴대폰·비서 창) 없이 3D 사무실만 둔다. 다른 화면은 PC는 사무실 안 창으로, 휴대폰은 사무실 메뉴에서 열고 '‹ 사무실'로 돌아온다
import { useEffect, useRef } from 'react'
import { useOffice, useWorkMode } from '@/store'
import { useIsOffice3d } from '@/map/office3d/office3dMode'
import { useIsTutorialRunning } from './Tutorial'
import { useOfficeWindow } from './officeWindow'

/** 메뉴판을 뺄지. 둘러보기·연습 안내는 메뉴판 자리를 가리키므로 안내 중에는 보인다. 예전 사무실로 보면 그대로 둔다 */
export function useIsOfficeOnly(): boolean {
  const isWorkMode = useWorkMode()
  const isOffice3d = useIsOffice3d()
  const isTourOpen = useOffice((s) => s.isCoachTourOpen)
  const isTutorial = useIsTutorialRunning()
  return !isWorkMode && isOffice3d && !isTourOpen && !isTutorial
}

/** 메뉴판이 없는 동안은 늘 사무실에 머문다 — 막 들어왔으면 사무실을, 그 뒤의 이동은 사무실 창으로 */
export function useStayInOffice(isOn: boolean) {
  const view = useOffice((s) => s.view)
  const wasOn = useRef(false)
  useEffect(() => {
    const now = useOffice.getState().view // 두 번 불려도 옮긴 뒤의 화면을 본다
    if (isOn && now !== 'map') {
      if (wasOn.current) useOfficeWindow.setState({ view: now })
      useOffice.setState({ view: 'map' })
    }
    wasOn.current = isOn
  }, [isOn, view])
}

/** 휴대폰·비서 창: 사무실 모드로 시작하면 '오늘의 업무' 대신 사무실부터 보인다. 알림으로 바로 연 화면은 그대로 둔다 */
export function useStartInOffice(isOn: boolean) {
  useEffect(() => {
    if (isOn && useOffice.getState().view === 'today') useOffice.setState({ view: 'map' })
  }, [isOn])
}
