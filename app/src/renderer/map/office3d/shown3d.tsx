// 공사 중인 3D 사무실에서 지금 보일 모습 — 공사가 끝날 때까지는 예전 레벨·땅·방 단계로 쓴다.
// 시각은 모습이 바뀔 때만 새로 읽고, 남은 시간 글자만 매초 다시 그린다
import { useEffect, useMemo, useState } from 'react'
import { HammerIcon } from 'lucide-react'
import { useNow } from '@/features/status'
import { cn } from '@/lib/utils'
import { useOffice, useViewLevel } from '@/store'
import { t } from '@shared/i18n'
import { leftMs, nextChange, percentOf, shownLevel, type Work3d } from '@shared/office3dWorks'
import { useIsOffice3d } from './office3dMode'

const SECOND = 1000
const MINUTE = 60 * SECOND
/** 바뀌는 순간을 살짝 지나서 읽는다 */
const LATE_MS = 60

/** 공사 모습을 정하는 시각: 단계가 넘어가거나 끝날 때 새로 읽는다 */
export function useWorksNow(): number {
  const works = useOffice((s) => s.office3d?.works)
  const [tick, setTick] = useState(0)
  const now = useMemo(() => Date.now(), [works, tick])
  useEffect(() => {
    const next = nextChange(works, now)
    if (next === null) return
    const refresh = () => setTick((n) => n + 1)
    const timer = window.setTimeout(refresh, Math.max(0, next - Date.now()) + LATE_MS)
    // 화면이 잠들었다 깨면 타이머가 늦을 수 있다
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [works, now])
  return now
}

/** 사무실에 보일 레벨. 예전 사무실에는 공사가 없다 */
export function useShownLevel(): number {
  const level = useViewLevel()
  const isPreview = useOffice((s) => s.previewLevel !== null)
  const doc = useOffice((s) => s.office3d)
  const is3d = useIsOffice3d()
  const now = useWorksNow()
  return is3d && !isPreview ? shownLevel(level, doc, now) : level
}

const leftText = (ms: number) => (ms >= MINUTE ? t('d3.work.min', { n: Math.ceil(ms / MINUTE) }) : t('d3.work.sec', { n: Math.max(1, Math.ceil(ms / SECOND)) }))
/** '공사 중 · 3분 남음' */
export function WorkLeft({ work, label = t('d3.work.on'), hasBar = false, className }: { work: Work3d; label?: string; hasBar?: boolean; className?: string }) {
  const now = useNow(SECOND)
  const pct = percentOf(work, now)
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums', className)}>
      <HammerIcon aria-hidden className="size-3.5 shrink-0" />
      {label} · {leftText(leftMs(work, now))}
      {hasBar && (
        <span role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-[72px] overflow-hidden rounded-full bg-(--fill)">
          <i className="bg-primary block h-full transition-[width]" style={{ width: `${pct}%` }} />
        </span>
      )}
    </span>
  )
}
