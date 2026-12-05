// 보고·결과물 화면의 작은 부품 (시안 report/a/results.js · theme.css): 칸·얼굴·배지·종류 칩·기기 점·시각 글자
import type { ReactNode } from 'react'
import { CheckIcon, CircleMinusIcon, ClockIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/features/StaffCard'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { ResultKind } from '@shared/resultsView'
import { fmtDate, t } from '@shared/i18n'

/** 흰 판 (시안 .pane) */
export function Pane({
  className,
  children,
  ...rest
}: {
  className?: string
  children: ReactNode
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('bg-card rounded-card min-w-0 overflow-hidden shadow-(--shadow-card)', className)} {...rest}>
      {children}
    </section>
  )
}

/** 작은 흰 판 (시안 .card) */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('bg-card rounded-card min-w-0 p-4 shadow-(--shadow-card)', className)}>{children}</div>
}

/** 칸 위 작은 회색 이름 (시안 .lbl-s) */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('text-muted-foreground mb-1.5 text-xs leading-[18px] font-semibold', className)}>{children}</div>
}

/** 직원 얼굴 — 해고한 직원은 이름 첫 글자 원 */
export function Face({ staffId, name, size }: { staffId: string; name: string; size: 20 | 32 | 48 }) {
  const staff = useOffice((s) => s.staff.find((x) => x.id === staffId))
  const box = size === 20 ? 'size-5' : size === 32 ? 'size-8' : 'size-12'
  if (staff) return <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className={cn(box, 'shrink-0 rounded-full')} />
  return (
    <span aria-hidden className={cn(box, 'bg-(--surface-2) text-muted-foreground inline-flex shrink-0 items-center justify-center rounded-full text-xs font-bold')}>
      {name.slice(0, 1)}
    </span>
  )
}

/** 완료 / 검토 대기 / 그만둠(회색) 배지 */
export function ResultBadge({ state }: { state: 'done' | 'review' | 'quit' }) {
  if (state === 'quit')
    return (
      <Badge variant="neutral">
        <CircleMinusIcon />
        {t('common.quit')}
      </Badge>
    )
  return state === 'done' ? (
    <Badge variant="ok">
      <CheckIcon strokeWidth={3} />
      {t('v2results.badge.done')}
    </Badge>
  ) : (
    <Badge variant="wait">
      <ClockIcon strokeWidth={2.5} />
      {t('v2results.badge.review')}
    </Badge>
  )
}

/** 종류 칩 "화면 2" (시안 .results-type) */
export function KindChip({ kind, n }: { kind: ResultKind; n: number }) {
  return (
    <span className="text-foreground inline-flex h-6 items-center gap-1 rounded-full bg-(--surface-2) px-2.5 text-xs leading-[18px] font-semibold whitespace-nowrap">
      {t(`v2results.kind.${kind}`)}
      {n > 0 && ` ${n}`}
    </span>
  )
}

/** 기기 + 연결 점 (시안 .dev / .dev.off) */
export function DeviceDot({ name, isOn, showOff = true }: { name: string; isOn: boolean; showOff?: boolean }) {
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1 text-xs leading-[18px]">
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', isOn ? 'bg-(--ok)' : 'bg-(--err)')} />
      {name}
      {!isOn && showOff && ` · ${t('v2results.device.off')}`}
    </span>
  )
}

const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
const DAY = 24 * 60 * 60 * 1000
const hm = (ms: number) => fmtDate(ms, { hour: '2-digit', minute: '2-digit', hour12: false })

/** "오늘 14:40" · "어제 17:20" · "12월 1일 18:10" */
export function whenText(ms: number, now = Date.now()): string {
  const today = startOfDay(now)
  if (ms >= today) return `${t('v2results.day.today')} ${hm(ms)}`
  if (ms >= today - DAY) return `${t('v2results.day.yesterday')} ${hm(ms)}`
  return fmtDate(ms, {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** 처리 이력 시각: 오늘이면 "14:40", 아니면 "12/1 14:40" */
export function shortTime(ms: number, now = Date.now()): string {
  return ms >= startOfDay(now)
    ? hm(ms)
    : fmtDate(ms, {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
}

/** 하루 이름: 오늘 · 어제 · "12월 1일" */
export function dayText(ms: number, now = Date.now()): string {
  const today = startOfDay(now)
  if (ms >= today) return t('v2results.day.today')
  if (ms >= today - DAY) return t('v2results.day.yesterday')
  return fmtDate(ms, { month: 'long', day: 'numeric' })
}

/** 회색 뼈대 줄 (시안 .sk) */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block h-3.5 rounded-md bg-(--surface-2)', className)} />
}

/** 글자 안내가 붙은 돌아가는 원 (시안 .loading-note) */
export function LoadingNote({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="text-muted-foreground flex items-center gap-2 text-[13px] leading-5">
      <span aria-hidden className="border-(--line) size-3.5 shrink-0 animate-spin rounded-full border-2 border-t-(--primary) motion-reduce:animate-none" />
      {children}
    </div>
  )
}
