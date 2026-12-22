import { useOffice } from '@/store'
import { useMobileUi } from './ui'

// 폰 '지난 화면' 기록과 되돌아가기 — 휴대폰 뒤로 가기(install.ts)와 화면 안 뒤로 버튼(비서)이 같은 길을 쓴다

const HISTORY_MAX = 20
let isGoingBack = false

/** 기록하지 않고 옮긴다 (되돌아간 화면이 다시 '지난 화면'이 되면 뒤로 가기가 두 화면을 맴돈다) */
function moveBack(view: Parameters<ReturnType<typeof useOffice.getState>['setView']>[0]) {
  isGoingBack = true
  useOffice.getState().setView(view)
  isGoingBack = false
}

/** 화면을 옮길 때마다 지난 화면을 적는다 (폰 앱에서만 켠다) */
export function trackViews() {
  useOffice.subscribe((s, prev) => {
    if (s.view === prev.view || isGoingBack) return
    useMobileUi.setState((u) => ({ history: [...u.history.filter((v) => v !== prev.view), prev.view].slice(-HISTORY_MAX) }))
  })
}

/** 지난 화면으로. 없으면 false */
export function goPrevView(): boolean {
  const { history } = useMobileUi.getState()
  const prev = history.at(-1)
  if (!prev) return false
  useMobileUi.setState({ history: history.slice(0, -1) })
  moveBack(prev)
  return true
}

/** 지난 화면으로, 없으면 홈(오늘의 업무)으로 */
export function goPrevViewOrHome(): true {
  if (!goPrevView()) moveBack('today')
  return true
}
