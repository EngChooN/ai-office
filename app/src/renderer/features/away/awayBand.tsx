// 자리를 비운 동안 — 아일랜드 한 줄. 그사이 쌓인 알림들을 묶어 먼저 보이고, 돌아온 뒤 새로 물어본 것이 있으면 그 알림이 먼저다
import { useEffect } from 'react'
import { CoffeeIcon } from 'lucide-react'
import { t } from '@shared/i18n'
import { LineShell } from '../island/IslandView'
import type { IslandBand } from '../islandBand'
import { awayLine } from './awayText'
import { closeAway, openAway, useAwayReport, useAwayUi } from './useAway'

/** 폰은 머리 줄을 덮으므로 이만큼만 보이고 접는다 (할 일은 메뉴 숫자에 그대로 있다) */
const PHONE_MS = 12_000

export function useAwayBand(variant: 'pc' | 'phone'): IslandBand | null {
  const report = useAwayReport()
  const isOpen = useAwayUi((s) => s.isOpen)
  const isShown = report !== null
  useEffect(() => {
    if (variant !== 'phone' || !isShown || isOpen) return
    const timer = setTimeout(closeAway, PHONE_MS)
    return () => clearTimeout(timer)
  }, [variant, isShown, isOpen])
  if (!report || (isOpen && variant === 'phone')) return null
  return {
    node: <LineShell variant={variant} tone="prog" icon={<CoffeeIcon className="size-[13px]" strokeWidth={2.6} />} title={variant === 'pc' ? t('away.title') : awayLine(report)} sub={variant === 'pc' ? awayLine(report) : undefined} onBody={openAway} act={t('away.see')} onAct={openAway} onClose={closeAway} />,
    isUrgent: !report.decide.some((x) => x.since > report.span.to),
  }
}
