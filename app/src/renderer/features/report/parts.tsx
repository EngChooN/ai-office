// 하루 기록(시안 report/a/report.js)이 쓰는 작은 부품 — 요약 칸·종류 배지·기록 한 줄·날짜 줄.
// 칸·상세 틀은 today/parts(SplitLayout·Pane·DetailFrame 등)를 그대로 쓴다.
import { useRef, type ReactNode } from 'react'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { LogEntry, LogType, Staff } from '@shared/types'
import { t, trOr, type TKey } from '@shared/i18n'
import { internalName } from '@shared/instructionHead'
import { oneLine, recordKind } from '@shared/recordDay'
import { StatusBadge, type Tone } from '../today/parts'

/** 줄 종류: 기록 종류 + 진행 중(지금 일하는 직원) */
export type LineKind = 'done' | 'instruction' | 'approval' | 'error' | 'run' | 'other'

const KIND_LABEL: Record<Exclude<LineKind, 'other'>, TKey> = {
  done: 'v3report.kind.done',
  instruction: 'v3report.kind.instruction',
  approval: 'v3report.kind.approval',
  error: 'v3report.kind.error',
  run: 'v3report.kind.run',
}
const KIND_TONE: Record<LineKind, Tone> = { done: 'ok', instruction: 'info', approval: 'neutral', error: 'err', run: 'info', other: 'neutral' }
/** 종류가 '그 밖'인 기록(답·상태·커밋·도구)은 기록 이름 그대로 */
const OTHER_LABEL: Partial<Record<LogType, TKey>> = {
  reply: 'report.log.reply',
  tool: 'report.log.tool',
  status: 'report.log.status',
  delegate: 'report.log.delegate',
  commit: 'report.log.commit',
}

export function lineKindOf(log: Pick<LogEntry, 'type'>): LineKind {
  const k = recordKind(log.type)
  return k === 'tool' || k === 'other' ? 'other' : k
}

export function KindBadge({ kind, type }: { kind: LineKind; type?: LogType }) {
  const label = kind === 'other' ? t(OTHER_LABEL[type ?? 'reply'] ?? 'report.log.reply') : t(KIND_LABEL[kind])
  return <StatusBadge tone={KIND_TONE[kind]}>{label}</StatusBadge>
}

/** 요약 한 칸 (시안 .report-stat): 이름 · 큰 숫자 · 작은 설명. 누르면 그 종류만 (다시 누르면 전체) */
export function StatCard({ label, value, sub, isBad, isOn, onClick }: { label: string; value: ReactNode; sub?: string; isBad?: boolean; isOn?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <span className="text-muted-foreground phone:text-sm phone:leading-5 block text-xs leading-[18px]">{label}</span>
      <b className={cn('phone:text-[20px] phone:leading-7 block text-2xl leading-8 font-bold tabular-nums', isBad && 'text-(--err)')}>{value}</b>
      {sub && <i className="text-muted-foreground phone:text-[13px] phone:leading-5 block text-xs leading-[18px] not-italic [overflow-wrap:anywhere]">{sub}</i>}
    </>
  )
  const cls = cn('min-w-0 rounded-(--r-card) bg-(--surface) px-4 py-3 text-left shadow-(--shadow-card)', isOn && 'shadow-[inset_0_0_0_2px_var(--primary)]')
  if (!onClick) return <div className={cls}>{body}</div>
  return (
    <button type="button" aria-pressed={isOn} title={t('recordDay.sum.filterHint')} onClick={onClick} className={cn(cls, 'focus-ring hover:bg-(--fill)')}>
      {body}
    </button>
  )
}

/** 요약 칸 뼈대 4개 */
export function StatSkeleton({ className = 'grid grid-cols-2 gap-3 @min-[640px]/page:grid-cols-4' }: { className?: string }) {
  return (
    <div aria-hidden className={className}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-(--r-card) bg-(--surface) px-4 py-3 shadow-(--shadow-card)">
          <span className="block h-3 w-1/3 rounded-md bg-(--surface-2)" />
          <span className="mt-2 block h-6 w-2/5 rounded-md bg-(--surface-2)" />
        </div>
      ))}
    </div>
  )
}

/** 기록 한 줄 (시안 .report-line): 시각 · 종류 배지 · 글(두 줄까지). 고른 줄은 회색 바탕 + 왼쪽 파란 줄, 방금 붙은 줄은 옅은 파랑 */
export function LogLine({ time, kind, type, text, who, isSelected, isNew, onClick }: { time: string; kind: LineKind; type?: LogType; text: string; who?: ReactNode; isSelected: boolean; isNew?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isSelected ? 'true' : undefined}
      className={cn(
        'phone:min-h-12 phone:text-base phone:leading-6 flex w-full min-w-0 items-start gap-2 px-4 py-2 text-left text-[13px] leading-5',
        'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-(--focus) focus-visible:outline-solid',
        isSelected ? 'bg-(--fill) font-semibold shadow-[inset_0_0_0_1.5px_var(--primary)]' : isNew ? 'bg-(--sel) hover:bg-(--fill)' : 'hover:bg-(--fill)',
      )}
    >
      <time className="text-muted-foreground phone:w-12 w-10 shrink-0 tabular-nums">{time}</time>
      <span className="shrink-0">
        <KindBadge kind={kind} type={type} />
      </span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {who}
        <span className="line-clamp-2">{text}</span>
      </span>
    </button>
  )
}

/** 날짜 줄 (시안 .report-date): ‹ · 달력 알약(누르면 달력) · › · 오른쪽 */
export function DateBar({ label, value, max, isLast, onPrev, onNext, onPick, right }: { label: string; value: string; max: string; isLast: boolean; onPrev: () => void; onNext: () => void; onPick: (date: string) => void; right?: ReactNode }) {
  const ref = useRef<HTMLInputElement>(null)
  const nav = 'focus-ring phone:size-12 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-(--fill) text-foreground hover:bg-(--fill-hover) disabled:text-(--line) disabled:hover:bg-(--fill)'
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <button type="button" className={nav} aria-label={t('recordDay.prev')} title={t('recordDay.prev')} onClick={onPrev}>
        <ChevronLeftIcon className="size-[18px]" />
      </button>
      <button
        type="button"
        title={t('recordDay.pickDate')}
        className="focus-ring phone:min-h-12 phone:text-base relative inline-flex min-h-10 items-center gap-1.5 rounded-full bg-(--fill) px-3 text-sm font-[650] whitespace-nowrap hover:bg-(--fill-hover)"
        onClick={() => ref.current?.showPicker?.()}
      >
        <CalendarIcon className="size-4" />
        {label}
        <input ref={ref} type="date" tabIndex={-1} aria-hidden className="pointer-events-none absolute inset-0 opacity-0" value={value} max={max} onChange={(e) => e.target.value && onPick(e.target.value)} />
      </button>
      <button type="button" className={nav} aria-label={t('recordDay.next')} title={t('recordDay.next')} disabled={isLast} onClick={onNext}>
        <ChevronRightIcon className="size-[18px]" />
      </button>
      <span className="grow" />
      {right}
    </div>
  )
}

/** 기록 한 줄의 글: 앱이 보낸 안내문 지시는 쉬운 이름, 나머지는 첫 줄 */
export const logLineText = (l: LogEntry) => (l.type === 'instruction' && internalName(l.text)) || oneLine(trOr(l.textI18n, l.text))

/** 진행 중 줄의 글: 지금 처리 중인 지시(없으면 활동, 그것도 없으면 '일하는 중'). 앱이 보낸 안내문은 쉬운 이름 */
export const runText = (s: Pick<Staff, 'progress' | 'activity'>) => internalName(s.progress?.text ?? '') || oneLine(s.progress?.text || s.activity) || t('v3report.run.working')

/** '12분째' · '1시간 5분째' */
export const runFor = (s: Pick<Staff, 'statusSince'>) => {
  const min = Math.max(0, Math.floor((Date.now() - s.statusSince) / 60_000))
  return min < 60 ? t('v3report.run.min', { n: min }) : t('v3report.run.hour', { h: Math.floor(min / 60), m: min % 60 })
}
