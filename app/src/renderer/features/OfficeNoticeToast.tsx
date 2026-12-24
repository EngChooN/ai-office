// 휴대폰·원격 화면: 못 본 앱 안내(사용량, 한도 보류·재개, 완전 자율 마침)를 열었을 때 화면 위 한 줄로 알린다.
// PC는 같은 안내를 앱 알림으로 받으므로 그리지 않는다. 지난 것은 사용량 화면 '최근 안내'에 있다
import { useEffect, useSyncExternalStore } from 'react'
import { showToast } from '@/lib/toast'
import { noticeSeenKey } from '@/lib/webOwner'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { islandAlerts } from '@shared/island'
import { freshOfficeNotice } from '@shared/officeNotice'
import { useIslandUi } from './island/islandUi'

/** 휴대폰 화면 맨 위 한 줄을 읽고 누를 틈 */
const SHOW_MS = 8000

function loadSeen(): number | null {
  try {
    const n = Number(localStorage.getItem(noticeSeenKey()) ?? NaN)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}
function saveSeen(id: number) {
  try {
    localStorage.setItem(noticeSeenKey(), String(id))
  } catch {
    // 저장하지 못하면 다음에 열 때 한 번 더 알린다
  }
}

const watchVisible = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

export function OfficeNoticeToast() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const notices = useOffice((s) => s.notices)
  const setView = useOffice((s) => s.setView)
  // 앱이 뒤에 가 있는 동안 온 것은 아직 못 본 것 — 다시 열 때 알린다
  const isVisible = useSyncExternalStore(watchVisible, () => document.visibilityState === 'visible')
  useEffect(() => {
    if (!isLoaded || !isVisible) return
    const before = loadSeen()
    const { show, count, seen } = freshOfficeNotice(notices ?? [], before)
    if (seen !== before) saveSeen(seen)
    if (!show) return
    // 같은 사용량을 화면 위 사용량 줄이 뒤이어 또 알리지 않게
    if (show.kind === 'usage') useIslandUi.getState().dismiss(...islandAlerts({ staff: [], planUsage: useOffice.getState().planUsage }).map((a) => a.key))
    showToast({ title: show.title, desc: show.body, ms: SHOW_MS, actions: [{ label: count > 1 ? t('v3pay.notice.viewN', { n: count }) : t('v3pay.notice.view'), onClick: () => setView('payroll') }] })
  }, [isLoaded, isVisible, notices, setView])
  return null
}
