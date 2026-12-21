// 예약 업무 결과 상세 (처리 대기 schedule-result) — 시안 pc/08-schedule-results-in-queue
// 한 건: 상태(끝남/실패·원인/놓침) → 결과(보고 글 전체, 길면 상세 전체가 세로로 내려간다) → [확인했어요] [결과 보기]
// 여러 건 묶음: 결과 목록 → [모두 확인했어요]. 확인하면 처리 대기에서만 빠지고 기록은 '일정'에 남는다
import { useEffect, useRef, useState } from 'react'
import { AlarmClockIcon, CheckIcon, ExternalLinkIcon, RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/markdown'
import { AttachmentView } from '@/components/attachments'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import type { ChatMessage, Staff } from '@shared/types'
import type { ScheduleResultGroup, ScheduleResultItem, ScheduleResultKind } from '@shared/scheduleResultQueue'
import { groupRange, groupSummary, isLastAck, RESULT_BADGE_KEY, resultReason, resultStatus, resultTitle } from '@shared/scheduleResultUi'
import type { PendingItem } from '@shared/todayQueue'
import { DetailFrame, DSec, Face, FailBox, fmtWhen, Quote, Row, StatusBadge, type Tone } from './parts'
import type { DetailProps, ViewCtx } from './PendingDetail'
import { openRunResult } from '../schedule/ScheduleDetail'
import { daysText, reasonText } from '../schedule/scheduleView'

const KIND_TONE: Record<ScheduleResultKind, Tone> = { done: 'ok', failed: 'err', missed: 'wait' }

/** 예약 결과 배지 — 알람시계 + 색(끝남 초록·실패 빨강·놓침 노랑) + 글. 글을 안 주면 '예약 결과' */
export function ScheduleResultBadge({ kind, isKindText }: { kind: ScheduleResultKind; isKindText?: boolean }) {
  return (
    <StatusBadge tone={KIND_TONE[kind]} icon={<AlarmClockIcon className="size-3" />}>
      {t(isKindText ? RESULT_BADGE_KEY[kind] : 'pending.badge.scheduleResult')}
    </StatusBadge>
  )
}

/** 확인했어요: 한 번만 보낸다(누르는 순간 잠금). 실패하면 다시 시도. 마지막 남은 결과까지 확인하면 '기록은 일정에 남아요' */
function useAck() {
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle')
  const lock = useRef(false)
  const last = useRef<string[]>([])
  const ack = async (runIds: string[]) => {
    if (lock.current || runIds.length === 0) return
    lock.current = true
    last.current = runIds
    setPhase('busy')
    const isLast = isLastAck(useOffice.getState().scheduleResults, runIds)
    try {
      await window.office.ackScheduleResults(runIds)
      // 성공하면 잠금을 풀지 않는다 — 다음 스냅샷으로 줄이 빠질 때까지 다시 누를 수 없게
      setPhase('done')
      if (isLast) showToast({ title: t('scheduleResult.toast.lastDone') })
    } catch {
      lock.current = false
      setPhase('failed')
    }
  }
  return { phase, isBusy: phase === 'busy' || phase === 'done', ack, retry: () => void ack(last.current) }
}

function AckFailBox({ onRetry }: { onRetry: () => void }) {
  return (
    <FailBox title={t('scheduleResult.ackFailed')}>
      {t('scheduleResult.ackFailedDesc')}
      <Button size="sm" variant="outline" className="mt-2" onClick={onRetry}>
        <RotateCcwIcon /> {t('pending.retry')}
      </Button>
    </FailBox>
  )
}

/** 보고 말풍선 글: 화면에 이미 받은 대화면 그것, 아니면 앞뒤 대화를 불러와 찾는다 */
function useReportMessage(chatId: number | undefined): { message: ChatMessage | null; around: ChatMessage[]; state: 'none' | 'loading' | 'ok' | 'failed' } {
  const known = useOffice((s) => (chatId == null ? undefined : s.chat.find((m) => m.id === chatId)))
  const [fetched, setFetched] = useState<{ id: number; list: ChatMessage[] | null } | null>(null)
  useEffect(() => {
    if (chatId == null || known) return
    let isActive = true
    window.office
      .chatAround(chatId)
      .then((list) => isActive && setFetched({ id: chatId, list }))
      .catch(() => isActive && setFetched({ id: chatId, list: null }))
    return () => {
      isActive = false
    }
  }, [chatId, known])
  if (chatId == null) return { message: null, around: [], state: 'none' }
  if (known) return { message: known, around: [], state: 'ok' }
  if (!fetched || fetched.id !== chatId) return { message: null, around: [], state: 'loading' }
  const message = fetched.list?.find((m) => m.id === chatId) ?? null
  return { message, around: fetched.list ?? [], state: message ? 'ok' : 'failed' }
}

/** 상태 칸: 끝남 = 초록 한 줄, 실패 = 빨간 상자(원인), 놓침 = 노란 상자(그 시각에 실행되지 못했어요 — PC가 꺼졌다고 단정하지 않는다) */
function StatusBox({ result }: { result: ScheduleResultItem }) {
  if (result.kind === 'failed')
    return <FailBox title={resultStatus(result)}>{resultReason(result) || (result.reason && reasonText({ result: 'failed', reason: result.reason })) || t('scheduleResult.detail.failedNoText')}</FailBox>
  if (result.kind === 'missed')
    return (
      <div role="status" className="rounded-(--r-in) bg-(--wait-bg) p-3">
        <b className="phone:text-base block text-sm leading-5 text-(--wait)">{resultStatus(result)}</b>
        <div className="phone:text-base mt-0.5 text-xs leading-[18px]">{resultReason(result)}</div>
      </div>
    )
  return (
    <div role="status" className="phone:text-base flex items-center gap-1.5 text-sm leading-5 font-semibold text-(--ok)">
      <CheckIcon aria-hidden className="size-4" /> {resultStatus(result)}
    </div>
  )
}

/** 예약 결과 한 건 */
export function ScheduleResultDetail(p: DetailProps & { result: ScheduleResultItem }) {
  const { result, ctx } = p
  const staff = ctx.staffById.get(result.staffId) ?? null
  const schedule = useOffice((s) => s.schedules.find((x) => x.id === result.scheduleId))
  const report = useReportMessage(result.reportChatId)
  const { phase, isBusy, ack, retry } = useAck()
  const kindName = t('pending.badge.scheduleResult')
  const hasResult = result.reportChatId != null || !!result.taskId
  const openResult = () => {
    // 화면에 없던 옛 보고면 불러온 앞뒤 대화를 끼운 뒤 그 말풍선으로 간다
    const st = useOffice.getState()
    if (result.reportChatId != null && report.around.length > 0 && !st.chat.some((m) => m.id === result.reportChatId)) st.mergeChat(report.around)
    openRunResult(result)
  }
  const meta = [schedule ? `${daysText(schedule.weekdays)} ${schedule.time}` : '', fmtWhen(result.at, ctx.now)].filter(Boolean).join(' · ')
  const actions = (
    <>
      <Button disabled={isBusy} onClick={() => void ack([result.runId])}>
        <CheckIcon /> {t(phase === 'busy' ? 'scheduleResult.acking' : 'scheduleResult.ack')}
      </Button>
      {hasResult && (
        <Button variant="secondary" onClick={openResult}>
          <ExternalLinkIcon /> {t('scheduleResult.open')}
        </Button>
      )}
    </>
  )
  return (
    <DetailFrame
      crumb={[...p.crumb, kindName]}
      isPhoneOpen={p.isPhoneOpen}
      onBack={p.onBack}
      backLabel={p.backLabel}
      phoneTitle={kindName}
      onOpenChat={staff ? () => useOffice.getState().openStaffChat(staff.id) : undefined}
      title={result.label}
      badge={<ScheduleResultBadge kind={result.kind} />}
      staff={staff}
      name={staff?.name ?? ''}
      meta={meta}
      actions={actions}
      decide={
        <>
          {phase === 'failed' && <AckFailBox onRetry={retry} />}
          <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">{t('scheduleResult.ackNote')}</p>
        </>
      }
    >
      <DSec title={t('scheduleResult.detail.status')}>
        <StatusBox result={result} />
      </DSec>
      {/* 결과 칸: 끝난 것은 늘, 실패는 보고가 있을 때만 (놓침은 돌지 않아 보고가 없다) */}
      {(result.kind === 'done' || result.reportChatId != null) && (
        <DSec title={t('scheduleResult.detail.result')}>
          <ReportBody state={report.state} message={report.message} />
        </DSec>
      )}
    </DetailFrame>
  )
}

/** 보고 글 전체 — 접지 않는다(긴 보고는 상세 전체가 세로로 내려간다) */
function ReportBody({ state, message }: { state: 'none' | 'loading' | 'ok' | 'failed'; message: ChatMessage | null }) {
  if (state === 'loading') return <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('scheduleResult.detail.loading')}</p>
  if (state === 'failed') return <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('scheduleResult.detail.loadFailed')}</p>
  if (!message) return <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('scheduleResult.detail.noReport')}</p>
  return (
    <div className="flex flex-col gap-2">
      {message.text.trim() && (
        <Quote className="whitespace-normal">
          <Markdown isUntrusted>{message.text}</Markdown>
        </Quote>
      )}
      {message.attachments?.length ? <AttachmentView attachments={message.attachments} size="sm" /> : null}
    </div>
  )
}

/** 예약 결과 여러 건 묶음: 결과 목록(줄을 누르면 그 한 건 상세) → [모두 확인했어요] */
export function ScheduleResultGroupDetail(p: {
  group: ScheduleResultGroup
  items: PendingItem[]
  ctx: ViewCtx
  crumb: string[]
  isPhoneOpen: boolean
  onBack: () => void
  backLabel: string
  onOpenItem: (key: string) => void
}) {
  const { group, ctx } = p
  const { phase, isBusy, ack, retry } = useAck()
  const kindName = t('pending.badge.scheduleResult')
  const worst: ScheduleResultKind = group.failed ? 'failed' : group.missed ? 'missed' : 'done'
  const actions = (
    <Button disabled={isBusy} onClick={() => void ack(group.items.map((r) => r.runId))}>
      <CheckIcon /> {t(phase === 'busy' ? 'scheduleResult.acking' : 'scheduleResult.ackAll')}
    </Button>
  )
  return (
    <DetailFrame
      crumb={[...p.crumb, kindName]}
      isPhoneOpen={p.isPhoneOpen}
      onBack={p.onBack}
      backLabel={p.backLabel}
      phoneTitle={kindName}
      title={t('scheduleResult.group.detailTitle', { n: group.count })}
      badge={<ScheduleResultBadge kind={worst} />}
      meta={`${groupSummary(group)} · ${groupRange(group)}`}
      actions={actions}
      decide={
        <>
          {phase === 'failed' && <AckFailBox onRetry={retry} />}
          <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">{t('scheduleResult.ackNote')}</p>
        </>
      }
    >
      <DSec title={t('scheduleResult.group.list')} side={t('scheduleResult.group.listHint')}>
        <div className="-mx-4">
          {p.items.map((it) => (it.kind === 'schedule-result' ? <ScheduleResultRow key={it.key} result={it.result} staff={ctx.staffById.get(it.result.staffId)} now={ctx.now} onClick={() => p.onOpenItem(it.key)} /> : null))}
        </div>
      </DSec>
    </DetailFrame>
  )
}

/** 펼친 묶음의 한 줄 (오늘의 업무 목록·묶음 상세): 얼굴 · '이름 · 07:00 끝남' · [끝남/실패/놓침] · 담당 */
export function ScheduleResultRow({ result, staff, now, isSelected, onClick }: { result: ScheduleResultItem; staff: Staff | undefined; now: number; isSelected?: boolean; onClick: () => void }) {
  return (
    <Row
      face={<Face staff={staff} />}
      title={resultTitle(result)}
      badge={<ScheduleResultBadge kind={result.kind} isKindText />}
      meta={<span>{[staff?.name, fmtWhen(result.at, now)].filter(Boolean).join(' · ')}</span>}
      isSelected={isSelected}
      onClick={onClick}
    />
  )
}
