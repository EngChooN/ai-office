import { BotIcon, ChevronRightIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

// 완전 자율 켜짐 표시 — 아일랜드 알약 옆 칩 · 펼친 카드 머리 아래 줄 · 폰 본문 첫 줄. 설정 칸·목록은 AutoApprove.tsx
// 아일랜드(lib/toast)는 휴대폰 어댑터 설치 전에 불리므로 이 파일은 가볍게 둔다: 설정 화면(SettingsPage)은 누를 때 불러온다

/** 설정의 '완전 자율' 접는 줄 — 배지를 누르면 이 줄을 펼쳐 간다 (settingsSections SIMPLE_SECTIONS·FOLD_SECTIONS에 같은 글자) */
export const AUTO_APPROVE_SECTION_ID = 'settings-auto-approve'

/** 배지를 누르면: 설정 › 완전 자율 줄을 펼쳐서 (fill-spec B6-②) */
function openAutoSettings() {
  useOffice.getState().setView('settings')
  void import('./SettingsPage').then((m) => m.requestSettingsSection(AUTO_APPROVE_SECTION_ID))
}

/**
 * 켜져 있을 때만 "🤖 완전 자율 켜짐 · 끌 때까지" (시안 shell auto-on). 누르면 설정의 완전 자율 칸으로 간다 — 끄기도 그 칸에서.
 * variant: phone = 폰 본문 첫 줄(제목 + 설명 + ›) · island = 펼친 아일랜드 카드 머리 아래 한 줄
 */
export function AutoApproveBadge({ variant, className }: { variant: 'phone' | 'island'; className?: string }) {
  const auto = useOffice((s) => s.autoApprove)
  if (!auto.isActive) return null
  const label = t('v3shell.auto.fullOn', { until: t('v3shell.auto.untilOff') })
  const aria = t('v3shell.auto.open', { label })
  if (variant === 'phone')
    return (
      <button
        type="button"
        onClick={openAutoSettings}
        aria-label={aria}
        className={cn('flex min-h-14 w-full min-w-0 items-center gap-2.5 rounded-(--r-in) bg-(--wait-bg) px-4 py-2 text-left text-(--wait)', className)}
      >
        <BotIcon aria-hidden className="size-5 shrink-0" />
        <span className="min-w-0 flex-1 text-base leading-6">
          <b className="block font-bold [overflow-wrap:anywhere]">{label}</b>
          <span className="text-foreground block">{t('v3shell.auto.phoneDesc')}</span>
        </span>
        <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
      </button>
    )
  return (
    <button
      type="button"
      onClick={openAutoSettings}
      aria-label={aria}
      title={aria}
      className={cn('flex min-h-8 w-full min-w-0 shrink-0 items-center gap-1.5 rounded-full bg-(--wait-bg) px-3 text-left text-[13px] leading-5 font-bold text-(--wait) [-webkit-app-region:no-drag]', className)}
    >
      <BotIcon aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  )
}

/** 아일랜드 알약 옆 작은 칩 "🤖 자율" — 켜졌을 때만. 알약 안이 아니라 형제 버튼(버튼 중첩·클릭 겹침 방지). 누르면 설정 › 완전 자율 */
export function AutoApproveChip({ className }: { className?: string }) {
  const isActive = useOffice((s) => s.autoApprove.isActive)
  if (!isActive) return null
  const label = t('v3shell.auto.fullOn', { until: t('v3shell.auto.untilOff') })
  return (
    <button type="button" onClick={openAutoSettings} aria-label={t('v3shell.auto.open', { label })} title={label} className={cn('isl-auto-chip', className)}>
      <BotIcon aria-hidden className="size-3.5 shrink-0" />
      <span>{t('v3shell.auto.short')}</span>
    </button>
  )
}
