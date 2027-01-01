import { create } from 'zustand'
import { useOffice } from '@/store'
import { getLayoutState, subscribeLayout } from '@/layout/layoutState'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'

/** 사무실 보기의 '사무실 설정'(낮·밤·근무시간)이 어디에 열렸는지 — PC는 버튼 아래 작은 창(pop), 폰은 아래에서 올라오는 시트(sheet) */
export type OfficeSettingsOpen = null | 'pop' | 'sheet'

export const useOfficeSettingsOpen = create<{ open: OfficeSettingsOpen }>(() => ({ open: null }))

export const setOfficeSettingsOpen = (open: OfficeSettingsOpen) => useOfficeSettingsOpen.setState({ open })

// 사무실 안쪽 화면을 떠나거나 업무 모드로 바뀌면 닫는다 (다음에 사무실 보기를 열 때 저절로 뜨지 않게).
// 폰↔태블릿 배치가 바뀌어도 닫는다 (PC 작은 창이 숨은 버튼 자리로 떠 버리지 않게)
const offStore = useOffice.subscribe((s) => {
  if (useOfficeSettingsOpen.getState().open && (s.view !== 'map' || !s.isInside || s.settings.isWorkMode)) setOfficeSettingsOpen(null)
})
let wasPhone = getLayoutState().isPhone
const offLayout = subscribeLayout(() => {
  const isPhone = getLayoutState().isPhone
  if (isPhone !== wasPhone) setOfficeSettingsOpen(null)
  wasPhone = isPhone
})
import.meta.hot?.dispose(() => {
  offStore()
  offLayout()
})

/** 지금 폰 배치인지 — 화면(map)은 useLayout 훅을 쓰지 않으므로(mobile.test) 같은 판정(layoutState — 모바일 설치 install.ts만 바꾸고 데스크톱은 늘 false)을 한 번 읽는다 */
const isPhoneNow = () => getLayoutState().isPhone || document.querySelector('[data-office3d][data-layout=phone]') !== null

/** 다른 화면(설정 페이지)에서 '사무실 설정'으로 가기: 사무실 보기 안쪽으로 옮기고 연다. 업무 모드엔 사무실이 없어 열지 않는다.
 *  직원이 없으면 사무실 그림(과 층 막대의 톱니)이 없어 열 곳이 없다 — 사무실 보기로만 옮기고 알린다 */
export function openOfficeSettings() {
  const st = useOffice.getState()
  if (st.settings.isWorkMode) return
  if (!st.staff.some((s) => !s.isQuick)) {
    st.setView('map')
    showToast(t('v3office.settings.noStaff'))
    return
  }
  st.setDecorating(false)
  st.setView('map')
  st.setInside(true)
  setOfficeSettingsOpen(isPhoneNow() ? 'sheet' : 'pop')
}
