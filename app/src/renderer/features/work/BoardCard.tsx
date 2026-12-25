// 업무 보드 카드 한 장 (시안 report/a/board.js card): 내용 | 5단계 막대 | 버튼, 오른쪽 위 ⋯ 카드 메뉴.
// 넓은 보드(1060+)는 한 줄, 640~1059는 막대가 아래 줄, 폰·좁은 창은 내용 → 버튼 → 막대
import { createPortal } from 'react-dom'
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CheckIcon, ChevronRightIcon, CornerDownRightIcon, EyeIcon, FileIcon, MessageCircleIcon, MoreHorizontalIcon, PauseIcon, PlayIcon, RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DuoIcon } from '@/components/duo-icon'
import { Markdown } from '@/components/markdown'
import { HelperIcon } from '@/components/helper-badge'
import { cn } from '@/lib/utils'
import { EXIT_MS, useExit } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { openResult as openResultsPage } from '@/features/results/useResults'
import { findRoom } from '@shared/chatRooms'
import { helperHeadline } from '@shared/helpers'
import { t, tx, type TKey } from '@shared/i18n'
import { workStateOf } from '@shared/workWait'
import type { ProcessRun, Staff, Task, TaskStatus } from '@shared/types'
import { useChatGroups } from '../chatRoomHooks'
import { useTutorialTaskId } from '../Tutorial'
import { PracticeBadge } from '../StaffCard'
import { useManualLabelOf } from '@/components/slash-menu'
import { HoldBadge, StartNowButton, useHeldTasks } from '@/components/hold-badge'
import { useBackLayer } from '@/mobile/backStack'
import type { HeldItem } from '@shared/planHold'
import { badgeOf, canMoveTo, cardActions, isFailed, lastAt, movePlan, MOVE_TARGETS, planProgress, planReporters, planWho, stageIndex, type CardAction } from './boardModel'
import { clockLabel, FaceName, sinceLabel, StageBar, useQueuedIds, WorkBadge } from './parts'
import { openArtifactViewer, openAssign, openDeleteTask, openManualStep, openRework, openStopTask, openWorkCard, runWork } from './workUi'
import { UnresolvedChip } from '../roomWork/parts'
import { LineAlertBox, NoProofTag, OwnerWaitText, queuePosition, ReworkChip, useLineAlert } from './TaskInsights'
import { ErrorDetail } from '../ErrorDetail'
import { failedLineKey } from '../fault/faultView'

const MOVE_LABEL: Record<TaskStatus, TKey> = { todo: 'wk.stage.queued', doing: 'wk.stage.working', review: 'wk.stage.review', done: 'wk.stage.done' }

/** 대화방에서 온 카드·실패 카드의 '관련 대화'가 여는 방 */
export function openTaskChat(task: Pick<Task, 'fromChat' | 'room'>) {
  const { openChatRoom, focusChat } = useOffice.getState()
  if (task.fromChat) {
    openChatRoom(task.fromChat.room ?? null)
    focusChat(task.fromChat.chatId)
  } else if (task.room !== undefined) openChatRoom(task.room || null)
}
export const hasTaskChat = (task: Pick<Task, 'fromChat' | 'room'>) => Boolean(task.fromChat) || task.room !== undefined

/** 단계 바꾸기: 진행 중이면 먼저 멈추고, '진행 중'은 담당에게 맡긴다 */
export async function moveTask(task: Task, to: TaskStatus) {
  const steps = movePlan(task, to)
  if (!steps) return
  await runWork(task.title, async () => {
    for (const s of steps) {
      if (s.kind === 'stop') await window.office.stopTask(task.id)
      else if (s.kind === 'assign') await window.office.assignTask(task.id, s.staffId)
      else await window.office.updateTask(task.id, { status: s.status })
    }
  })
}

/** 검토 완료 → 완료 + 띠 알림(결과 보기). 대화방 '이 방의 업무' 종합 보고 [확인]도 이 길 */
export async function markReviewed(task: Task): Promise<boolean> {
  const ok = await runWork(task.title, () => window.office.updateTask(task.id, { status: 'done' }).then(() => true))
  if (!ok) return false
  showToast({ kind: 'ok', title: t('wk.toast.reviewed'), desc: t('wk.toast.reviewedDesc', { title: task.title }), actions: [{ label: t('wk.act.result'), onClick: () => openResult(task) }] })
  return true
}

/** 결과 보기: 보고·결과물 화면에서 이 업무의 결과를 고른다 (QA: 보드 카드 창이 아니라 결과 화면으로). 결과가 아직 목록에 없으면 그 화면이 카드의 보고 탭을 연다 */
export function openResult(task: Task) {
  openResultsPage(task.id)
}

/** 멈추기는 확인 창을 거친다 (승인된 기획이면 기획 전체 멈추기) */
export function stopWithConfirm(task: Task) {
  openStopTask(task.id, task.plan?.status === 'approved' ? 'plan' : 'task')
}

type Props = {
  task: Task
  parent: Task | undefined
  subtasks: Task[]
  assignee: Staff | undefined
  run: ProcessRun | undefined
  now: number
  isSelected: boolean
  isMenuOpen: boolean
  /** 다른 카드의 메뉴가 열려 있어 뒤에 깔림 — 누를 수 없고 보조기술에서도 숨김 */
  isUnder: boolean
  onMenu: (taskId: string | null) => void
}

const sameProps = (a: Props, b: Props) =>
  a.task === b.task &&
  a.parent === b.parent &&
  a.assignee === b.assignee &&
  a.run === b.run &&
  a.isSelected === b.isSelected &&
  a.isMenuOpen === b.isMenuOpen &&
  a.isUnder === b.isUnder &&
  Math.floor(a.now / 60_000) === Math.floor(b.now / 60_000) &&
  a.subtasks.length === b.subtasks.length &&
  a.subtasks.every((c, i) => c === b.subtasks[i])

export const BoardCard = memo(function BoardCard({ task, parent, subtasks, assignee, run, now, isSelected, isMenuOpen, isUnder, onMenu }: Props) {
  const state = workStateOf(task)
  const menuExit = useExit(isMenuOpen, EXIT_MS.menu)
  const queued = useQueuedIds()
  // 요금제 한도로 보류된 카드 (풀리거나 [바로 시작]하면 메인이 목록에서 빼서 원래 단계로 돌아간다)
  const heldMap = useHeldTasks()
  const badge = badgeOf(task, now, queued, heldMap)
  const heldItem = badge === 'held' ? heldMap.get(task.id) : undefined
  const failed = isFailed(task)
  const isMine = state === 'awaitingUser'
  const isFresh = badge === 'reviewed'
  const prog = planProgress(task, subtasks)
  const labelOf = useManualLabelOf()
  const runFailed = run?.status === 'failed'
  const actions = cardActions(task, { hasChat: hasTaskChat(task), runChecking: run?.status === 'checking', hasRun: Boolean(run && !runFailed), runFailed }, queued, heldMap)
  const staffAll = useOffice((s) => s.staff)
  const reporters = badge === 'aggregating' ? planReporters(task, subtasks, (id) => staffAll.find((x) => x.id === id)?.name ?? '') : []
  const desc = badge === 'planPaused' ? t('wk.plan.pausedDesc') : reporters.length ? t('wk.plan.gatherDesc', { names: reporters.join('·') }) : null
  const showDetail = !desc && !prog && !run && Boolean(task.detail.trim()) && (state === 'queued' || state === 'working' || (state === 'awaitingUser' && badge !== 'planWaiting'))
  // 12-06 6단계: 대표 차례·실패의 왼쪽 색 띠는 없앴다 — 상태는 배지(WorkBadge)와 실패 상자가 알린다
  const shadows = [isFresh && 'inset 0 0 0 2px var(--ok)', isSelected && 'inset 0 0 0 2px var(--primary)', 'var(--shadow-card)'].filter(Boolean)
  const style: CSSProperties = { boxShadow: shadows.join(',') }
  // 줄 긴 직원 알림(맨 앞 카드에만) · 줄 번호 — 줄에 선 카드의 '앞 일이 끝나면 시작' 자리에 "줄 2번째 · 12분 기다림"
  const lineAlert = useLineAlert(task.id)
  const linePos = badge === 'waitTurn' ? queuePosition(assignee, task.id) : 0
  const meta = linePos ? lineMeta(task, linePos, lineAlert?.since, now) : metaText(task, badge, now)
  const isOwnerWait = state === 'awaitingUser' && badge !== 'planWaiting' && Boolean(task.work?.waitingSince)

  return (
    <article
      aria-hidden={isUnder || undefined}
      inert={isUnder || undefined}
      data-task={task.id}
      className={cn('@container/card relative flex min-w-0 flex-col gap-3 rounded-(--r-card) bg-(--surface) p-4', isMenuOpen && 'z-20')}
      style={style}
    >
      <div className="flex min-w-0 flex-col gap-3 @min-[640px]/card:grid @min-[640px]/card:grid-cols-[minmax(0,1fr)_auto] @min-[640px]/card:items-center @min-[640px]/card:gap-x-4 @min-[640px]/card:pr-9 @min-[1060px]/card:grid-cols-[minmax(200px,1fr)_minmax(380px,1.15fr)_300px]">
        <div className="flex min-w-0 flex-col gap-1 pr-10 @min-[640px]/card:pr-0">
          <CardTags task={task} parent={parent} isPlanWaiting={badge === 'planWaiting'} />
          <div className="flex flex-wrap items-center gap-1.5">
            {heldItem ? <HoldBadge item={heldItem} /> : <WorkBadge kind={badge} pausedAt={task.updatedAt} hasAssignee={Boolean(task.assigneeId)} />}
            {/* 연습을 끝내기만 하고 정리 전이면 연습 카드가 보드에 남는다 — 진짜 일과 헷갈리지 않게 꼬리표 */}
            {task.isPractice && <PracticeBadge />}
            {/* 완료 보고에 반영 안 된 추가·수정 요청 (49절) */}
            <UnresolvedChip count={task.unresolvedRequests} />
            {/* 다시 한 횟수(병목 보기) · 보고에 증거가 하나도 없을 때 회색 꼬리표 — 값 없으면 안 보인다 */}
            <ReworkChip task={task} />
            <NoProofTag task={task} />
          </div>
          {/* 두 줄 자르기는 글자에만 — h3에 두면 누르는 영역(hit-44)까지 잘린다 */}
          <h3 className="m-0 text-[15px] leading-[22px] font-bold [overflow-wrap:anywhere] phone:text-base phone:leading-6">
            <button type="button" onClick={() => openWorkCard(task.id)} className="focus-ring hit-44 relative rounded-sm text-left hover:underline">
              <span className="line-clamp-2">{task.title}</span>
            </button>
          </h3>
          <FaceName staff={assignee}>
            {isOwnerWait ? (
              <>
                {' · '}
                <OwnerWaitText since={task.work?.waitingSince} now={now} />
              </>
            ) : (
              meta && ` · ${meta}`
            )}
          </FaceName>
        </div>
        <StageBar index={badge === 'waitTurn' ? 0 : stageIndex(task)} quit={badge === 'quit'} held={badge === 'held'} className="order-3 @min-[640px]/card:order-none @min-[640px]/card:col-span-2 @min-[640px]/card:row-start-2 @min-[1060px]/card:col-span-1 @min-[1060px]/card:col-start-2 @min-[1060px]/card:row-start-1" />
        {actions.length > 0 && (
          <div className="order-2 flex min-w-0 flex-wrap justify-end gap-2 @min-[640px]/card:order-none @min-[640px]/card:col-start-2 @min-[640px]/card:row-start-1 @min-[640px]/card:max-w-80 @min-[1060px]/card:col-start-3 max-[639px]:[&>button]:flex-auto phone:[&>button]:flex-auto">
            {actions.map((a) => (
              <ActionButton key={a} action={a} task={task} run={run} isFresh={isFresh} held={heldItem} />
            ))}
          </div>
        )}
      </div>
      <CardMenuButton task={task} isOpen={isMenuOpen} onMenu={onMenu} />
      {desc && <p className="m-0 text-[13px] leading-5 phone:text-base phone:leading-6">{desc}</p>}
      {lineAlert && badge === 'waitTurn' && <LineAlertBox task={task} alert={lineAlert} />}
      {showDetail && <DetailPreview task={task} />}
      {run && runFailed && (
        <div role="note" className="rounded-(--r-in) bg-(--err-bg) px-2.5 py-2 text-[13px] leading-5 text-(--err) phone:text-base phone:leading-6">
          {t('wk.run.failNote', { i: Math.min(run.stepIndex + 1, run.steps.length), step: run.steps[run.stepIndex]?.title ?? '' })}
          <ErrorDetail raw={run.failReason} className="mt-0.5" />
        </div>
      )}
      {/* 쉬운 말(고장 카드가 떠 있으면 그 제목)을 먼저, 오류 원문은 [자세히]에 — 매뉴얼 단계 실패 상자가 이미 떠 있으면 겹쳐 보이지 않는다 */}
      {failed && task.failure?.reason && !(run && runFailed) && (
        <div role="note" className="rounded-(--r-in) bg-(--err-bg) px-2.5 py-2 text-[13px] leading-5 text-(--err) phone:text-base phone:leading-6">
          {tx(failedLineKey(assignee?.fault), t('pending.fail.taskTitle'))}
          <ErrorDetail raw={task.failure.reason} className="mt-0.5" />
        </div>
      )}
      {isFresh && <p className="m-0 text-[13px] leading-5 phone:text-base phone:leading-6">{task.artifacts?.length ? t('wk.fresh.desc', { n: task.artifacts.length }) : t('wk.fresh.descReport')}</p>}
      {run && !runFailed && (
        <p className="m-0 flex items-center gap-1.5 text-[13px] leading-5 phone:text-base phone:leading-6">
          <DuoIcon name="manual" size={16} />
          {t('wk.tag.manual', { manual: labelOf(run.manualName), i: Math.min(run.stepIndex + 1, run.steps.length), n: run.steps.length })}
        </p>
      )}
      {prog && state !== 'done' && (
        <div className="flex flex-col gap-1">
          <div role="img" aria-label={t('wk.prog.sub', { done: prog.done, total: prog.total })} className="h-1.5 overflow-hidden rounded-[3px] bg-(--fill)">
            <i className="bg-primary block h-full rounded-[3px]" style={{ width: `${Math.round((prog.done / prog.total) * 100)}%` }} />
          </div>
          <span className="text-muted-foreground text-[13px] leading-5 phone:text-sm">
            {t('wk.prog.sub', { done: prog.done, total: prog.total })}
            {prog.quit > 0 && ` · ${t('common.quitCount', { n: prog.quit })}`}
            {planTeam(task) > 0
              ? ` · ${t('wk.meta.planTeam', { n: planTeam(task) })}`
              : subtasks.length > 0 && ` · ${t('wk.prog.recent', { time: clockLabel(Math.max(...subtasks.map((c) => c.updatedAt)), now) })}`}
          </span>
        </div>
      )}
      {task.status === 'doing' && badge !== 'waitTurn' && assignee && <HelpersChip staff={assignee} />}
      {badge === 'planWaiting' && task.plan && <PlanSummary task={task} />}
      {state === 'review' && <ResultPreview task={task} />}
      {badge === 'planWaiting' && <p className="text-muted-foreground m-0 text-[13px] leading-5 phone:text-sm">{t('wk.plan.flow')}</p>}
      {menuExit.isMounted && <CardMenu task={task} state={menuExit.state} onClose={() => onMenu(null)} />}
    </article>
  )
}, sameProps)

function metaText(task: Task, badge: ReturnType<typeof badgeOf>, now: number): string {
  const state = workStateOf(task)
  if (badge === 'failed') return task.failure ? t('wk.meta.stopped', { time: sinceLabel(task.failure.at, now) }) : ''
  if (badge === 'reworked') return t('wk.meta.reworked')
  if (badge === 'planPaused') return ''
  if (badge === 'waitTurn') return t('wk.meta.waitTurn')
  switch (state) {
    case 'queued':
      if (task.parentId) return t('wk.meta.subtask')
      return now - task.createdAt < 60_000 ? t('wk.meta.createdNow') : t('wk.meta.created', { time: sinceLabel(task.createdAt, now) })
    case 'working': {
      const since = lastAt(task, 'working') || task.updatedAt
      return t('wk.meta.working', { time: sinceLabel(since, now) })
    }
    case 'awaitingUser':
      return task.work?.waitingSince ? t('wk.meta.waiting', { time: sinceLabel(task.work.waitingSince, now) }) : ''
    case 'review': {
      const at = lastAt(task, 'review') || task.updatedAt
      return now - at < 60_000 ? t('wk.meta.reportedNow') : t('wk.meta.reported', { time: sinceLabel(at, now) })
    }
    case 'done':
      if (badge === 'quit') return t('wk.meta.quitAt', { time: clockLabel(lastAt(task, 'done') || task.updatedAt, now) })
      return t('wk.meta.doneAt', { time: clockLabel(lastAt(task, 'done') || task.updatedAt, now) })
  }
}

/** 줄에 선 카드: "줄 2번째 · 12분 기다림" — 줄 선 시각은 알림이 아는 시각, 없으면 맡긴(진행 중이 된) 시각 */
function lineMeta(task: Task, pos: number, since: number | undefined, now: number): string {
  const at = since ?? lastAt(task, 'working')
  const time = at ? sinceLabel(at, now) : ''
  return time ? t('wk.line.chip', { n: pos, time }) : t('wk.line.chipNoTime', { n: pos })
}

/** 승인된 기획을 나눠 맡은 사람 수 (0 = 기획 아님) */
const planTeam = (task: Task) => (task.plan?.status === 'approved' ? new Set(task.plan.subtasks.map((s) => s.assigneeName).filter(Boolean)).size : 0)

/** 설명 3줄 + 넘치면 '더 보기 (전체 n줄)' → 카드 창 (시안 board long) */
function DetailPreview({ task }: { task: Task }) {
  const text = task.detail.trim()
  const lines = text.split('\n').length
  const isLong = lines > 3 || text.length > 140
  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5">
      <p className="text-muted-foreground m-0 line-clamp-3 text-[13px] leading-5 whitespace-pre-line [overflow-wrap:anywhere] phone:text-base phone:leading-6">{text}</p>
      {isLong && (
        <button type="button" onClick={() => openWorkCard(task.id)} className="text-primary focus-ring hit-44 relative rounded-sm text-[13px] font-semibold hover:underline phone:text-base">
          {lines > 3 ? t('wk.card.moreLines', { n: lines }) : t('wk.card.more')}
        </button>
      )}
    </div>
  )
}

const tagClass = 'inline-flex max-w-full items-center gap-1 rounded-full bg-(--fill) px-2 text-[11px] leading-4 font-semibold text-muted-foreground phone:text-sm phone:leading-[22px]'

function CardTags({ task, parent, isPlanWaiting }: { task: Task; parent: Task | undefined; isPlanWaiting: boolean }) {
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useChatGroups()
  const room = task.fromChat ? findRoom(task.fromChat.room ?? undefined, teams, labs, groups) : undefined
  const n = task.attachments?.length ?? 0
  const items: ReactNode[] = []
  if (isPlanWaiting)
    items.push(
      <span key="plan" className={cn(tagClass, 'bg-(--wait-bg) text-(--wait)')}>
        <DuoIcon name="plan" size={12} />
        {t('wk.badge.planWaiting')}
      </span>,
    )
  if (parent)
    items.push(
      <button key="parent" type="button" onClick={() => openWorkCard(parent.id)} className="text-primary focus-ring inline-flex min-h-8 max-w-full items-center gap-1 rounded-sm text-xs font-semibold phone:min-h-12 phone:text-base">
        <CornerDownRightIcon className="size-3.5 shrink-0" />
        <span className="truncate">{t('wk.tag.parent', { title: parent.title })}</span>
      </button>,
    )
  if (task.fromChat)
    items.push(
      <button key="chat" type="button" onClick={() => openTaskChat(task)} className={cn(tagClass, 'hover:bg-(--fill-hover)')}>
        <MessageCircleIcon className="size-3 shrink-0" />
        <span className="truncate">{t('wk.tag.fromChat', { room: room?.name ?? t('chat.room.allName') })}</span>
      </button>,
    )
  if (n > 0) items.push(<span key="att" className={tagClass}>{t('wk.tag.attach', { n })}</span>)
  if (items.length === 0) return null
  // 아래 제목의 넓힌 누르는 영역이 겹쳐도 표시 버튼이 위에 오게
  return <div className="relative z-[1] flex min-w-0 flex-wrap items-center gap-1.5">{items}</div>
}

function ActionButton({ action, task, run, isFresh, held }: { action: CardAction; task: Task; run: ProcessRun | undefined; isFresh: boolean; held?: HeldItem }) {
  const go = (fn: () => Promise<unknown>) => void runWork(task.title, fn)
  // 연습: 기획 승인 버튼을 안내가 가리킨다
  const isTutorial = useTutorialTaskId() === task.id
  const b = (label: TKey, onClick: () => void, variant: 'default' | 'secondary' | 'outline' | 'ghost' = 'secondary', icon?: ReactNode) => (
    <Button type="button" variant={variant} onClick={onClick} data-tour={isTutorial && action === 'approve' ? 'tut-approve' : undefined}>
      {icon}
      {t(label)}
    </Button>
  )
  switch (action) {
    case 'retry':
      return b('wk.act.retry', () => task.assigneeId && go(() => window.office.assignTask(task.id, task.assigneeId!)), 'default', <RotateCwIcon />)
    case 'retryRun':
      return b('wk.act.retry', () => run && go(() => window.office.retryRun(run.id)), 'default', <RotateCwIcon />)
    case 'relatedChat':
      return b('wk.act.relatedChat', () => openTaskChat(task), 'outline')
    case 'start':
      return b('wk.act.start', () => task.assigneeId && go(() => window.office.assignTask(task.id, task.assigneeId!)), 'secondary', <PlayIcon />)
    case 'startNow':
      // 한도 보류 카드: 그 보류 하나만 지금 시작 (폰에선 위 줄의 [&>button]:flex-auto로 시작 버튼처럼 폭을 채운다)
      return held ? <StartNowButton item={held} /> : null
    case 'pickAssignee':
      return b('wk.act.pickAssignee', () => openAssign(task.id), 'outline')
    case 'chat':
      return b('wk.act.chat', () => task.assigneeId && useOffice.getState().select(task.assigneeId), 'outline')
    case 'stop':
      return b('wk.act.stop', () => stopWithConfirm(task), 'ghost', <PauseIcon />)
    case 'stopPlan':
      return b('wk.act.stopPlan', () => stopWithConfirm(task), 'ghost', <PauseIcon />)
    case 'resume':
      return b('wk.act.resume', () => go(() => window.office.resumePlan(task.id)), 'default', <PlayIcon />)
    case 'approve':
      return b('wk.act.approve', () => go(() => window.office.reviewPlan(task.id, true, '')), 'default')
    case 'reject':
      return b('wk.act.reject', () => openWorkCard(task.id, 'plan'), 'outline')
    case 'openPlan':
      return b('wk.act.openPlan', () => openWorkCard(task.id, 'plan'), 'ghost', <EyeIcon />)
    case 'check':
      return b('wk.act.check', () => run && openManualStep(run.id), 'secondary')
    case 'answer':
      return b('wk.act.answer', () => task.assigneeId && useOffice.getState().openStaffApprovals(task.assigneeId), 'secondary')
    case 'reviewDone':
      return b('wk.act.reviewDone', () => void markReviewed(task), 'secondary', <CheckIcon />)
    case 'rework':
      return b('wk.act.rework', () => openRework(task.id), 'outline')
    case 'result':
      return b('wk.act.result', () => openResult(task), isFresh ? 'default' : 'ghost')
  }
}

/** 검토 카드 결과 미리보기: 검토 완료보다 먼저 결과를 열어 보게 (D07) */
function ResultPreview({ task }: { task: Task }) {
  const arts = task.artifacts ?? []
  if (arts.length === 0 && !task.result) return null
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-(--r-in) bg-(--surface-2) p-2">
      <span className="text-muted-foreground text-xs leading-[18px] font-bold phone:text-sm phone:leading-[22px]">{arts.length ? t('wk.pv.title', { n: arts.length }) : t('wk.pv.report')}</span>
      {arts.length > 0 ? (
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {arts.map((a) => (
            <button
              key={`${a.id}-${a.version}`}
              type="button"
              onClick={() => openArtifactViewer(a)}
              className="focus-ring inline-flex min-w-0 items-center gap-1 rounded-full bg-(--surface) px-2.5 py-0.5 text-xs leading-[18px] [overflow-wrap:anywhere] hover:bg-(--fill) phone:min-h-12 phone:text-sm"
            >
              <FileIcon className="size-3.5 shrink-0" />
              {a.title}
            </button>
          ))}
        </div>
      ) : (
        // 글 속 링크는 꺼 두고, 어디를 눌러도 카드의 보고가 열린다 (키보드는 아래 [보고 읽기] 버튼)
        <div onClick={() => openWorkCard(task.id, 'report')} className="line-clamp-3 cursor-pointer text-[13px] leading-5 phone:text-base phone:leading-6">
          <Markdown className="pointer-events-none">{task.result}</Markdown>
        </div>
      )}
      <Button type="button" variant="secondary" className="w-full" onClick={() => (arts.length ? openArtifactViewer(arts[arts.length - 1]) : openWorkCard(task.id, 'report'))}>
        <EyeIcon />
        {t(arts.length ? 'wk.pv.open' : 'wk.pv.read')}
      </Button>
    </div>
  )
}

/** 기획 확인 카드 요약: 범위·담당 */
function PlanSummary({ task }: { task: Task }) {
  const plan = task.plan!
  const who = planWho(plan.subtasks)
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2">
      <dl className="m-0 flex flex-col gap-0.5 text-[13px] leading-5 phone:text-base phone:leading-6">
        <div className="flex min-w-0 gap-2">
          <dt className="text-muted-foreground w-9 shrink-0 font-semibold phone:w-11">{t('wk.plan.scope')}</dt>
          <dd className="m-0 line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">{plan.subtasks.map((s) => s.title).join(', ')}</dd>
        </div>
        {who.length > 0 && (
          <div className="flex min-w-0 gap-2">
            <dt className="text-muted-foreground w-9 shrink-0 font-semibold phone:w-11">{t('wk.plan.who')}</dt>
            <dd className="m-0 min-w-0 flex-1">{who.map((w) => t('wk.plan.whoCount', w)).join(' · ')}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}

/** 도우미 칩: 누르면 도우미가 하는 일 목록. 끝나면 '도우미 n명이 끝냈어요' */
function HelpersChip({ staff }: { staff: Staff }) {
  const head = helperHeadline(staff)
  if (!head) return null
  const isDone = head.kind === 'allDone'
  const list = isDone ? head.list : head.list.filter((h) => h.endedAt === undefined)
  return (
    <details className="group max-w-full self-start rounded-(--r-in) bg-(--surface-2)">
      <summary className={cn('flex min-h-8 cursor-pointer list-none items-center gap-1.5 px-2.5 text-xs font-semibold phone:min-h-12 phone:text-base [&::-webkit-details-marker]:hidden', isDone ? 'text-(--ok)' : 'text-(--primary-press)')}>
        {isDone ? <CheckIcon className="size-4" /> : <HelperIcon className="size-4" />}
        {t(isDone ? 'wk.helpers.done' : 'wk.helpers.running', { n: head.n })}
      </summary>
      {!isDone && <div className="text-muted-foreground px-2.5 text-xs font-semibold phone:text-base">{t('wk.helpers.what')}</div>}
      <ul className="m-0 flex list-none flex-col gap-0.5 px-2.5 pt-0.5 pb-2 text-[13px] leading-5 phone:text-base phone:leading-6">
        {list.map((h) => (
          <li key={h.id} className="[overflow-wrap:anywhere]">
            • {h.title}
          </li>
        ))}
      </ul>
    </details>
  )
}

function CardMenuButton({ task, isOpen, onMenu }: { task: Task; isOpen: boolean; onMenu: (id: string | null) => void }) {
  return (
    <button
      type="button"
      aria-label={t('wk.menu.label')}
      aria-haspopup="menu"
      aria-expanded={isOpen}
      data-menu-button={task.id}
      onClick={() => onMenu(isOpen ? null : task.id)}
      className="text-muted-foreground focus-ring absolute top-1.5 right-1.5 inline-flex size-10 items-center justify-center rounded-full phone:top-1 phone:right-1 phone:size-12"
    >
      <span className={cn('inline-flex size-8 items-center justify-center rounded-full hover:bg-(--fill)', isOpen && 'text-foreground bg-(--fill)')}>
        <MoreHorizontalIcon className="size-5" />
      </span>
    </button>
  )
}

const itemClass = 'focus-ring flex min-h-10 w-full min-w-0 items-center gap-2 rounded-(--r-menu-item) border-0 bg-transparent px-2.5 text-left text-sm leading-5 text-foreground hover:bg-(--fill) disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent phone:min-h-12 phone:px-2 phone:text-base phone:leading-6'

/** 카드 ⋯ 메뉴 — PC: 카드 위 떠 있는 메뉴(단계 바꾸기 ▸ 펼침) / 폰: 카드 이름이 제목인 아래 시트에 단계 목록을 한 번에 */
/** 열고 닫을 때: PC 떠 있는 메뉴는 ⋯ 쪽(오른쪽 위)에서 펼쳐지고, 폰 시트는 아래에서 올라온다 (29절). 닫히는 동안(state=closed)엔 누르기·키를 받지 않는다 */
function CardMenu({ task, state, onClose }: { task: Task; state: 'open' | 'closed'; onClose: () => void }) {
  const [isSubOpen, setIsSubOpen] = useState(true)
  const popRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (state === 'closed') return
    const onDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement
      if (popRef.current?.contains(el) || sheetRef.current?.contains(el) || el.closest(`[data-menu-button="${task.id}"]`)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      onClose()
      document.querySelector<HTMLElement>(`[data-menu-button="${task.id}"]`)?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    // 열리면 첫 항목으로 초점 (보이는 쪽 — PC 메뉴 또는 폰 시트)
    const first = [popRef.current, sheetRef.current].map((r) => r?.querySelector<HTMLElement>('button:not(:disabled)')).find((b) => b && b.offsetParent !== null)
    first?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [task.id, onClose, state])
  useBackLayer(state === 'open', onClose)
  const pick = (fn: () => void) => () => {
    onClose()
    fn()
  }
  const moveItems = MOVE_TARGETS.map((to) => {
    const isNow = to === task.status
    const isAllowed = canMoveTo(task, to)
    return (
      <button
        key={to}
        type="button"
        role="menuitemradio"
        aria-checked={isNow}
        disabled={!isAllowed}
        title={!isNow && !isAllowed ? t('wk.menu.needsAssignee') : undefined}
        onClick={pick(() => void moveTask(task, to))}
        className={itemClass}
      >
        <span className="min-w-0 flex-1">{t(MOVE_LABEL[to])}</span>
        {isNow && (
          <span className="text-muted-foreground inline-flex items-center gap-1 text-xs phone:text-base">
            <CheckIcon className="size-3.5" />
            {t('wk.menu.now')}
          </span>
        )}
      </button>
    )
  })
  const tail = (
    <>
      <button type="button" role="menuitem" onClick={pick(() => openWorkCard(task.id))} className={itemClass}>
        {t('wk.menu.detail')}
      </button>
      <hr className="my-1 h-px border-0 bg-(--line)" />
      <button type="button" role="menuitem" onClick={pick(() => openDeleteTask(task.id))} className={cn(itemClass, 'font-semibold text-(--err)')}>
        {t('wk.menu.delete')}
      </button>
    </>
  )
  return (
    <>
      {/* PC: 카드 위 떠 있는 메뉴 */}
      <div ref={popRef} role="menu" aria-label={t('wk.menu.label')} data-state={state} className="mo-menu origin-top-right absolute top-12 right-1 z-30 flex w-[232px] flex-col rounded-(--r-menu) glass-menu text-popover-foreground p-1.5 phone:hidden">
        <div className="relative">
          <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={isSubOpen} onClick={() => setIsSubOpen((v) => !v)} className={cn(itemClass, isSubOpen && 'bg-(--fill) font-semibold')}>
            <span className="min-w-0 flex-1">{t('wk.menu.move')}</span>
            <ChevronRightIcon className="size-4" />
          </button>
          {isSubOpen && (
            <div role="menu" aria-label={t('wk.menu.move')} className="absolute -top-1.5 right-[calc(100%+10px)] flex w-[184px] flex-col rounded-(--r-menu) glass-menu text-popover-foreground p-1.5">
              {moveItems}
            </div>
          )}
        </div>
        {tail}
      </div>
      {/* 폰: 아래 시트 (스크롤 상자·흐림 층 밖 body에) */}
      {createPortal(<>
      <div data-state={state} className="mo-shade fixed inset-0 z-40 hidden bg-overlay phone:block" aria-hidden onClick={onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal
        aria-label={t('wk.menu.sheet', { title: task.title })}
        data-state={state}
        className="mo-sheet fixed inset-x-0 bottom-0 z-50 hidden max-h-[88dvh] flex-col overflow-auto rounded-t-(--r-card) glass-menu text-popover-foreground px-4 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-(--shadow-win) phone:flex"
      >
        <div aria-hidden className="mx-auto mb-3 h-[5px] w-9 rounded-[3px] bg-(--grabber)" />
        <h2 className="m-0 mb-1 text-xl leading-7 font-semibold [overflow-wrap:anywhere]">{task.title}</h2>
        <div className="text-muted-foreground mt-2 text-base leading-6 font-semibold">{t('wk.menu.move')}</div>
        <div role="menu" aria-label={t('wk.menu.move')} className="flex flex-col">
          {moveItems}
        </div>
        <hr className="my-1 h-px border-0 bg-(--line)" />
        {tail}
        <Button type="button" variant="secondary" className="mt-2 w-full" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>
      </>, document.body)}
    </>
  )
}
