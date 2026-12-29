// 글 속 화면 이동 링크(#view=키)를 연다. 열기만 하고 스위치·결재는 건드리지 않는다.
// 바탕화면 비서 창에는 옮길 화면이 없어 큰 창에 넘기고(officePet.openApp), 큰 창은 useLinkFocus로 받아 같은 함수를 부른다
import { useEffect } from 'react'
import { useOffice } from '@/store'
import { requestSettingsSection } from '@/features/SettingsPage'
import { askConfirm } from '@/features/settingsKit'
import { requestShopTab } from '@/features/shopTab'
import { openOfficeSettings } from '@/map/officeSettingsOpen'
import { IS_REMOTE_SCREEN } from '@/shell'
import { t } from '@shared/i18n'
import { isPcOnlyPlace, viewLinkTarget } from '@shared/openTargets'
import { linkFromFocus } from '@shared/types'
import { leaveAll } from './leaveLayers'
import { showLinkNotice } from './linkNotice'

const askLeave = () => askConfirm({ title: t('wk.closeAsk.title'), desc: t('wk.closeAsk.desc'), confirmLabel: t('common.close'), cancelLabel: t('wk.closeAsk.keep') })
/** 창이 닫힌 것이 화면에 반영될 때까지 */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 30))

export async function openView(key: string): Promise<void> {
  const s = useOffice.getState()
  const target = viewLinkTarget(key, { staffIds: s.staff.filter((x) => x.kind === 'hired').map((x) => x.id), isWorkMode: s.settings.isWorkMode })
  if (target.kind === 'none') return showLinkNotice(t(`link.fail.${target.why}`))
  if (window.officePet) return window.officePet.openApp({ kind: 'link', key })
  // 바탕화면 비서 창에서 넘어온 키는 글자로 바꿔 두지 못했다 — 여기서 알린다
  if (IS_REMOTE_SCREEN && isPcOnlyPlace(key)) return showLinkNotice(t('link.fail.pcOnly'))

  const wasQuickOpen = s.isQuickSecretaryOpen
  s.setQuickSecretaryOpen(false)
  // 이 셋은 지금 화면 위에 창으로 뜬다 — 읽던 글 창을 닫지 않는다 (직원 설정이 이미 열려 있으면 쓰던 값을 덮어쓰니 아래에서 먼저 닫는다)
  if (target.kind === 'hire') return s.setHireOpen(true)
  if (target.kind === 'quick') return s.setQuickStartOpen(true)
  if (target.kind === 'staff' && !s.staffSettings) return s.openStaffSettings(target.staffId, target.section)

  if (wasQuickOpen) await settle()
  const left = await leaveAll(askLeave, settle)
  if (left === 'kept') return
  if (left === 'busy') return showLinkNotice(t('link.fail.busy'))
  if (target.kind === 'staff') return s.openStaffSettings(target.staffId, target.section)
  if (target.kind === 'officeSettings') return openOfficeSettings()
  const before = useOffice.getState().view
  s.setView(target.view)
  if (target.view === 'shop' && target.section) requestShopTab(target.section)
  else if (target.section) requestSettingsSection(target.section)
  else if (before === target.view && left === 'none' && !wasQuickOpen) showLinkNotice(t('link.fail.same'))
}

/** 바탕화면 비서 창에서 누른 화면 링크를 받는다 (이 PC 창은 onFocus, 다른 PC 창은 officeLinks.onView).
 *  새로 띄운 창이면 직원 목록을 받은 뒤에 연다 (먼저 열면 '없는 직원'이 된다) */
export function useLinkFocus() {
  useEffect(() => {
    let stopWaiting: (() => void) | undefined
    const open = (key: string) => {
      stopWaiting?.()
      if (useOffice.getState().isLoaded) return void openView(key)
      stopWaiting = useOffice.subscribe((s) => {
        if (!s.isLoaded) return
        stopWaiting?.()
        void openView(key)
      })
    }
    const offFocus = window.office.onFocus((focus) => {
      const key = linkFromFocus(focus)
      if (key !== null) open(key)
    })
    const offView = window.officeLinks?.onView?.(open)
    return () => {
      stopWaiting?.()
      offFocus()
      offView?.()
    }
  }, [])
}
