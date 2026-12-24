import { useEffect } from 'react'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOffice } from '@/store'
import { providerBannerAction } from '@/lib/providerBanner'
import { PROVIDER_SECTION_ID, useProviders } from './ProviderCards'
import { requestSettingsSection } from './SettingsPage'
import { t } from '@shared/i18n'
import { BandMotion } from '@/components/band-motion'

// 0.14.0 안내 띠 (한 번만): 업데이트한 사람에게 GPT(Codex) 직원도 쓸 수 있다고 알린다. 닫거나 누르면 다시 띄우지 않는다
// 직원이 0명이면 빈 사무실 띠가 먼저 떠 있으니 고용한 뒤에 띄운다

export function ProviderBanner() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const isSeen = useOffice((s) => s.settings.isProviderBannerSeen)
  const setView = useOffice((s) => s.setView)
  // 빠른 대화 임시 직원은 고용한 직원으로 세지 않는다
  const staffCount = useOffice((s) => s.staff.filter((x) => !x.isQuick).length)
  // 띄울 수도 있는 사람만 Codex 상태를 묻는다 (조회에 몇 초 걸린다)
  const { status } = useProviders(isLoaded && isOnboarded && !isSeen)
  const action = providerBannerAction({ isLoaded, isOnboarded, isSeen, codexState: status?.codex.state ?? null, staffCount })

  const markSeen = () => void window.office.updateSettings({ isProviderBannerSeen: true })
  useEffect(() => {
    if (action === 'markSeen') void window.office.updateSettings({ isProviderBannerSeen: true })
  }, [action])

  const handleOpen = () => {
    markSeen()
    setView('settings')
    // 설정의 'AI·업무' 분류로 바꾼 뒤 'AI 공급자' 칸으로
    requestSettingsSection(PROVIDER_SECTION_ID)
  }
  // 시안 onboarding · account-banner 모양: 본문 위 둥근 띠(줄바꿈 허용) + 주 버튼 + 닫기(40, 폰 48)
  // 나타날 때 펼쳐지고, 닫으면 접히며 사라진다 (29절)
  return (
    <BandMotion>
      {action === 'show' && (
    <div className="shrink-0 px-4 pt-3">
      <div role="status" className="phone:text-base flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-(--r-card) bg-(--sel) py-2 pr-2 pl-4 text-sm leading-5">
        <div className="min-w-0 flex-[1_1_240px]">
          <b className="block">{t('v3onb.banner.title')}</b>
          <span className="text-muted-foreground">{t('v3onb.banner.desc')}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" onClick={handleOpen}>
            {t('provider.banner.open')}
          </Button>
          <Button size="icon" variant="ghost" className="phone:size-12" onClick={markSeen} aria-label={t('v3onb.banner.close')} title={t('v3onb.banner.close')}>
            <XIcon />
          </Button>
        </div>
      </div>
    </div>
      )}
    </BandMotion>
  )
}
