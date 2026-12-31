// 2.1 안내의 단추가 여는 곳. 업무 모드이거나 예전 사무실로 보던 사람은 누른 순간 새 사무실로 바뀐다
import { showToast } from '@/lib/toast'
import type { Item21 } from '@/lib/whatsNew21'
import { setOffice3d } from '@/map/office3d/office3dMode'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

/** 새 사무실로. 업무 모드를 못 끄면 들어가지 않는다 */
export async function enterOffice(isInside = true): Promise<boolean> {
  if (useOffice.getState().settings.isWorkMode) {
    const isOk = await window.office.updateSettings({ isWorkMode: false }).then(
      () => true,
      () => false,
    )
    if (!isOk) {
      showToast(t('v3office.settings.saveFail'))
      return false
    }
    // 바뀐 설정이 돌아오기 전에는 사무실이 업무 화면으로 되돌아간다
    useOffice.setState((s) => ({ settings: { ...s.settings, isWorkMode: false } }))
  }
  setOffice3d(true)
  const s = useOffice.getState()
  s.setView('map')
  s.setInside(isInside)
  return true
}

export async function goItem21(key: Item21) {
  if (!(await enterOffice())) return
  if (key === 'goal') (await import('@/map/office3d/sitesUi3d')).openSiteWindow({ kind: 'start' })
  else if (key === 'paper') {
    const { openPaper, usePapers } = await import('@/map/office3d/papers3d')
    await openPaper()
    if (!usePapers.getState().openId) showToast({ title: t('d3.paper.none') })
  } else if (key === 'copy') {
    useOffice.getState().setDecorating(true)
    ;(await import('@/map/office3d/decor3d')).useDecor3d.setState({ tab: 'room', isPrints: true })
  }
}
