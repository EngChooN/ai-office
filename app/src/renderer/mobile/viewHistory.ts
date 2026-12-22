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

/** 뒤로 가기의 맨 아래 — 여기서 뒤로 누르면 앱을 내린다 */
const HOME = 'today'

/** 화면을 옮길 때마다 지난 화면을 적는다 (폰 앱에서만 켠다). 홈에 오면 비운다 — 홈에서 예전 탭으로 되돌아가지 않게 */
export function trackViews() {
  useOffice.subscribe((s, prev) => {
    if (s.view === prev.view) return
    if (s.view === HOME) return useMobileUi.setState({ history: [] })
    if (isGoingBack) return
    useMobileUi.setState((u) => ({ history: [...u.history.filter((v) => v !== prev.view), prev.view].slice(-HISTORY_MAX) }))
  })
}

/** 지난 화면으로, 기록이 없으면 홈으로. 이미 홈이면 false */
export function goPrevView(): boolean {
  if (useOffice.getState().view === HOME) return false
  const { history } = useMobileUi.getState()
  useMobileUi.setState({ history: history.slice(0, -1) })
  moveBack(history.at(-1) ?? HOME)
  return true
}
