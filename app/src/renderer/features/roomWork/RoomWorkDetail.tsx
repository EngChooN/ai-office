import { useMemo, useState } from 'react'
import { ChevronRightIcon, CircleAlertIcon, CircleMinusIcon, FileTextIcon, InfoIcon, MessageSquareIcon, PauseIcon, PlayIcon, SquareIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { reportKindOf, type ChatMessage, type Staff, type Task, type TaskPlan, type TaskRequest } from '@shared/types'
import { isStaleItem, taskRowState, type RoomRowAction, type RoomTaskState, type RoomWork } from '@shared/roomWork'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { limitReasonText } from '@shared/limitReason'
import { ErrorDetail } from '../ErrorDetail'
import { goToMessage, goToTaskReport } from '../ChatExtras'
import { shortTime } from '../results/parts'
import { showToast } from '@/lib/toast'
import { OverviewDialog } from '../RoomWorkDialogs'
import { openAssign, runWork } from '../work/workUi'
import { ActionPill, QuitChip, ReviewPills, STATE_TEXT, topStateText, reportRowOf, useActionLock, useReportMessage, useStopControls, useTaskRoomWork, workSig } from './controls'
import { DetailBox, DetailHead, RequestList, StateMark, UnresolvedChip } from './parts'
import { useQueuedIds } from '../work/parts'
import { TidyConfirm, type TidyKind } from './tidy'
import { PlanMarksLegend, PlanStepTags, planStepMarks } from '../work/PlanStepTags'
import { BriefRows, EvidenceRow, StepTime, TimeBreakdown, planStepTimes } from '../work/TaskInsights'
import { useNow } from '../status'

// 업무 상세 (49절 A안, 시안 room-history/a.html detailHTML — 업무 대화방의 '업무 정보'): 종류 · 제목 · 상태/담당 · 요청 목록 · (큰 일) 하위 업무 · 기록 흐름 · 버튼.
// 옆 칸과 폰 시트가 같이 쓴다. 기획 카드면 예전 칸의 멈춤 안내·[이어서 진행]·[그만두기]·하위 줄 버튼·완료 보고 [보기]/[확인]·[업무 개요]·[멈추기]를 그대로 둔다.
// 51절: 끝나지 않은 업무는 [그만두기](빨강 글자, 기획도 같은 확인 창 → office.quitTasks), 시작 전이면 [지금 시작], 맨 아래 선 위 빨간 '업무 지우기'

/** 상태 알약 색 (시안 .schip) */
const CHIP: Record<RoomTaskState, string> = {
  working: 'bg-sel text-primary',
  waitTurn: 'bg-fill text-muted-foreground',
  review: 'bg-wait-bg text-wait',
  waiting: 'bg-wait-bg text-wait',
  failed: 'bg-err-bg text-err',
  done: 'bg-ok-bg text-ok',
  quit: 'bg-fill text-muted-foreground',
  queued: 'bg-fill text-muted-foreground',
  planned: 'bg-fill text-muted-foreground',
}

/** 기록 흐름 한 줄: 점 색 — 기본 회색 고리 · blue 추가 요청 · yel 수정 요청·답 기다림 · green 완료 · red 멈춤 */
interface FlowLine {
  at: number
  text: string
  quote?: string
  /** 접어 둘 오류 원문 — [자세히]를 눌러야 보인다 */
  detail?: string
  tone?: 'blue' | 'yel' | 'green' | 'red'
}

const QUOTE_MAX = 80
const clip = (s: string) => {
  const one = s.replace(/\s+/g, ' ').trim()
  return one.length > QUOTE_MAX ? `${one.slice(0, QUOTE_MAX)}…` : one
}

/**
 * 기록 흐름: 요청함 → 기획안 올림 → 단계 기록(시작·답 기다림·완료 보고·완료) → 추가·수정 요청 → 중간 보고(불러온 대화의 보고) → 멈춤·그만둠, 시간순.
 * 같은 단계가 이어지면 한 번만 (대기열을 오가며 생긴 '시작'이 여러 번 찍히지 않게)
 */
function flowOf(task: Task, nameOf: (id: string | null) => string, reports: ChatMessage[]): FlowLine[] {
  const out: FlowLine[] = [{ at: task.createdAt, text: t(task.fromChat ? 'rh.aside.flow.asked' : 'rh.aside.flow.created') }]
  if (task.plan?.proposedAt) out.push({ at: task.plan.proposedAt, text: t('rh.aside.flow.planned', { name: nameOf(task.assigneeId) }) })
  let last: string | undefined
  for (const h of task.history ?? []) {
    if (h.note === 'assigneeLeft') out.push({ at: h.at, text: t('rh.aside.flow.returned'), tone: 'yel' })
    if (h.state === last) continue
    last = h.state
    if (h.state === 'working') out.push({ at: h.at, text: t('rh.aside.flow.started', { name: nameOf(task.assigneeId) }) })
    else if (h.state === 'awaitingUser') out.push({ at: h.at, text: t('rh.aside.flow.waiting'), tone: 'yel' })
    else if (h.state === 'review') out.push({ at: h.at, text: t('rh.aside.flow.review', { name: nameOf(task.assigneeId) }), tone: 'green' })
    else if (h.state === 'done') out.push({ at: h.at, text: t('rh.aside.flow.done'), tone: 'green' })
  }
  for (const r of task.requests ?? []) if (r.kind !== 'initial') out.push({ at: r.at, text: t(r.kind === 'add' ? 'rh.aside.flow.add' : 'rh.aside.flow.change', { text: clip(r.text) }), tone: r.kind === 'add' ? 'blue' : 'yel' })
  for (const m of reports) out.push({ at: m.ts, text: t('rh.aside.flow.step', { name: nameOf(m.from) }), quote: clip(m.text) })
  // 사용 한도는 쉬운 말로 풀어 인용, 그 밖의 오류 원문은 [자세히]에 접는다
  if (task.failure) out.push({ at: task.failure.at, text: t('rh.aside.flow.failed'), quote: limitReasonText(task.failure.reason) ?? undefined, detail: task.failure.reason, tone: 'red' })
  if (task.plan?.quitAt) out.push({ at: task.plan.quitAt, text: t('rh.aside.flow.quit') })
  return out.sort((a, b) => a.at - b.at)
}

const DOT: Record<NonNullable<FlowLine['tone']> | 'none', string> = {
  none: 'border-muted-foreground bg-surface',
  blue: 'border-primary bg-surface',
  yel: 'border-wait bg-surface',
  green: 'border-ok bg-ok',
  red: 'border-err bg-surface',
}

/** 기록 흐름 (시안 .tl): 시각 · 점과 세로선 · 글(+ 인용) */
function Flow({ lines, now }: { lines: FlowLine[]; now: number }) {
  return (
    <section aria-label={t('rh.aside.flow.title')}>
      <DetailHead title={t('rh.aside.flow.title')} />
      <ol className="m-0 flex list-none flex-col p-0 pt-0.5">
        {lines.map((l, i) => (
          <li key={i} className="relative flex min-w-0 gap-2.5 pb-2.5">
            {i < lines.length - 1 && <span aria-hidden className="border-line absolute top-3 -bottom-0.5 left-1 border-l-[1.5px]" />}
            <i aria-hidden className={cn('relative z-[1] mt-1 size-2.5 shrink-0 rounded-full border-2', DOT[l.tone ?? 'none'])} />
            <span className="text-muted-foreground w-[66px] shrink-0 text-xs leading-[1.5] tabular-nums max-md:w-20 max-md:text-sm">{shortTime(l.at, now)}</span>
            <span className="min-w-0 flex-1 text-[13px] leading-[1.5] break-keep [overflow-wrap:anywhere] max-md:text-[15px]">
              {l.text}
              {l.quote && <span className="text-muted-foreground block text-xs max-md:text-sm">“{l.quote}”</span>}
              <ErrorDetail raw={l.detail} className="mt-0.5" />
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** 기획의 하위 업무 줄 (시안 .sub) — 예전 칸 줄처럼 손써야 할 때 버튼, 완료 보고 줄은 확인 대기면 [보기]·[확인] */
function PlanSubRows({ room, work, plan, isPractice, nameOf, isLocked, press, onLeave, now }: { room: string | undefined; work: RoomWork; plan?: TaskPlan; isPractice?: boolean; nameOf: (id: string | null) => string; isLocked: (a: RoomRowAction) => boolean; press: (a: RoomRowAction, title: string) => Promise<void>; onLeave?: () => void; now: number }) {
  const report = reportRowOf(work)
  const tasks = useOffice((s) => s.tasks)
  // 단계 표시(동시에 진행·바로 넘김): 하위 카드 줄은 childIds 번호로(승인된 기획만 — 고친 안 대기 중엔 번호가 어긋남), 아직 카드가 없는 줄은 '기획 id:순번'으로 단계를 찾는다
  const marks = plan ? planStepMarks(plan, isPractice) : []
  // 단계마다 걸린 시간 (승인된 기획만 — 하위 카드를 childIds 순서로 맞춘다)
  const stepTimes = plan?.status === 'approved' ? planStepTimes(plan.subtasks.map((_, i) => tasks.find((c) => c.id === plan.childIds?.[i] && c.parentId === work.taskId)), now) : { times: [], slowest: -1 }
  const stepOf = (id: string) => {
    if (!plan) return -1
    const pre = `${work.taskId}:`
    if (id.startsWith(pre)) return Number(id.slice(pre.length))
    return plan.status === 'approved' ? (plan.childIds?.indexOf(id) ?? -1) : -1
  }
  const reportId = useReportMessage(room, work.taskId, { reportChatId: work.reportChatId, since: report?.review?.since, leaderId: report?.assigneeId })
  if (work.rows.length === 0) return null
  return (
    <section aria-label={t('rh.aside.subTitle')}>
      <DetailHead title={t('rh.aside.subTitle')} right={work.overview.total > 0 ? t('rh.aside.subDone', { total: work.overview.total, done: work.overview.done }) : undefined} />
      <DetailBox>
        {work.rows.map((r, i) => {
          // 끝난 단계는 줄 전체가 [›] — 그 단계의 보고 말풍선으로 (종합 보고 줄은 기획 카드의 최종 보고). 확인 대기 줄은 [보기]가 있어 뺀다
          const reportOf = (r.state === 'done' || r.state === 'review') && !r.review && !r.action ? (r.isReport ? work.taskId : r.id) : null
          return (
            <div key={r.id} className={cn('relative flex min-w-0 items-start gap-2.5 px-3.5 py-2.5 max-md:py-3', i > 0 && "before:border-line before:absolute before:top-0 before:right-0 before:left-11 before:border-t before:content-['']", reportOf && 'hover:bg-fill')}>
              <StateMark state={r.state} size={20} className="mt-px max-md:size-[22px]" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="text-sm leading-5 font-semibold break-keep [overflow-wrap:anywhere] max-md:text-base">{r.isReport ? t('talk.work.report') : r.title}</b>
                <span className="text-muted-foreground text-xs leading-[18px] max-md:text-sm">
                  {[r.assigneeId ? nameOf(r.assigneeId) : (r.assigneeName ?? t('talk.work.noOne')), t(r.action?.kind === 'releaseHold' ? 'talk.work.held' : r.review ? 'talk.work.reportReview' : STATE_TEXT[r.state])].join(' · ')}
                </span>
                {!r.isReport && <PlanStepTags marks={marks[stepOf(r.id)]} className="mt-0" />}
                {!r.isReport && <StepTime time={stepTimes.times[stepOf(r.id)]} isSlowest={stepOf(r.id) >= 0 && stepOf(r.id) === stepTimes.slowest} />}
                {r.review && <ReviewPills reportId={reportId} taskId={r.review.taskId} onLeave={onLeave} />}
                {r.action && (
                  <span className="pt-1">
                    <ActionPill action={r.action} isLocked={isLocked(r.action)} onPress={() => void press(r.action!, r.title)} />
                  </span>
                )}
              </span>
              {reportOf && (
                <Button type="button" variant="ghost" size="icon" onClick={() => (onLeave?.(), void goToTaskReport(reportOf))} aria-label={t('wk.sub.goReport', { title: r.isReport ? t('talk.work.report') : r.title })} title={t('wk.sub.goReportHint')} className="text-muted-foreground -my-1.5 -mr-2 size-9 shrink-0 self-center after:absolute after:inset-0 after:content-['']">
                  <ChevronRightIcon />
                </Button>
              )}
            </div>
          )
        })}
      </DetailBox>
      <PlanMarksLegend marks={marks} className="mt-2 px-1" />
    </section>
  )
}

/** 멈춘 기획 안내: [이어서 진행]·[그만두기] (대표 결정 12-05 B안) */
function PausedNote({ work, isLocked, press, busy, onQuit }: { work: RoomWork; isLocked: (a: RoomRowAction) => boolean; press: (a: RoomRowAction, title: string) => Promise<void>; busy: boolean; onQuit: () => void }) {
  const paused = work.paused
  if (!paused) return null
  return (
    <div role="status" className="bg-wait-bg mt-4 flex min-w-0 flex-col items-start gap-2 rounded-[20px] px-3.5 py-3">
      <span className="flex min-w-0 items-start gap-1.5">
        <CircleAlertIcon aria-hidden className="text-wait mt-0.5 size-4 shrink-0" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <b className="text-sm leading-5 max-md:text-base">{t('talk.work.paused')}</b>
          <span className="text-muted-foreground line-clamp-2 text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm">{(paused.reason ? limitReasonText(paused.reason) : null) || t('talk.work.pausedNoReason')}</span>
          {paused.reason && !limitReasonText(paused.reason) && <ErrorDetail raw={paused.reason} />}
        </span>
      </span>
      {/* 둘 중 하나를 누르는 중이면 다른 쪽도 잠근다 (이어서 진행 직후 그만두기가 겹치지 않게) */}
      <span className="flex flex-wrap gap-1.5">
        <ActionPill action={paused.action} isLocked={isLocked(paused.action) || busy} onPress={() => void press(paused.action, work.title)} />
        <Button type="button" size="sm" variant="secondary" disabled={busy || isLocked(paused.action)} onClick={onQuit} className="text-err w-fit">
          <SquareIcon />
          {t('talk.work.quit')}
        </Button>
      </span>
    </div>
  )
}

const KIND_TEXT: Record<'plan' | 'chat', TKey> = { plan: 'rh.aside.kind.planSub', chat: 'rh.aside.kind.chat' }

/**
 * 업무 하나의 상세 본문 — 업무 대화방 옆 칸·'업무 정보' 시트. 카드가 없어지면 null.
 * onLeave: 대화 속 말풍선으로 갈 때 (폰 시트는 닫아 말풍선이 가리지 않게)
 */
export function RoomWorkDetail({ room, taskId, onLeave }: { room: string | undefined; taskId: string; onLeave?: () => void }) {
  const task = useOffice((s) => s.tasks.find((x) => x.id === taskId))
  if (!task) return null
  return <DetailBody room={room} task={task} onLeave={onLeave} />
}

/** [지금 시작]: 담당이 있으면 바로 맡기고(assignTask), 없으면 담당 고르기 창 */
async function startNow(task: Task): Promise<boolean> {
  if (!task.assigneeId) {
    openAssign(task.id)
    return false
  }
  const staffId = task.assigneeId
  const ok = await runWork(task.title, () => window.office.assignTask(task.id, staffId).then(() => true))
  if (ok) showToast({ kind: 'ok', title: t('talk.work.toastStarted'), desc: task.title })
  return !!ok
}

const DAY_MS = 24 * 60 * 60 * 1000

function DetailBody({ room, task, onLeave }: { room: string | undefined; task: Task; onLeave?: () => void }) {
  const staff = useOffice((s) => s.staff)
  const chat = useOffice((s) => s.chat)
  const nameOf = (id: string | null) => (id ? (staff.find((x: Staff) => x.id === id)?.name ?? t('talk.work.noOne')) : t('talk.work.noOne'))
  const work = useTaskRoomWork(room, task.id)
  const queued = useQueuedIds()
  const state = taskRowState(task, queued)
  const isPlan = !!task.plan
  // 1분마다 다시 그려 걸린 시간·기다린 시간이 따라간다
  useNow(60_000)
  const now = Date.now()
  // 이 업무(기획이면 하위 카드까지)의 중간 보고 — 불러온 대화에 있는 것만
  const ids = useMemo(() => new Set([task.id, ...(task.plan?.childIds ?? [])]), [task.id, task.plan?.childIds])
  const steps = useMemo(() => chat.filter((m) => !!m.taskId && ids.has(m.taskId) && reportKindOf(m) === 'step'), [chat, ids])
  const lines = useMemo(() => flowOf(task, nameOf, steps), [task, steps, staff])
  const reqs: readonly TaskRequest[] = task.requests ?? []
  // [보고 보기]: 기획은 취합 뒤 리더 보고, 작은 일은 완료 보고 — 없으면 마지막 중간 보고
  const report = work ? reportRowOf(work) : undefined
  const reportId = useReportMessage(room, task.id, { reportChatId: work?.reportChatId, since: report?.review?.since, leaderId: report?.assigneeId, isAny: true })
  const requestChat = task.fromChat ?? (reqs[0]?.chatId !== undefined ? { room: reqs[0].room || null, chatId: reqs[0].chatId } : undefined)
  const sig = work ? workSig(work) : `${task.status}:${task.failure ? 'f' : ''}`
  const { isLocked, press } = useActionLock(sig)
  const controls = useStopControls(task.id, task.title, `${sig}|${work?.canStop ? 's' : ''}`)
  const [dialog, setDialog] = useState<'overview' | null>(null)
  const [ask, setAsk] = useState<TidyKind | null>(null)
  const [isStarting, setIsStarting] = useState(false)
  const go = (chatId: number, r?: string | null) => {
    onLeave?.()
    void goToMessage(chatId, r)
  }
  // 작은 일: 진행 중이면 [멈추기], 멈췄으면 [다시 시도](담당 없으면 담당 정하기), 완료 보고가 올라왔으면 [확인]
  const smallAction: RoomRowAction | undefined = !isPlan && task.failure && task.status !== 'done' ? (task.assigneeId ? { kind: 'retry', taskId: task.id, staffId: task.assigneeId } : { kind: 'pickAssignee', taskId: task.id }) : undefined
  const canStop = work ? work.canStop : task.status === 'doing'
  const subTotal = task.plan ? (task.plan.childIds?.length || task.plan.subtasks.length) : 0
  // 시작 전(멈춘 기획은 [이어서 진행]이 따로 있다) · 끝나지 않은 업무
  const canStart = state === 'queued' && !work?.paused && task.plan?.status !== 'approved'
  const canQuit = task.status !== 'done' && !task.parentId
  const isStale = isStaleItem({ state, updatedAt: task.updatedAt }, now)
  return (
    <div className="flex min-w-0 flex-col px-4 pt-1 pb-5">
      <div className="text-muted-foreground mb-1.5 flex items-center gap-1.5 text-xs max-md:text-sm">
        {isPlan ? <FileTextIcon aria-hidden className="size-[15px] shrink-0" /> : <MessageSquareIcon aria-hidden className="size-[15px] shrink-0" />}
        <span className="min-w-0 truncate">{t(KIND_TEXT[isPlan ? 'plan' : 'chat'], { count: subTotal })}</span>
      </div>
      <h3 className="m-0 mb-2.5 text-lg leading-[1.38] font-bold tracking-[-0.2px] break-keep [overflow-wrap:anywhere] [text-wrap:balance] max-md:text-[21px]">{task.title}</h3>
      <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs max-md:text-sm">
        <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full pr-2.5 pl-1 text-xs font-bold max-md:h-7 max-md:text-sm', CHIP[state])}>
          <StateMark state={state} size={16} />
          {topStateText(state, true)}
        </span>
        {work?.isQuit && state !== 'quit' && <QuitChip />}
        <span>{t('rh.aside.owner', { name: nameOf(task.assigneeId) })}</span>
        {(state === 'review' || state === 'done') && <UnresolvedChip count={task.unresolvedRequests} />}
      </div>
      {work && <PausedNote work={work} isLocked={isLocked} press={press} busy={!!controls.busy} onQuit={() => setAsk('quit')} />}
      <RequestList requests={reqs} now={now} onOpen={(r) => r.chatId !== undefined && go(r.chatId, r.room || null)} />
      <BriefRows task={task} className="mt-4" />
      {work && <PlanSubRows room={room} work={work} plan={work.taskId === task.id ? (task.plan ?? undefined) : undefined} isPractice={task.isPractice} nameOf={nameOf} isLocked={isLocked} press={press} onLeave={onLeave} now={now} />}
      {!isPlan && state === 'review' && (
        <div className="mt-4">
          <ReviewPills reportId={undefined} taskId={task.id} />
        </div>
      )}
      {(state === 'review' || state === 'done') && <EvidenceRow task={task} className="mt-4" />}
      <TimeBreakdown task={task} now={now} className="mt-4" />
      <Flow lines={lines} now={now} />
      <div className="mt-4 flex flex-wrap gap-2">
        {requestChat && (
          <Button type="button" size="sm" variant="secondary" onClick={() => go(requestChat.chatId, requestChat.room)} className="w-fit">
            <MessageSquareIcon />
            {t('rh.aside.toRequest')}
          </Button>
        )}
        {reportId !== undefined && (
          <Button type="button" size="sm" variant={state === 'review' ? 'default' : 'secondary'} onClick={() => go(reportId)} className="w-fit">
            <FileTextIcon />
            {t('rh.aside.toReport')}
          </Button>
        )}
        {work && (
          <Button type="button" size="sm" variant="secondary" onClick={() => setDialog('overview')} className="w-fit">
            <InfoIcon />
            {t('talk.work.overview')}
          </Button>
        )}
        {smallAction && <ActionPill action={smallAction} isLocked={isLocked(smallAction)} onPress={() => void press(smallAction, task.title)} />}
        {canStop && (
          <Button type="button" size="sm" variant="secondary" disabled={controls.busy === 'stop'} aria-busy={controls.busy === 'stop' || undefined} onClick={controls.stop} className="w-fit">
            <PauseIcon />
            {t('talk.work.stop')}
          </Button>
        )}
        {canStart && (
          <Button type="button" size="sm" variant="secondary" disabled={isStarting} aria-busy={isStarting || undefined} onClick={() => (setIsStarting(true), void startNow(task).then((ok) => !ok && setIsStarting(false)))} className="w-fit">
            <PlayIcon />
            {t('talk.work.startNow')}
          </Button>
        )}
        {canQuit && !work?.paused && (
          <Button type="button" size="sm" variant="secondary" onClick={() => setAsk('quit')} className="text-err w-fit">
            <CircleMinusIcon />
            {t('talk.work.quit')}
          </Button>
        )}
      </div>
      {state !== 'done' && state !== 'quit' && reqs.some((r) => r.kind !== 'initial' && (r.state === 'todo' || r.state === 'doing')) && <p className="text-muted-foreground m-0 mt-2.5 text-xs leading-[1.5] break-keep max-md:text-sm">{t('rh.aside.hint')}</p>}
      {isStale && <p className="text-muted-foreground m-0 mt-2.5 text-xs leading-[1.5] break-keep max-md:text-sm">{t('rh.stale.hint', { date: fmtDate(task.updatedAt, { month: 'long', day: 'numeric' }), days: Math.floor((now - task.updatedAt) / DAY_MS) })}</p>}
      <button type="button" onClick={() => setAsk('delete')} className="border-line text-err mt-[22px] block border-t pt-3.5 text-left text-xs font-semibold max-md:text-sm">
        {t('rh.del.title')}
        <span className="text-muted-foreground mt-[3px] block font-normal">{t('rh.del.desc')}</span>
      </button>
      {work && <OverviewDialog work={work} open={dialog === 'overview'} onClose={() => setDialog(null)} onLeave={onLeave} />}
      <TidyConfirm kind={ask} ids={[task.id]} onClose={() => setAsk(null)} />
    </div>
  )
}
