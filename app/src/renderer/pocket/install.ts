// 바탕화면 비서 옆 작은 창 준비: 앱 화면을 휴대폰 배치로 켠다 (이 PC 창이라 원격 어댑터·키보드 비키기는 없다)
import { useOffice } from '@/store'
import { createLayoutTracker, setLayoutState } from '@/layout/layoutState'
import { closeTopLayer } from '@/mobile/backStack'
import { useMobileUi } from '@/mobile/ui'
import { goPrevView, trackViews } from '@/mobile/viewHistory'
import { petApprovals } from '@shared/deskPet'

const root = document.documentElement
const size = () => ({ width: window.innerWidth, height: window.innerHeight })
const tracker = createLayoutTracker(size())
const applyLayout = () => {
  const next = tracker.update({ ...size(), ime: 0, isTyping: false })
  root.toggleAttribute('data-short', next.isShort)
  root.toggleAttribute('data-split', next.isSplit)
  root.toggleAttribute('data-slim', next.isSlim)
  if (next.isPhone) root.dataset.layout = 'phone'
  else delete root.dataset.layout
  setLayoutState(next)
}
applyLayout()
window.addEventListener('resize', applyLayout)
// 이 PC에 바로 붙어 있어 늘 연결된 상태다
useMobileUi.setState({ connection: 'open', wasOpen: true })
trackViews()

// Esc: 열린 것 하나 → 지난 화면 → 창 닫기 (대화상자는 스스로 닫고 preventDefault 한다)
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
  e.preventDefault()
  if (closeTopLayer() === 'none' && !goPrevView()) window.officePocket?.close()
})

// 창을 열 때 기다리는 결재가 있으면 결재함부터 보인다
const showApprovals = () => {
  const s = useOffice.getState()
  if (petApprovals(s.staff).length) s.setView('inbox')
}
window.officeWindow?.onShown((isShown) => isShown && showApprovals())
const off = useOffice.subscribe((s) => {
  if (!s.isLoaded) return
  off()
  showApprovals()
})
