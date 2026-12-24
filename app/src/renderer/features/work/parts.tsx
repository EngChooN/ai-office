// 업무 보드·업무 창이 같이 쓰는 작은 조각 (시안 report/a/board.js·dlg-work.js)
import { useMemo, type ReactNode } from 'react'
import { CheckIcon, CircleAlertIcon, CircleMinusIcon, PauseIcon, RotateCcwIcon, InboxIcon, HourglassIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { DuoIcon } from '@/components/duo-icon'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { waitLabel, waitTime } from '@shared/workWait'
import { queuedIdSet } from '@shared/todayQueue'
import type { Staff, WorkState } from '@shared/types'
import { Avatar } from '../StaffCard'
import { STAGES, subjectName, type BadgeKind } from './boardModel'

/** 직원 대기열에 줄 선 카드 id (staff.queuedTaskIds 모음) — badgeOf·subKind·taskRowState에 넘겨 '순서 기다림'을 가린다 */
export function useQueuedIds(): ReadonlySet<string> {
  const staff = useOffice((s) => s.staff)
  return useMemo(() => queuedIdSet(staff), [staff])
}

export const STAGE_KEY: Record<WorkState, TKey> = {
  queued: 'wk.stage.queued',
  working: 'wk.stage.working',
  awaitingUser: 'wk.stage.awaitingUser',
  review: 'wk.stage.review',
  done: 'wk.stage.done',
}

/** '12분' · '1시간 5분' — since부터 지금까지 (모르면 '') */
export function sinceLabel(since: number | null | undefined, now: number): string {
  const w = waitTime(since, now)
  return w ? waitLabel(w) : ''
}

/** 오늘이면 '14:32', 어제면 '어제 14:32', 그 전이면 '12월 3일 14:32' */
export function clockLabel(ts: number, now = Date.now()): string {
  const day = new Date(ts).toDateString()
  const time = { hour: '2-digit', minute: '2-digit', hour12: false } as const
  if (day === new Date(now).toDateString()) return fmtDate(ts, time)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (day === yesterday.toDateString()) return t('wk.time.yesterday', { time: fmtDate(ts, time) })
  return fmtDate(ts, { month: 'short', day: 'numeric', ...time })
}

/**
 * 5단계 막대: 지난 단계 연파랑, 지금 단계 진파랑 + 굵게 + 점(색만으로 구분하지 않음), 남은 단계 회색.
 * 단계마다 이름 길이만큼 자리를 줘서 이름이 잘리지 않는다 (폰 16px 한 줄, 사이 12px).
 * held = 요금제 한도로 보류: 첫 칸 '대기' 대신 주황 '● 보류' (feedback-1210 hold-A)
 */
export function StageBar({ index, quit, held, className }: { index: number; quit?: boolean; held?: boolean; className?: string }) {
  const now = STAGES[index] ?? 'queued'
  // 그만둔 카드: '완료'에 불이 들어오지 않게 모든 단계를 회색으로 (그만둠 표시는 배지가 한다)
  const at = quit ? -1 : held ? 0 : index
  const label = (s: WorkState) => (held && s === 'queued' ? t('planHold.stage') : t(STAGE_KEY[s]))
  return (
    <ol aria-label={quit ? t('common.quit') : t('wk.stage.aria', { stage: held ? t('planHold.stage') : t(STAGE_KEY[now]) })} className={cn('grid min-w-0 grid-cols-[repeat(5,minmax(max-content,1fr))] gap-x-1.5 gap-y-1 phone:gap-x-3', className)}>
      {STAGES.map((s, i) => (
        <li key={s} aria-current={i === at ? 'step' : undefined} className={cn('text-muted-foreground text-center text-xs leading-[18px] whitespace-nowrap phone:text-base phone:leading-6', i === at && (held ? 'font-bold text-(--wait)' : 'text-primary font-bold'))}>
          <span aria-hidden className={cn('mb-1.5 block h-1.5 rounded-[3px]', i === at ? (held ? 'bg-(--wait)' : 'bg-primary') : i < at ? 'bg-primary/45' : 'bg-[rgba(118,118,128,.2)]')} />
          {i === at && <span aria-hidden>● </span>}
          {label(s)}
        </li>
      ))}
    </ol>
  )
}

/** 상태 배지 (시안: 대기 / 진행 중 / ● 대표 답 기다림 / 검토 / ✓ 완료, 실패·다시 요청·기획 상태) */
export function WorkBadge({ kind, pausedAt, hasAssignee = true }: { kind: BadgeKind; pausedAt?: number; hasAssignee?: boolean }) {
  switch (kind) {
    case 'quit':
      return (
        <Badge variant="neutral">
          <CircleMinusIcon />
          {t('common.quit')}
        </Badge>
      )
    case 'failed':
      return (
        <Badge variant="err">
          <CircleAlertIcon />
          {t('wk.badge.failed')}
        </Badge>
      )
    case 'reworked':
    case 'reworkedWorking':
      return (
        <Badge variant={kind === 'reworked' ? 'neutral' : 'info'}>
          <RotateCcwIcon />
          {t(kind === 'reworked' ? 'wk.badge.reworked' : 'wk.badge.reworkedWorking')}
        </Badge>
      )
    case 'planWaiting':
      return (
        <Badge variant="wait">
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {t('wk.stage.awaitingUser')}
        </Badge>
      )
    case 'planRevise':
      return (
        <Badge variant="info">
          <DuoIcon name="plan" size={12} />
          {t('wk.badge.planRevise')}
        </Badge>
      )
    case 'planPaused':
      return (
        <Badge variant="neutral">
          <PauseIcon />
          {t('wk.badge.planPaused', { time: pausedAt ? clockLabel(pausedAt) : '' })}
        </Badge>
      )
    case 'aggregating':
      return (
        <Badge variant="info">
          <InboxIcon />
          {t('wk.badge.aggregating')}
        </Badge>
      )
    case 'held':
      // 보통은 시각까지 적힌 HoldBadge(components/hold-badge)를 쓴다 — 보류 항목이 없을 때의 짧은 이름표
      return (
        <Badge variant="wait">
          <HourglassIcon />
          {t('planHold.stage')}
        </Badge>
      )
    case 'waitTurn':
      return (
        <Badge variant="neutral">
          <HourglassIcon />
          {t('wk.badge.waitTurn')}
        </Badge>
      )
    case 'reviewed':
      return (
        <Badge variant="ok">
          <CheckIcon />
          {t('wk.badge.reviewed')}
        </Badge>
      )
    case 'awaitingUser':
      return (
        <Badge variant="wait">
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {t('wk.stage.awaitingUser')}
        </Badge>
      )
    case 'done':
      return (
        <Badge variant="ok">
          <CheckIcon />
          {t('wk.stage.done')}
        </Badge>
      )
    case 'working':
    case 'review':
      return <Badge variant="info">{t(STAGE_KEY[kind])}</Badge>
    default:
      return <Badge variant="neutral">{t(kind === 'queued' && !hasAssignee ? 'wk.badge.queuedNone' : STAGE_KEY[kind])}</Badge>
  }
}

const AVATAR_SIZE = { 20: 'size-5', 24: 'size-6', 28: 'size-7', 32: 'size-8' } as const

/** 얼굴 + 이름 (없으면 '담당 없음') */
export function FaceName({ staff, size = 20, children, className }: { staff: Pick<Staff, 'avatar' | 'name' | 'teamId'> | undefined; size?: keyof typeof AVATAR_SIZE; children?: ReactNode; className?: string }) {
  return (
    <span className={cn('text-muted-foreground flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] leading-5 phone:text-sm phone:leading-[22px]', className)}>
      {staff && <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className={cn('shrink-0', AVATAR_SIZE[size])} />}
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {staff ? staff.name : t('wk.meta.none')}
        {children}
      </span>
    </span>
  )
}

export const useStaffById = (id: string | null | undefined) => useOffice((s) => (id ? s.staff.find((x) => x.id === id) : undefined))

/** 창 안 구역: 작은 제목 + 내용 */
export function Section({ title, children, className }: { title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <h3 className="text-muted-foreground text-[13px] leading-5 font-semibold phone:text-base phone:leading-6">{title}</h3>
      {children}
    </section>
  )
}

/** 인용 상자 (업무 원문·목표·보고 본문) */
export function Quote({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('selectable rounded-(--r-in) bg-(--surface-2) px-4 py-3 text-sm leading-[22px] [overflow-wrap:anywhere] phone:text-base phone:leading-6', className)}>{children}</div>
}

/** 영향 줄: 알약 여러 개 (warn = 노랑 강조) */
export function Impact({ items, className }: { items: { text: string; warn?: boolean }[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)}>
      {items.map((x) => (
        <li key={x.text} className={cn('rounded-full px-2.5 py-0.5 text-xs leading-[18px] phone:text-sm phone:leading-[22px]', x.warn ? 'bg-(--wait-bg) text-(--wait) font-semibold' : 'bg-(--fill) text-foreground')}>
          {x.text}
        </li>
      ))}
    </ul>
  )
}

/** 사실 칸 (dt/dd 두 줄씩) */
export function Facts({ rows, className }: { rows: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3 gap-y-1.5 text-[13px] leading-5 phone:gap-y-2 phone:text-base phone:leading-6', className)}>
      {rows.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-muted-foreground font-medium">{k}</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** 접는 '자세히' (시안 R.adv) */
export function More({ label, children, className, defaultOpen }: { label: ReactNode; children: ReactNode; className?: string; defaultOpen?: boolean }) {
  return (
    <details className={cn('group min-w-0', className)} open={defaultOpen}>
      <summary className="text-primary flex min-h-8 cursor-pointer list-none items-center gap-1 text-[13px] font-semibold phone:min-h-12 phone:text-base [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="inline-block w-4 group-open:hidden">
          ＋
        </span>
        <span aria-hidden className="hidden w-4 group-open:inline-block">
          −
        </span>
        {label}
      </summary>
      <div className="mt-1.5 flex flex-col gap-2">{children}</div>
    </details>
  )
}

/** 글자 링크 모양 버튼 ('개발팀 단체방 ›') */
export function LinkButton({ children, onClick, className }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn('text-primary focus-ring rounded-sm text-left font-semibold hover:underline phone:min-h-12', className)}>
      {children}
    </button>
  )
}

/** 한국어 화면이면 '백서버가'처럼 이름 뒤에 이/가를 붙인다 (사전 {name} 자리) */
export const subj = (name: string) => subjectName(name, t('wk.lang') === 'ko')
