// 직원 얼굴·작은 표시 부품 — 여러 화면이 같이 쓴다. 옛 명함 카드(카드 격자)는 2.0 직원 목록(목록 + 프로필)으로 바뀌어 없앴다
import { type CSSProperties } from 'react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { initialTextClass } from '@/lib/initialText'
import { avatarUrl } from '@/map/sprites'
import { useOffice, useWorkMode } from '@/store'
import { formatElapsed, initials } from '@shared/dashboard'
import type { Staff } from '@shared/types'
import { STATUS_META, statusMetaOf, useNow } from './status'
import { t } from '@shared/i18n'
import { unreadLabel } from '@shared/unreadReports'

const ELAPSED_TICK_MS = 60_000

/** 업무 모드의 이니셜 원. 팀 색은 배경 대신 옅은 틴트와 테두리로 써서 글자 대비를 지킨다 */
function InitialAvatar({ name, teamId, className }: { name: string; teamId?: string | null; className?: string }) {
  const color = useOffice((s) => s.teams.find((tm) => tm.id === teamId)?.color)
  const style: CSSProperties | undefined = color
    ? {
        backgroundColor: `color-mix(in oklab, ${color} 22%, var(--card))`,
        borderColor: `color-mix(in oklab, ${color} 60%, transparent)`,
      }
    : undefined
  const text = initials(name)
  return (
    <span
      aria-hidden
      data-slot="initial-avatar"
      title={name}
      style={style}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border font-semibold whitespace-nowrap',
        color ? 'text-foreground' : 'bg-muted text-muted-foreground',
        initialTextClass(className, text),
        className,
      )}
    >
      {text}
    </span>
  )
}

/** 직원 아바타. 업무 모드면 픽셀 캐릭터 대신 이니셜 원 (이름을 모르면 캐릭터 그대로) */
export function Avatar({ avatar, className, name, teamId }: { avatar: number; className?: string; name?: string; teamId?: string | null }) {
  const isWorkMode = useWorkMode()
  if (isWorkMode && name) return <InitialAvatar name={name} teamId={teamId} className={className} />
  return <img src={avatarUrl(avatar, true)} alt="" className={cn('size-10 shrink-0 object-contain [image-rendering:pixelated]', className)} />
}

/** 팀장·랩 리드 표시. 업무 모드면 ★ 대신 "리드" 글자 */
/** 튜토리얼 연습 데이터 꼬리표 (직원·카드·회의 공용) */
export function PracticeBadge({ className }: { className?: string }) {
  return <span className={cn('bg-status-waiting shrink-0 rounded px-1.5 text-[10px] font-semibold text-background', className)}>{t('tutorial.badge.practice')}</span>
}

/** 안 읽은 보고 개수 배지 (대표가 직원 패널을 열면 사라진다). 0이면 그리지 않는다 */
export function UnreadBadge({ staff, className }: { staff: Staff; className?: string }) {
  const n = staff.unreadReports ?? 0
  const label = unreadLabel(n)
  if (!label) return null
  const title = t('staffCard.unread', { n })
  return (
    <span
      role="status"
      aria-label={title}
      title={title}
      className={cn('bg-primary text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums', className)}
    >
      {label}
    </span>
  )
}

/** isLab: 랩장 표시 (기본은 팀장) */
export function LeadMark({ isLab = false }: { isLab?: boolean }) {
  const isWorkMode = useWorkMode()
  if (!isWorkMode) return <span className="shrink-0 text-status-waiting">★</span>
  return (
    <Badge variant="outline" className="border-primary/40 text-primary h-4 shrink-0 px-1.5 text-[10px]">
      {t(isLab ? 'staffCard.labLead' : 'staffCard.lead')}
    </Badge>
  )
}

export function StatusDot({ staff }: { staff: Staff }) {
  const meta = statusMetaOf(staff)
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 text-xs font-medium whitespace-nowrap', meta.text)}>
      <span className={cn('size-2 shrink-0 rounded-full', meta.dot, staff.status === 'working' && 'animate-pulse')} />
      {meta.label}
    </span>
  )
}

/** 지금 상태가 이어진 시간 ("12분째"). 퇴근했거나 옛 main이라 시각을 모르면 숨긴다 */
export function Elapsed({ staff, className }: { staff: Staff; className?: string }) {
  const now = useNow(ELAPSED_TICK_MS)
  if (staff.status === 'offline' || !staff.statusSince) return null
  const tone = staff.status === 'waiting' || staff.status === 'error' ? STATUS_META[staff.status].text : 'text-muted-foreground'
  return <span className={cn('text-[11px] whitespace-nowrap tabular-nums', tone, className)}>{formatElapsed(Math.max(0, now - staff.statusSince))}</span>
}
