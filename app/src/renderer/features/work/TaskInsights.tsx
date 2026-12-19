// 업무 속도·품질 개선 화면 조각 — docs/plans/plan-work-speed-quality-3-10.md 3·4·7·8·9·10절
// 값이 없으면 아무것도 그리지 않는다 (옛 카드·표시 없는 카드는 지금 화면 그대로)
import { useState } from 'react'
import { ArrowRightIcon, ChevronDownIcon, HourglassIcon, RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { hasAnyEvidence, lacksEvidence } from '@shared/evidence'
import { longestOf, taskDurations, type TaskDurations } from '@shared/taskDurations'
import { OWNER_WAIT_REMIND_MS, waitLabel, waitTime } from '@shared/workWait'
import type { LineAlert, Staff, Task, TaskEvidence } from '@shared/types'

// ── 10. 병목 보기 ────────────────────────────────────────────

type Part = 'line' | 'work' | 'owner' | 'review'
const PART_KEY: Record<Part, TKey> = { line: 'wk.time.line', work: 'wk.time.work', owner: 'wk.time.owner', review: 'wk.time.review' }
const PARTS: Part[] = ['line', 'work', 'owner', 'review']

const msLabel = (ms: number): string => {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)
  return waitLabel({ minutes, isUnderMinute: minutes < 1 })
}
/** 1분이 안 되는 묶음은 뺀다 (0분인 묶음은 안 보인다) */
const shown = (d: TaskDurations): Part[] => PARTS.filter((k) => d[k] >= 60_000)

/** 다시 한 횟수 (task.history의 'rework' 줄 수) — 보드 카드 겉용, 시계가 필요 없다 */
export const reworkCount = (task: Pick<Task, 'history'>): number => task.history?.filter((h) => h.note === 'rework').length ?? 0

/** 보드 카드 겉 '다시 N번' (1번 이상일 때만) */
export function ReworkChip({ task, className }: { task: Pick<Task, 'history'>; className?: string }) {
  const n = reworkCount(task)
  if (!n) return null
  return (
    <span className={cn('inline-flex h-5 w-fit shrink-0 items-center gap-1 rounded-full bg-(--fill) px-2 text-[11px] leading-none font-bold whitespace-nowrap text-muted-foreground max-md:h-6 max-md:text-[13px]', className)}>
      <RotateCcwIcon className="size-3" />
      {t('wk.time.rework', { n })}
    </span>
  )
}

/** 카드 상세 한 줄: "기다림 12분 · 작업 30분 · 대표님 확인 5분 · 확인 기다림 42분 · 다시 2번" — 가장 긴 묶음은 굵게 */
export function TimeBreakdown({ task, now, className }: { task: Pick<Task, 'history'>; now: number; className?: string }) {
  const d = taskDurations(task.history, now)
  if (!d) return null
  const parts = shown(d)
  if (!parts.length && !d.reworks) return null
  const top = longestOf(d)
  return (
    <section aria-label={t('wk.time.title')} className={cn('flex flex-col gap-0.5', className)}>
      <h4 className="m-0 text-muted-foreground text-xs font-semibold phone:text-sm">{t('wk.time.title')}</h4>
      <p className="m-0 text-[13px] leading-5 tabular-nums phone:text-base phone:leading-6">
        {/* 꺾일 때 '·'가 다음 줄 첫머리에 오지 않게, 구분점은 앞 묶음 끝에 붙인다 */}
        {[...parts.map((k) => ({ key: k, text: t(PART_KEY[k], { time: msLabel(d[k]) }), isTop: k === top })), ...(d.reworks > 0 ? [{ key: 'rework', text: t('wk.time.rework', { n: d.reworks }), isTop: false }] : [])].map((x, i, all) => (
          <span key={x.key}>
            <span className={cn('whitespace-nowrap', x.isTop ? 'font-bold' : 'text-muted-foreground')}>{x.text}</span>
            {i < all.length - 1 && <span className="text-muted-foreground">{' · '}</span>}
          </span>
        ))}
      </p>
      {d.isClipped && <p className="m-0 text-muted-foreground text-xs phone:text-sm">{t('wk.time.clipped')}</p>}
    </section>
  )
}

/** 기획 단계 줄 끝: 그 단계의 가장 긴 묶음 하나("작업 30분") — 없으면 null */
export function stepLongest(task: Pick<Task, 'history'> | undefined, now: number): { label: string; ms: number } | null {
  const d = task && taskDurations(task.history, now)
  if (!d) return null
  const top = longestOf(d)
  if (!top || d[top] < 60_000) return null
  return { label: t(PART_KEY[top], { time: msLabel(d[top]) }), ms: d[top] }
}

/** 단계마다 가장 긴 묶음 + 가장 오래 걸린 단계 번호 (단계가 둘 이상일 때만 꼬리표) */
export function planStepTimes(children: (Pick<Task, 'history'> | undefined)[], now: number): { times: ({ label: string; ms: number } | null)[]; slowest: number } {
  const times = children.map((c) => stepLongest(c, now))
  let slowest = -1
  let max = 0
  times.forEach((x, i) => {
    if (x && x.ms > max) { max = x.ms; slowest = i }
  })
  return { times, slowest: times.filter(Boolean).length > 1 ? slowest : -1 }
}

/** 단계 줄 끝 작은 글: "작업 30분" (+ 가장 오래 걸림) */
export function StepTime({ time, isSlowest, className }: { time: { label: string } | null | undefined; isSlowest?: boolean; className?: string }) {
  if (!time) return null
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1 text-xs text-muted-foreground tabular-nums phone:text-sm', className)}>
      <span className="whitespace-nowrap">{time.label}</span>
      {isSlowest && <span className="rounded-full bg-(--wait-bg) px-1.5 text-[11px] leading-[18px] font-bold whitespace-nowrap text-(--wait) phone:text-xs">{t('wk.time.longest')}</span>}
    </span>
  )
}

// ── 8. 완료 보고 증거 ────────────────────────────────────────

const EVIDENCE_KINDS: (keyof TaskEvidence)[] = ['commit', 'test', 'capture', 'file']
const EVIDENCE_KEY: Record<keyof TaskEvidence, TKey> = { commit: 'wk.evidence.commit', test: 'wk.evidence.test', capture: 'wk.evidence.capture', file: 'wk.evidence.file' }

/** 기획 상위 카드면 하위 카드도 같이 본다 — 결과가 참/거짓 하나라 카드가 많아도 다른 카드가 바뀔 때 다시 그리지 않는다 */
export function useLacksEvidence(task: Task): boolean {
  const hasChildProof = useOffice((s) => Boolean(task.plan && task.evidence) && s.tasks.some((c) => c.parentId === task.id && c.evidence && hasAnyEvidence(c.evidence)))
  return lacksEvidence(task, hasChildProof ? [{ evidence: { commit: true, test: false, capture: false, file: false } }] : [])
}

/** 회색 작은 꼬리표 '증거 없음' — 누르면 아래에 설명 한 줄 (폰은 마우스 올리기가 없어서). 거절·재지시는 없다 */
export function NoProofTag({ task, isStatic, className }: { task: Task; isStatic?: boolean; className?: string }) {
  const isLacking = useLacksEvidence(task)
  if (!isLacking) return null
  // 창 머리처럼 설명이 따로 있는 곳은 누르지 않는 이름표만 (창을 열 때 첫 초점을 가져가지 않게)
  if (isStatic) return <span title={t('wk.evidence.noneTip')} className={cn('inline-flex h-5 w-fit shrink-0 items-center rounded-full bg-(--fill) px-2 text-[11px] leading-none font-semibold whitespace-nowrap text-muted-foreground max-md:h-6 max-md:text-[13px]', className)}>{t('wk.evidence.none')}</span>
  return (
    <details className={cn('group max-w-full', className)}>
      <summary
        title={t('wk.evidence.noneTip')}
        className="focus-ring hit-44 relative inline-flex h-5 w-fit cursor-pointer list-none items-center gap-0.5 rounded-full bg-(--fill) pr-1.5 pl-2 text-[11px] leading-none font-semibold whitespace-nowrap text-muted-foreground max-md:h-6 max-md:text-[13px] [&::-webkit-details-marker]:hidden"
      >
        {t('wk.evidence.none')}
        {/* 누르면 설명이 펼쳐진다는 표시 — 펼치면 위로 뒤집힌다 */}
        <ChevronDownIcon aria-hidden className="size-3 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none max-md:size-3.5" />
      </summary>
      <span role="note" className="mt-1 block text-xs leading-[18px] text-muted-foreground phone:text-sm phone:leading-5">{t('wk.evidence.noneTip')}</span>
    </details>
  )
}

/** 상세 창: 보고에 있는 증거 종류 줄 (있는 것만), 하나도 없으면 설명 — 옛 카드(evidence 없음)는 아무것도 */
export function EvidenceRow({ task, className }: { task: Task; className?: string }) {
  const isLacking = useLacksEvidence(task)
  const e = task.evidence
  if (!e) return null
  const have = EVIDENCE_KINDS.filter((k) => e[k])
  if (!have.length && !isLacking) return null
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      <span className="text-muted-foreground text-xs font-semibold phone:text-sm">{t('wk.evidence.title')}</span>
      {have.map((k) => (
        <span key={k} className="inline-flex h-5 items-center rounded-full bg-(--fill) px-2 text-[11px] font-semibold whitespace-nowrap max-md:h-6 max-md:text-[13px]">
          {t(EVIDENCE_KEY[k])}
        </span>
      ))}
      {isLacking && (
        <>
          <span className="inline-flex h-5 items-center rounded-full bg-(--fill) px-2 text-[11px] font-semibold whitespace-nowrap text-muted-foreground max-md:h-6 max-md:text-[13px]">{t('wk.evidence.none')}</span>
          <span className="basis-full text-xs leading-[18px] text-muted-foreground phone:text-sm phone:leading-5">{t('wk.evidence.noneTip')}</span>
        </>
      )}
    </div>
  )
}

// ── 7. 완료 기준·확인 방법 ──────────────────────────────────

/** 상세 창의 '완료 기준'·'확인 방법' 줄 (값이 있을 때만) */
export function BriefRows({ task, className }: { task: Pick<Task, 'doneWhen' | 'checkHow'>; className?: string }) {
  const rows = (
    [
      ['wk.card.doneWhen', task.doneWhen?.trim()],
      ['wk.card.checkHow', task.checkHow?.trim()],
    ] as const
  ).filter(([, v]) => v)
  if (!rows.length) return null
  return (
    <dl className={cn('m-0 flex flex-col gap-1.5', className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground text-xs font-semibold phone:text-sm">{t(k)}</dt>
          <dd className="m-0 text-[13px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere] phone:text-base phone:leading-6">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

// ── 3. 일 크기 ──────────────────────────────────────────────

const SIZE_KEY = { small: 'wk.plan.size.small', medium: 'wk.plan.size.medium', large: 'wk.plan.size.large' } as const

/** 기획 머리의 크기 꼬리표 (리더가 적었을 때만). 작은 일은 뜻 한 줄을 옆에 */
export function PlanSizeTag({ size, className }: { size: 'small' | 'medium' | 'large' | undefined; className?: string }) {
  if (!size || !SIZE_KEY[size]) return null
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1.5', className)}>
      <span className="inline-flex h-5 items-center rounded-full bg-(--fill) px-2 text-[11px] font-bold whitespace-nowrap max-md:h-6 max-md:text-[13px]">{t(SIZE_KEY[size])}</span>
      {size === 'small' && <span className="text-muted-foreground text-xs phone:text-sm">{t('wk.plan.size.smallHint')}</span>}
    </span>
  )
}

// ── 9. 대표 답 대기 ─────────────────────────────────────────

/** 대표 답을 60분 넘게 기다렸나 (앱이 다시 알림을 보내는 기준과 같다) */
export const isLongOwnerWait = (since: number | null | undefined, now: number): boolean => {
  const w = waitTime(since, now)
  return !!w && w.minutes * 60_000 >= OWNER_WAIT_REMIND_MS
}

/** "대표님 확인 기다리는 중 · 12분" — 1시간이 넘으면 모래시계와 함께 진하게 */
export function OwnerWaitText({ since, now, className }: { since: number | null | undefined; now: number; className?: string }) {
  const w = waitTime(since, now)
  if (!w) return null
  const isLong = isLongOwnerWait(since, now)
  return (
    <span className={cn('inline-flex items-center gap-1 tabular-nums', isLong && 'font-bold text-(--wait)', className)} title={isLong ? t('wk.ownerWait.long') : undefined}>
      {isLong && <HourglassIcon aria-hidden className="size-3.5 shrink-0" />}
      {t('workStatus.ownerWait', { time: waitLabel(w) })}
    </span>
  )
}

// ── 4. 줄 긴 직원 알림·옮기기 제안 ───────────────────────────

/** 이 카드에 걸린 줄 알림 (줄 맨 앞 카드) */
export function useLineAlert(taskId: string): LineAlert | undefined {
  return useOffice((s) => s.lineAlerts?.find((a) => a.taskId === taskId))
}

/** 줄에 선 카드의 줄 번호 (1부터, 없으면 0) */
export function queuePosition(staff: Staff | undefined, taskId: string): number {
  const i = staff?.queuedTaskIds?.indexOf(taskId) ?? -1
  return i + 1
}

/**
 * 옮기기 — 사람이 누를 때만. 줄에서 빼(할 일로) → 담당 바꾸기 → 새 담당에게 맡기기. 기존 통로만 쓴다 (앱이 스스로 옮기지 않는다)
 * 중간에 실패하면 카드는 할 일 칸에 남는다(옛 줄에선 빠짐) — 토스트로 알린다
 */
export async function moveQueuedTask(task: Task, to: Staff): Promise<boolean> {
  try {
    await window.office.stopTask(task.id)
    await window.office.updateTask(task.id, { assigneeId: to.id })
    await window.office.assignTask(task.id, to.id)
    showToast({ kind: 'ok', title: t('wk.line.moved', { name: to.name }) })
    return true
  } catch {
    showToast({ kind: 'err', title: t('wk.line.moveFail') })
    return false
  }
}

/** 줄 알림 상자: "OO에게 일이 N건 밀려 있어요" + [후보에게 옮기기] (최대 2명) + [그대로 두기] */
export function LineAlertBox({ task, alert, className }: { task: Task; alert: LineAlert; className?: string }) {
  const staff = useOffice((s) => s.staff)
  const [isHidden, setHidden] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  if (isHidden) return null
  const owner = staff.find((s) => s.id === alert.staffId)
  // 취합 차례를 뺀 줄 건수 (옛 데이터엔 없어 담당 줄 길이로 대신)
  const n = alert.lineCount ?? owner?.queuedTaskIds?.length ?? 0
  const candidates = alert.candidates.map((id) => staff.find((s) => s.id === id)).filter((s): s is Staff => Boolean(s))
  const hint = alert.blocked === 'plan' ? 'wk.line.planHint' : candidates.length ? 'wk.line.moveHint' : 'wk.line.noneHint'
  const moveCount = alert.blocked === 'plan' ? 0 : candidates.length
  return (
    <div role="note" className={cn('flex flex-col gap-2 rounded-(--r-in) bg-(--wait-bg) px-3 py-2.5', className)}>
      <p className="m-0 text-[13px] leading-5 font-bold text-(--wait) phone:text-base phone:leading-6">{t('wk.line.alert', { name: owner?.name ?? '', n })}</p>
      <p className="m-0 text-[13px] leading-5 phone:text-base phone:leading-6">{t(hint)}</p>
      {/* 버튼은 모두 같은 너비 (가장 긴 버튼에 맞춤) — 두 칸씩, 셋이면 다음 줄로. 폰은 가로를 채운다 */}
      <div className={cn('grid w-fit max-w-full gap-2 phone:w-full', moveCount ? 'grid-cols-2' : 'grid-cols-1')}>
        {moveCount > 0 &&
          candidates.map((c) => (
            <Button
              key={c.id}
              size="sm"
              className="hit-44 relative"
              disabled={busy !== null}
              onClick={async () => {
                setBusy(c.id)
                await moveQueuedTask(task, c)
                setBusy(null)
              }}
            >
              <ArrowRightIcon />
              {t('wk.line.moveTo', { name: c.name })}
            </Button>
          ))}
        <Button size="sm" variant="outline" className="hit-44 relative" disabled={busy !== null} onClick={() => setHidden(true)}>
          {t('wk.line.keep')}
        </Button>
      </div>
    </div>
  )
}
