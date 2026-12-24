// 요금제 한도 보류 표시 (feedback-1210 hold-A): '⏳ 한도로 보류 · 오후 6:30 시작' 이름표 + [▷ 바로 시작] — 업무 보드·카드·직원·사무실·프로젝트 방이 같이 쓴다
import { useMemo, useState } from 'react'
import { HourglassIcon, PlayIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { heldOfStaff, heldTaskMap, isStartLocked, type HeldItem } from '@shared/planHold'
import { resetClock } from '@/features/PlanUsageCard'

/** 보류 중인 업무 카드 id → 항목 */
export function useHeldTasks(): ReadonlyMap<string, HeldItem> {
  const items = useOffice((s) => s.planHold?.items)
  return useMemo(() => heldTaskMap(items), [items])
}

/** 그 직원의 보류 항목 (없으면 null) */
export function useHeldOfStaff(staffId: string): HeldItem | null {
  const items = useOffice((s) => s.planHold?.items)
  return useMemo(() => heldOfStaff(items, staffId), [items, staffId])
}

/** '한도로 보류 · 오후 6:30 시작' — 시각을 모르거나 이미 지났으면 '한도로 보류 · 한도 풀리면 시작' */
export function holdText(item: Pick<HeldItem, 'resumeAt'>): string {
  const at = item.resumeAt
  return at && at > Date.now() ? t('planHold.badge', { time: resetClock(at) }) : t('planHold.badgeUnknown')
}

/** 말풍선용 짧은 글: '오후 6:30 시작' / '한도 보류' */
export function holdShortText(item: Pick<HeldItem, 'resumeAt'>): string {
  const at = item.resumeAt
  return at && at > Date.now() ? t('planHold.short', { time: resetClock(at) }) : t('planHold.shortUnknown')
}

/** 직원 패널 보류 띠용 시작 시각: '오후 6:30 시작' / '한도 풀리면 시작' (머리에 '한도로 보류'가 이미 있어서) */
export function holdStartText(item: Pick<HeldItem, 'resumeAt'>): string {
  const at = item.resumeAt
  return at && at > Date.now() ? t('planHold.short', { time: resetClock(at) }) : t('planHold.startsOnReset')
}

/** 주황 이름표 (기존 '대기'·'쉬는 중' 배지 자리). isCompact = 좁은 목록용 '보류 · 오후 6:30 시작' (전체 글은 title) */
export function HoldBadge({ item, isCompact, className }: { item: Pick<HeldItem, 'resumeAt'>; isCompact?: boolean; className?: string }) {
  const at = item.resumeAt
  const short = isCompact && at && at > Date.now() ? t('planHold.badgeShort', { time: resetClock(at) }) : null
  return (
    <Badge variant="wait" title={short ? holdText(item) : undefined} className={cn('phone:h-auto phone:min-h-6 phone:text-sm phone:whitespace-normal', className)}>
      <HourglassIcon aria-hidden />
      {short ?? holdText(item)}
    </Badge>
  )
}

/**
 * [▷ 바로 시작]: 그 보류 항목 하나만 지금 시작 (다른 보류·회복 시각은 그대로). 누른 항목의 요청이 끝날 때까지만 잠근다 —
 * 잠금은 항목 id에 묶여 있어, 같은 직원의 다음 보류(A 시작 → B 표시)로 바뀌면 바로 풀린다 (isStartLocked)
 */
export function StartNowButton({ item, variant = 'secondary', size, className }: { item: Pick<HeldItem, 'id' | 'label'>; variant?: 'secondary' | 'ghost'; size?: 'sm' | 'default'; className?: string }) {
  const [startingId, setStartingId] = useState<string | null>(null)
  const start = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const { id, label } = item
    setStartingId(id)
    try {
      await window.office.releasePlanHoldItem(id)
      showToast({ kind: 'ok', title: t('v3pay.held.started', { label }) })
    } catch {
      showToast({ kind: 'err', title: t('v3pay.held.failTitle'), desc: t('planHold.itemMissing') })
    } finally {
      setStartingId((cur) => (cur === id ? null : cur))
    }
  }
  return (
    <Button type="button" variant={variant} size={size} disabled={isStartLocked(startingId, item.id)} className={className} onClick={(e) => void start(e)}>
      <PlayIcon aria-hidden />
      {t('planHold.startNow')}
    </Button>
  )
}
