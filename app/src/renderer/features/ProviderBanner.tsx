import { useEffect } from 'react'
import { useOffice } from '@/store'
import { providerBannerAction } from '@/lib/providerBanner'
import { PROVIDER_SECTION_ID, useProviders } from './ProviderCards'
import { requestSettingsSection } from './SettingsPage'

// 0.14.0 안내 (한 번만, 아일랜드 한 줄 — islandBand.tsx): 업데이트한 사람에게 GPT(Codex) 직원도 쓸 수 있다고 알린다. 닫거나 누르면 다시 띄우지 않는다
// 직원이 0명이면 빈 사무실 띠가 먼저 떠 있으니 고용한 뒤에 띄운다

export function useProviderNotice(isOn: boolean) {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const isSeen = useOffice((s) => s.settings.isProviderBannerSeen)
  const setView = useOffice((s) => s.setView)
  // 빠른 대화 임시 직원은 고용한 직원으로 세지 않는다
  const staffCount = useOffice((s) => s.staff.filter((x) => !x.isQuick).length)
  // 띄울 수도 있는 사람만 Codex 상태를 묻는다 (조회에 몇 초 걸린다)
  const { status } = useProviders(isOn && isLoaded && isOnboarded && !isSeen)
  const action = providerBannerAction({ isLoaded, isOnboarded, isSeen, codexState: status?.codex.state ?? null, staffCount })

  const markSeen = () => void window.office.updateSettings({ isProviderBannerSeen: true })
  useEffect(() => {
    if (isOn && action === 'markSeen') void window.office.updateSettings({ isProviderBannerSeen: true })
  }, [isOn, action])

  const handleOpen = () => {
    markSeen()
    setView('settings')
    // 설정의 'AI·업무' 분류로 바꾼 뒤 'AI 공급자' 칸으로
    requestSettingsSection(PROVIDER_SECTION_ID)
  }
  return { isShown: isOn && action === 'show', open: handleOpen, close: markSeen }
}
