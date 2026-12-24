// 업무 카드 창 (시안 dlg-work.js card·plan·subtasks): 제목·설명·메타 줄, 탭 4개(설명 / 하위 업무 / 보고 / 기획안),
// 설명 탭은 왼쪽 원문·첨부·결과물 + 오른쪽 사실 칸, 아래 고정 행동 줄(멈추기 | 다시 요청 · 검토 완료 등)
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CheckIcon, ChevronRightIcon, CircleMinusIcon, PauseIcon, PlayIcon, PlusIcon, RotateCwIcon, SearchIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { Markdown } from '@/components/markdown'
import { AttachmentView } from '@/components/attachments'
import { ArtifactCards } from '@/components/artifact-card'
import { HelpersBar } from '@/components/helper-badge'
import { HoldBadge, StartNowButton, useHeldTasks } from '@/components/hold-badge'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { findRoom } from '@shared/chatRooms'
import { fmtDate, t, tx, type TKey } from '@shared/i18n'
import { ErrorDetail } from '../ErrorDetail'
import { goToTaskReport } from '../ChatExtras'
import { failedLineKey } from '../fault/faultView'
import { workStateOf } from '@shared/workWait'
import { isQuitTask, stripQuitNote } from '@shared/taskQuit'
import type { Task, TaskHistoryNote, TaskPlan, TaskRequest } from '@shared/types'
import { useChatGroups } from '../chatRoomHooks'
import { formatCost, formatTokens, useNow } from '../status'
import { useTutorialResultOpened, useTutorialTaskId } from '../Tutorial'
import { TaskAutonomy } from '../Autonomy'
import { Avatar } from '../StaffCard'
import { badgeOf, canResumePlan, isFailed, isHeld, isTurnWaiting, lastAt, planProgress, sortSubtasks, subFilterOf, subKind, subtaskStats, type SubFilter, type SubKind } from './boardModel'
import { clockLabel, FaceName, Facts, Impact, LinkButton, More, Quote, Section, sinceLabel, STAGE_KEY, useQueuedIds, WorkBadge, subj } from './parts'
import { hasTaskChat, markReviewed, openResult, openTaskChat, stopWithConfirm } from './BoardCard'
import { WorkDialog } from './WorkDialog'
import { useHeld } from '@/lib/motion'
import { closeWorkCard, openArtifactDetail, openAssign, openManualStep, openRework, openStopTask, openWorkCard, runWork, type CardTab } from './workUi'
import { RequestList, UnresolvedChip } from '../roomWork/parts'
import { TidyConfirm } from '../roomWork/tidy'
import { FaultCard } from '../fault/FaultCard'
import { useIsMemoOffline } from '../memo/phoneMemo'
import { DocFileList } from '../doc/DocFiles'
import { docFilesOf } from '../doc/docView'
import { PlanMarksLegend, PlanStepTags, parallelCount, planStepMarks } from './PlanStepTags'
import { BriefRows, EvidenceRow, NoProofTag, OwnerWaitText, PlanSizeTag, planStepTimes, ReworkChip, StepTime, TimeBreakdown } from './TaskInsights'

const NO_TASKS: Task[] = []
/** 하위 업무 창은 앞 20건만, 나머지는 '모두 보기' */
const SUB_SHOW = 20

export function TaskCardDialog({ taskId, initialTab, open, onOpenChange }: { taskId: string; initialTab?: CardTab; open: boolean; onOpenChange: (open: boolean) => void }) {
  // 폰이 PC와 끊겨도 메모에서는 이 창이 열린다 — 볼 수만 있고 일을 움직이는 단추는 막는다 (memo.md 3-11)
  const isOffline = useIsMemoOffline()
  const liveTask = useOffice((s) => s.tasks.find((tk) => tk.id === taskId))
  // 카드가 지워져도 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const task = useHeld(liveTask).held
  const children = useOffice(useShallow((s) => (task ? s.tasks.filter((tk) => tk.parentId === task.id) : NO_TASKS)))
  const parent = useOffice((s) => (task?.parentId ? s.tasks.find((tk) => tk.id === task.parentId) : undefined))
  const assignee = useOffice((s) => (task?.assigneeId ? s.staff.find((x) => x.id === task.assigneeId) : undefined))
  const run = useOffice((s) => s.runs.find((r) => r.taskId === taskId && r.status === 'checking'))
  const now = useNow(60_000)
  const queued = useQueuedIds()
  // 요금제 한도로 보류된 카드 — 풀리거나 [바로 시작]하면 메인이 목록에서 빼서 원래 단계로 돌아간다
  const heldMap = useHeldTasks()
  // 업무 연습 '결과 받기': 연습 카드를 열어 결과를 보면 넘어간다 (단체방 완료 보고의 [결과 보기]가 여기로 온다)
  useTutorialResultOpened(open ? taskId : null)
  const defaultTab: CardTab = initialTab ?? (task?.plan?.status === 'waiting' ? 'plan' : 'desc')
  const [tab, setTab] = useState<CardTab>(defaultTab)
  const [feedback, setFeedback] = useState('')
  const [isReviseBlocked, setIsReviseBlocked] = useState(false)
  const [isQuitAsk, setIsQuitAsk] = useState(false)
  const tutorialTaskId = useTutorialTaskId()
  // 다른 카드·탭으로 다시 열면 그 탭으로
  useEffect(() => {
    if (open) setTab(defaultTab)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, taskId, initialTab])
  // 카드가 지워지면 닫는다
  useEffect(() => {
    if (open && !liveTask) onOpenChange(false)
  }, [open, liveTask, onOpenChange])
  if (!task) return null

  const state = workStateOf(task)
  const badge = badgeOf(task, now, queued, heldMap)
  const heldItem = badge === 'held' ? heldMap.get(task.id) : undefined
  const plan = task.plan
  const isPlanWaiting = plan?.status === 'waiting' && state === 'awaitingUser'
  const failed = isFailed(task)
  const go = (fn: () => Promise<unknown>) => void runWork(task.title, fn)

  const metaExtra =
    state === 'review'
      ? t('wk.card.reportAt', { time: clockLabel(lastAt(task, 'review') || task.updatedAt, now) })
      : ''
  // 대표 답 대기는 "대표님 확인 기다리는 중 · 12분" (1시간 넘으면 진하게) — 기획 확인 대기는 머리 배지가 따로 알린다
  const isOwnerWait = state === 'awaitingUser' && !isPlanWaiting && Boolean(task.work?.waitingSince)
  const head = (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <FaceName staff={assignee} />
        {isPlanWaiting ? (
          <span className="inline-flex h-6 items-center rounded-full bg-(--wait-bg) px-2.5 text-xs font-semibold text-(--wait)">{t('wk.plan.waiting')}</span>
        ) : heldItem ? (
          <HoldBadge item={heldItem} />
        ) : (
          <WorkBadge kind={badge} pausedAt={task.updatedAt} />
        )}
        <UnresolvedChip count={task.unresolvedRequests} />
        <ReworkChip task={task} />
        <NoProofTag task={task} isStatic />
        {metaExtra && <span className="text-muted-foreground text-xs phone:text-sm">· {metaExtra}</span>}
        {isOwnerWait && <OwnerWaitText since={task.work?.waitingSince} now={now} className="text-muted-foreground text-xs phone:text-sm" />}
      </div>
      <div className="-mx-1 overflow-x-auto px-1 py-1">
        <Segmented<CardTab>
          role="tablist"
          variant="pills"
          aria-label={t('wk.card.tabs')}
          value={tab}
          onValueChange={setTab}
          options={[
            { value: 'desc', label: t('wk.card.tab.desc') },
            { value: 'sub', label: `${t('wk.card.tab.sub')}${children.length ? ` ${children.length}` : ''}` },
            { value: 'report', label: `${t('wk.card.tab.report')}${reportCount(task) ? ` ${reportCount(task)}` : ''}` },
            ...(plan ? [{ value: 'plan' as const, label: t('wk.card.tab.plan') }] : []),
          ]}
          className="w-max max-w-none"
        />
      </div>
    </>
  )

  // 설명 줄: 하위 업무 탭은 '24개 중 9개 완료 · 1개 실패', 기획 확인 대기는 기획 안내, 그 밖엔 업무 첫 줄
  const subStats = subtaskStats(children, queued)
  const desc =
    tab === 'sub' && children.length > 0
      ? `${t('wk.sub.desc', { n: subStats.all, d: subStats.done + subStats.review })}${subStats.failed ? ` · ${t('wk.sub.descFail', { f: subStats.failed })}` : ''}${subStats.quit ? ` · ${t('common.quitCount', { n: subStats.quit })}` : ''}`
      : isPlanWaiting && plan
        ? t('wk.plan.desc', { name: subj(assignee?.name ?? ''), n: plan.subtasks.length })
        : firstLine(task.detail) || undefined

  // ── 아래 행동 줄
  let left: ReactNode = null
  let actions: ReactNode = null
  if (isPlanWaiting) {
    left = (
      <Button disabled={isOffline} variant="ghost" onClick={() => openStopTask(task.id, 'drop')}>
        {t('wk.plan.quit')}
      </Button>
    )
    actions = (
      <>
        <Button
          variant="outline"
          disabled={isOffline}
          onClick={() => {
            if (task.isPractice) return setIsReviseBlocked(true)
            setTab('plan')
            go(() => window.office.reviewPlan(task.id, false, feedback.trim()))
            setFeedback('')
          }}
        >
          {t('wk.act.rework')}
        </Button>
        <Button disabled={isOffline} data-tour={tutorialTaskId === task.id ? 'tut-approve' : undefined} onClick={() => (go(() => window.office.reviewPlan(task.id, true, feedback.trim())), setFeedback(''))}>
          {t('wk.plan.approve')}
        </Button>
      </>
    )
  } else if (tab === 'sub') {
    actions = (
      <Button disabled={isOffline} onClick={() => useOffice.getState().openNewTask({ parentId: task.id })}>
        <PlusIcon />
        {t('wk.sub.new')}
      </Button>
    )
  } else {
    // 멈춘 기획(멈춤 표시 또는 리더 대기열에 없는 할 일 칸 기획) — 담당이 없으면 아래 [담당 정하기]
    // [그만두기]는 업무 상세와 같은 확인 창(TidyConfirm → quitTasks) — 멈춘 기획을 접을 길
    const isPaused = canResumePlan(task, queued)
    if (isPaused)
      left = (
        <>
          <Button disabled={isOffline} variant="ghost" className="text-err" onClick={() => setIsQuitAsk(true)}>
            <CircleMinusIcon />
            {t('talk.work.quit')}
          </Button>
          <Button disabled={isOffline} variant="ghost" onClick={() => go(() => window.office.resumePlan(task.id))}>
            <PlayIcon />
            {t('wk.act.resume')}
          </Button>
        </>
      )
    else if (task.status === 'doing')
      left = (
        <Button disabled={isOffline} variant="ghost" onClick={() => stopWithConfirm(task)}>
          <PauseIcon />
          {t(plan?.status === 'approved' ? 'wk.act.stopPlan' : 'wk.act.stop')}
        </Button>
      )
    if (state === 'review')
      actions = (
        <>
          <Button disabled={isOffline} variant="outline" onClick={() => openRework(task.id)}>
            {t('wk.act.rework')}
          </Button>
          <Button disabled={isOffline} onClick={() => (void markReviewed(task), onOpenChange(false))}>
            <CheckIcon />
            {t('wk.act.reviewDone')}
          </Button>
        </>
      )
    // 그만둔 카드는 다시 요청하지 않는다 — 그만둔 기획이 다시 움직이면 안 된다 (누를 것이 없으면 아래 버튼 줄도 비운다)
    else if (state === 'done' && ((task.assigneeId && badge !== 'quit') || task.artifacts?.length))
      actions = (
        <>
          {task.assigneeId && badge !== 'quit' && (
            <Button disabled={isOffline} variant="outline" onClick={() => openRework(task.id)}>
              {t('wk.act.rework')}
            </Button>
          )}
          {task.artifacts?.length ? <Button onClick={() => openResult(task)}>{t('wk.act.result')}</Button> : null}
        </>
      )
    else if (failed)
      actions = task.assigneeId ? (
        <Button disabled={isOffline} onClick={() => go(() => window.office.assignTask(task.id, task.assigneeId!))}>
          <RotateCwIcon />
          {t('wk.act.retry')}
        </Button>
      ) : (
        <Button disabled={isOffline} onClick={() => openAssign(task.id)}>{t('wk.act.pickAssignee')}</Button>
      )
    // 한도 보류: [시작] 자리에 [바로 시작] (그 보류 하나만 지금 시작)
    else if (heldItem && task.assigneeId) actions = <fieldset disabled={isOffline} className="contents"><StartNowButton item={heldItem} variant="secondary" /></fieldset>
    else if (state === 'queued' && task.status === 'todo' && !isPaused)
      actions = task.assigneeId ? (
        <Button disabled={isOffline} onClick={() => go(() => window.office.assignTask(task.id, task.assigneeId!))}>
          <PlayIcon />
          {t('wk.act.start')}
        </Button>
      ) : (
        <Button disabled={isOffline} onClick={() => openAssign(task.id)}>{t('wk.act.pickAssignee')}</Button>
      )
    else if (state === 'awaitingUser')
      actions = run ? (
        <Button disabled={isOffline} onClick={() => openManualStep(run.id)}>{t('wk.act.check')}</Button>
      ) : task.assigneeId ? (
        <Button onClick={() => (useOffice.getState().openStaffApprovals(task.assigneeId!), onOpenChange(false))}>{t('wk.act.answer')}</Button>
      ) : null
    else if (state === 'working' && badge !== 'waitTurn' && task.assigneeId)
      actions = (
        <Button variant="outline" onClick={() => (useOffice.getState().select(task.assigneeId), onOpenChange(false))}>
          {t('wk.act.chat')}
        </Button>
      )
  }

  return (
    <WorkDialog open={open && Boolean(liveTask)} onOpenChange={onOpenChange} isDirty={Boolean(feedback.trim())} title={tab === 'sub' && children.length ? t('wk.sub.title', { title: task.title }) : task.title} desc={desc} head={head} left={left} actions={actions}>
      {tab === 'desc' && <DescTab task={task} parent={parent} children_={children} onSub={() => setTab('sub')} />}
      {tab === 'sub' && <SubtasksTab list={children} plan={plan?.status === 'approved' ? plan : undefined} isPractice={task.isPractice} />}
      {tab === 'report' && <ReportTab task={task} />}
      {tab === 'plan' && plan && (
        <PlanTab task={task} feedback={feedback} setFeedback={setFeedback} isWaiting={isPlanWaiting}>
          {isReviseBlocked && <p className="text-muted-foreground text-sm">{t('tutorial.task.reviseBlocked')}</p>}
        </PlanTab>
      )}
      {task.status === 'doing' && badge !== 'waitTurn' && assignee && tab === 'desc' && <HelpersBar staff={assignee} className="rounded-(--r-in)" />}
      <TidyConfirm kind={isQuitAsk ? 'quit' : null} ids={[task.id]} onClose={() => setIsQuitAsk(false)} onDone={() => onOpenChange(false)} />
    </WorkDialog>
  )
}

/** 보고 횟수 — 검토로 넘어간 기록 수 (기록이 없어도 보고 글이 있으면 1 — '(그만둠)' 안내 줄만 있으면 보고가 아니다) */
const reportCount = (task: Task) => Math.max((task.history ?? []).filter((h) => h.state === 'review').length, stripQuitNote(task.result ?? '').trim() ? 1 : 0)

const firstLine = (s: string) => {
  const line = s.split('\n').find((l) => l.trim())?.trim() ?? ''
  return line.length > 120 ? `${line.slice(0, 120)}…` : line
}

function DescTab({ task, parent, children_, onSub }: { task: Task; parent: Task | undefined; children_: Task[]; onSub: () => void }) {
  const isOffline = useIsMemoOffline()
  const lab = useOffice((s) => s.labs.find((l) => l.id === task.labId))
  const team = useOffice((s) => s.teams.find((tm) => tm.id === task.teamId))
  const assignee = useOffice((s) => (task.assigneeId ? s.staff.find((x) => x.id === task.assigneeId) : undefined))
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useChatGroups()
  const chatRoom = task.fromChat?.room ?? task.room
  const roomName = hasTaskChat(task) ? (findRoom(chatRoom || undefined, teams, labs, groups)?.name ?? t('chat.room.allName')) : ''
  const quitKids = children_.filter(isQuitTask).length
  const prog = planProgress(task, children_) ?? (children_.length ? { total: children_.length, done: children_.filter((c) => c.status === 'done' || c.status === 'review').length - quitKids, quit: quitKids } : null)
  const failed = isFailed(task)
  const now = useNow(60_000)
  const queued = useQueuedIds()
  const heldMap = useHeldTasks()
  const heldItem = isHeld(task, heldMap) ? heldMap.get(task.id) : undefined
  const rows: [ReactNode, ReactNode][] = [
    [t('wk.fact.assignee'), assignee?.name ?? t('wk.meta.none')],
    [
      t('wk.fact.stage'),
      isQuitTask(task) ? (
        t('common.quit')
      ) : heldItem ? (
        // 한도 보류: 주황 이름표 + [바로 시작]
        <span className="flex flex-wrap items-center gap-1.5">
          <HoldBadge item={heldItem} />
          {task.assigneeId && <fieldset disabled={isOffline} className="contents"><StartNowButton item={heldItem} variant="ghost" size="sm" /></fieldset>}
        </span>
      ) : workStateOf(task) === 'working' && isTurnWaiting(task, queued) ? (
        t('wk.badge.waitTurn')
      ) : (
        t(STAGE_KEY[workStateOf(task)])
      ),
    ],
  ]
  if (lab) rows.push([t('wk.fact.project'), lab.name])
  if (team) rows.push([t('wk.fact.team'), team.name])
  if (prog) rows.push([t('wk.fact.sub'), <LinkButton onClick={onSub}>
          {t('wk.fact.subVal', { n: prog.total, d: prog.done })}
          {prog.quit > 0 && ` · ${t('common.quitCount', { n: prog.quit })}`} ›
        </LinkButton>])
  if (parent) rows.push([t('wk.fact.parent'), <LinkButton onClick={() => openWorkCard(parent.id)}>{parent.title} ›</LinkButton>])
  if (roomName) rows.push([t('wk.fact.chat'), <LinkButton onClick={() => openTaskChat(task)}>{roomName} ›</LinkButton>])
  rows.push([t('wk.fact.created'), fmtDate(task.createdAt, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })])
  const n = task.attachments?.length ?? 0
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px] phone:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-4">
        {/* 담당이 고장으로 멈췄으면 고장 도우미 띠(원인·고치는 버튼), 아니면 실패 사유 한 줄 */}
        {assignee?.fault && (failed || task.status === 'doing') ? <FaultCard staff={assignee} variant="band" /> : failed && task.failure?.reason && (
          <div role="note" className="rounded-(--r-in) bg-(--err-bg) px-3 py-2 text-sm text-(--err) phone:text-base">
            {t('pending.fail.taskTitle')}
            <ErrorDetail raw={task.failure.reason} className="mt-0.5" />
          </div>
        )}
        <Section title={t('wk.card.original')}>
          <Quote>{task.detail ? <Markdown>{task.detail}</Markdown> : task.title}</Quote>
        </Section>
        <BriefRows task={task} />
        {/* 요청 목록 (49절): 일하는 중 붙은 추가·수정 요청이 있을 때만 — 처음 요청만이면 위 원래 요청과 같은 글이다 */}
        {task.requests?.some((r) => r.kind !== 'initial') && <RequestList requests={task.requests} now={now} onOpen={openRequestChat} className="[&>div:first-child]:mt-0" />}
        {n > 0 && (
          <Section title={t('wk.card.attach', { n })}>
            <AttachmentView attachments={task.attachments} />
          </Section>
        )}
        {task.artifacts && task.artifacts.length > 0 && (
          <Section title={t('wk.card.results', { n: task.artifacts.length })}>
            <ArtifactCards artifacts={task.artifacts} onOpen={(a) => openArtifactDetail({ ...a, taskId: task.id, staffId: task.assigneeId ?? undefined })} />
          </Section>
        )}
        <fieldset disabled={isOffline} className="contents"><TaskAutonomy task={task} /></fieldset>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <Facts rows={rows} />
        <TimeBreakdown task={task} now={now} className="mt-1" />
        {task.usage && (
          <More label={t('wk.fact.more')}>
            <Facts rows={[[t('wk.fact.usage'), t('wk.fact.usageVal', { tokens: formatTokens(task.usage.tokens), cost: formatCost(task.usage.costUsd) })]]} />
          </More>
        )}
      </div>
    </div>
  )
}

/** 요청 줄을 누르면 그 말풍선으로 (카드 창은 닫는다) */
function openRequestChat(r: TaskRequest) {
  if (r.chatId === undefined) return
  const { openChatRoom, focusChat } = useOffice.getState()
  closeWorkCard()
  if (r.room !== undefined) openChatRoom(r.room || null)
  focusChat(r.chatId)
}

/** 단계 기록 줄의 까닭 (담당자 퇴사 · 다시 요청) */
const HISTORY_NOTE_KEY = { assigneeLeft: 'officeMsg.taskAssigneeLeft', rework: 'wk.card.historyRework', started: 'wk.card.historyStarted' } as const satisfies Record<TaskHistoryNote, TKey>

function ReportTab({ task }: { task: Task }) {
  const history = task.history ?? []
  // '(그만둠) …' 안내 줄은 걷는다 — 그만둠 표시는 머리 배지가 한다
  const result = stripQuitNote(task.result ?? '').trim()
  return (
    <>
      {result ? (
        <Quote>
          <Markdown>{result}</Markdown>
        </Quote>
      ) : (
        <p className="text-muted-foreground text-sm phone:text-base">{t('wk.card.noReport')}</p>
      )}
      <EvidenceRow task={task} />
      {task.artifacts && task.artifacts.length > 0 && (
        <Section title={t('wk.card.results', { n: task.artifacts.length })}>
          <ArtifactCards artifacts={task.artifacts} onOpen={(a) => openArtifactDetail({ ...a, taskId: task.id, staffId: task.assigneeId ?? undefined })} />
        </Section>
      )}
      {/* 문서로 받기: 직원이 만든 워드·엑셀·PPT (미리보기·열기·내려받기, 고칠 점은 수정 요청으로) */}
      <DocFileList files={docFilesOf(task)} sub={task.title} onFix={task.status === 'done' || task.status === 'review' ? () => openRework(task.id) : undefined} />
      {history.length > 0 && (
        <More label={t('wk.card.history')}>
          <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] leading-5 phone:text-base phone:leading-6">
            {[...history].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`} className="flex gap-3">
                <time className="text-muted-foreground w-28 shrink-0 tabular-nums">{clockLabel(h.at)}</time>
                <span>
                  {t(STAGE_KEY[h.state])}
                  {h.note && <span className="text-muted-foreground"> · {t(HISTORY_NOTE_KEY[h.note])}</span>}
                </span>
              </li>
            ))}
          </ol>
        </More>
      )}
    </>
  )
}

function PlanTab({ task, feedback, setFeedback, isWaiting, children }: { task: Task; feedback: string; setFeedback: (v: string) => void; isWaiting: boolean; children?: ReactNode }) {
  const plan = task.plan!
  const staff = useOffice((s) => s.staff)
  const marks = planStepMarks(plan, task.isPractice)
  const parallelN = parallelCount(marks)
  return (
    <>
      {plan.status === 'revise' && <p className="text-muted-foreground text-sm phone:text-base">{t('wk.plan.revising')}{plan.feedback && `: ${plan.feedback}`}</p>}
      <Section title={t('wk.plan.goal')}>
        <Quote className="max-h-72 overflow-y-auto">
          <Markdown>{plan.spec}</Markdown>
        </Quote>
      </Section>
      <PlanSizeTag size={plan.size} />
      <Section title={t('wk.plan.split', { n: plan.subtasks.length })}>
        <div className="rounded-(--r-in) bg-(--surface-2)">
          {plan.subtasks.map((st, i) => {
            const m = staff.find((s) => s.id === st.assigneeId)
            return (
              <div key={i} className="flex min-h-[52px] min-w-0 items-center gap-2.5 border-t border-(--line) px-3 py-2 first:border-t-0">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-(--surface) text-xs font-bold">{i + 1}</span>
                {m && <Avatar avatar={m.avatar} name={m.name} teamId={m.teamId} className="size-7 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <b className="block text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{st.title}</b>
                  <span className="text-muted-foreground block text-xs leading-[18px] phone:text-sm phone:leading-[22px]">{st.assigneeName}</span>
                  {st.detail && <span className="text-muted-foreground line-clamp-2 block text-xs phone:text-sm">{st.detail}</span>}
                  <PlanStepTags marks={marks[i]} />
                </div>
              </div>
            )
          })}
        </div>
        <PlanMarksLegend marks={marks} className="mt-2" />
      </Section>
      {isWaiting && (
        <>
          <Section title={t('wk.plan.effect')}>
            <Impact items={[{ text: parallelN > 0 ? t('wk.plan.effectCardsParallel', { n: plan.subtasks.length, m: parallelN }) : t('wk.plan.effectCards', { n: plan.subtasks.length }) }]} />
          </Section>
          <label className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-[13px] font-semibold phone:text-base">{t('wk.plan.feedback')}</span>
            <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder={t('wk.plan.feedbackPh')} className="min-h-16" />
          </label>
        </>
      )}
      {children}
    </>
  )
}

const SUB_BADGE: Record<SubKind, { cls: string; key: 'wk.badge.failed' | 'wk.stage.working' | 'wk.badge.waitTurn' | 'planHold.stage' | 'wk.stage.review' | 'wk.stage.queued' | 'wk.stage.done' | 'common.quit' }> = {
  failed: { cls: 'bg-(--err-bg) text-(--err)', key: 'wk.badge.failed' },
  // 보류 줄은 보통 HoldBadge(시각 포함)로 그린다 — 보류 항목을 못 찾을 때만 이 짧은 이름표
  held: { cls: 'bg-(--wait-bg) text-(--wait)', key: 'planHold.stage' },
  working: { cls: 'bg-(--sel) text-(--primary-press)', key: 'wk.stage.working' },
  waitTurn: { cls: 'bg-(--fill) text-muted-foreground', key: 'wk.badge.waitTurn' },
  review: { cls: 'bg-(--sel) text-(--primary-press)', key: 'wk.stage.review' },
  todo: { cls: 'bg-(--fill) text-muted-foreground', key: 'wk.stage.queued' },
  done: { cls: 'bg-(--ok-bg) text-(--ok)', key: 'wk.stage.done' },
  quit: { cls: 'bg-(--fill) text-muted-foreground', key: 'common.quit' },
}

/** 하위 업무 (시안 subtasks): 진행 막대 + 상태 칩 + 찾기 + 줄(실패가 맨 위, 실패 줄엔 다시 시도) */
// plan이 있으면 단계 표시(동시에 진행·바로 넘김)를 그 단계 줄에 단다 — 목록은 상태순 정렬이라 childIds 번호로 단계를 찾는다
function SubtasksTab({ list, plan, isPractice }: { list: Task[]; plan?: TaskPlan; isPractice?: boolean }) {
  const isOffline = useIsMemoOffline()
  const staff = useOffice((s) => s.staff)
  const now = useNow(60_000)
  const queued = useQueuedIds()
  const heldMap = useHeldTasks()
  const [filter, setFilter] = useState<SubFilter>('all')
  const [query, setQuery] = useState('')
  const [isAll, setIsAll] = useState(false)
  const stats = useMemo(() => subtaskStats(list, queued), [list, queued])
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sortSubtasks(list, queued, heldMap).filter((tk) => (filter === 'all' || subFilterOf(subKind(tk, queued, heldMap)) === filter) && (!q || tk.title.toLowerCase().includes(q)))
  }, [list, filter, query, queued, heldMap])
  // 한도 보류 수 — 진행 요약 줄에 대기와 섞지 않고 따로 적는다 (필터 칸은 '할 일'로 센다)
  const heldN = useMemo(() => list.filter((tk) => subKind(tk, queued, heldMap) === 'held').length, [list, queued, heldMap])
  const marks = useMemo(() => (plan ? planStepMarks(plan, isPractice) : []), [plan, isPractice])
  // 단계마다 가장 오래 걸린 묶음("작업 30분") + 가장 오래 걸린 단계 꼬리표 (병목 보기)
  const stepTimes = useMemo(() => planStepTimes(list, now), [list, now])
  if (list.length === 0) return <p className="text-muted-foreground text-sm phone:text-base">{t('wk.sub.none')}</p>
  const done = stats.done + stats.review
  const shown = isAll ? rows : rows.slice(0, SUB_SHOW)
  const chips: [SubFilter, string][] = [
    ['all', t('wk.sub.all', { n: stats.all })],
    ['failed', t('wk.sub.failed', { n: stats.failed })],
    ['working', t('wk.sub.working', { n: stats.working })],
    ['todo', t('wk.sub.todo', { n: stats.todo })],
    ['review', t('wk.sub.review', { n: stats.review })],
    ['done', t('wk.sub.done', { n: stats.done })],
    ['quit', t('wk.sub.quit', { n: stats.quit })],
  ]
  return (
    <>
      <div>
        <div className="h-1.5 overflow-hidden rounded-[3px] bg-(--fill)" role="img" aria-label={t('wk.sub.desc', { n: stats.all, d: done })}>
          <i className="bg-primary block h-full" style={{ width: `${Math.round((done / stats.all) * 100)}%` }} />
        </div>
        <p className="text-muted-foreground mt-1 mb-0 text-[13px] phone:text-base">{t('wk.sub.summary', { d: done, n: stats.all, w: stats.working, f: stats.failed })}
          {heldN > 0 && (
            <>
              {' · '}
              <b className="font-bold text-(--wait)">{t('wk.work.hintHeld', { n: heldN })}</b>
            </>
          )}
          {stats.quit > 0 && ` · ${t('common.quitCount', { n: stats.quit })}`}
        </p>
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {chips
          .filter(([k], i) => i === 0 || stats[k] > 0)
          .map(([k, label]) => (
            <Chip key={k} selected={filter === k} onClick={() => setFilter(k)}>
              {label}
            </Chip>
          ))}
      </div>
      {list.length > 8 && (
        <label className="relative">
          <span className="sr-only">{t('wk.sub.search')}</span>
          <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('wk.sub.search')} className="pl-9" />
        </label>
      )}
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm phone:text-base">{t('wk.sub.empty')}</p>
      ) : (
        <div className="rounded-(--r-in) bg-(--surface-2)">
          {shown.map((tk, i) => {
            const kind = subKind(tk, queued, heldMap)
            const heldItem = kind === 'held' ? heldMap.get(tk.id) : undefined
            const who = staff.find((s) => s.id === tk.assigneeId)?.name ?? t('wk.meta.none')
            // 끝난(검토·완료) 단계만 보고 말풍선으로 갈 수 있다 — 줄 전체가 [›]를 누른 것과 같고, 제목은 그 카드를 연다
            const hasReport = kind === 'done' || kind === 'review'
            const when = kind === 'failed' ? tx(failedLineKey(staff.find((s) => s.id === tk.assigneeId)?.fault), t('pending.fail.taskTitle')) : kind === 'done' ? t('wk.meta.doneAt', { time: clockLabel(lastAt(tk, 'done') || tk.updatedAt, now) }) : kind === 'quit' ? t('wk.meta.quitAt', { time: clockLabel(lastAt(tk, 'done') || tk.updatedAt, now) }) : kind === 'working' ? t('wk.meta.working', { time: sinceLabel(lastAt(tk, 'working') || tk.updatedAt, now) }) : kind === 'waitTurn' ? t('wk.meta.waitTurn') : kind === 'held' ? t('planHold.stage') : t(STAGE_KEY[workStateOf(tk)])
            return (
              // 한 줄 고정 — 좁은 폭(390)에서 배지·[›]가 아래 줄 왼쪽으로 내려가던 것 대신 제목이 줄어 감긴다 (12-15 QA)
              <div key={tk.id} className={cn('relative flex min-h-[52px] min-w-0 items-center gap-2.5 border-t border-(--line) px-3 py-2 first:border-t-0', hasReport && 'hover:bg-(--fill)')}>
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-(--surface) text-xs font-bold">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => openWorkCard(tk.id)} className={cn('focus-ring relative z-[1] block rounded-sm text-left text-sm leading-5 font-semibold [overflow-wrap:anywhere] hover:underline phone:text-base phone:leading-6', (kind === 'done' || kind === 'quit') && 'text-muted-foreground')}>
                    {tk.title}
                  </button>
                  <span className="text-muted-foreground block text-xs leading-[18px] phone:text-sm phone:leading-[22px]">{t('wk.sub.rowMeta', { name: who, state: when })}</span>
                  <PlanStepTags marks={marks[plan?.childIds?.indexOf(tk.id) ?? -1]} />
                  <StepTime time={stepTimes.times[list.indexOf(tk)]} isSlowest={stepTimes.slowest === list.indexOf(tk)} className="mt-0.5" />
                  {kind === 'failed' && <ErrorDetail raw={tk.failure?.reason} className="mt-0.5" />}
                </div>
                {heldItem ? (
                  <HoldBadge item={heldItem} />
                ) : (
                  <span className={cn('inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap', SUB_BADGE[kind].cls)}>
                    {kind === 'quit' && <CircleMinusIcon aria-hidden className="size-3.5" />}
                    {t(SUB_BADGE[kind].key)}
                  </span>
                )}
                {hasReport && (
                  <Button variant="ghost" size="icon" onClick={() => (closeWorkCard(), void goToTaskReport(tk.id))} aria-label={t('wk.sub.goReport', { title: tk.title })} title={t('wk.sub.goReportHint')} className="text-muted-foreground -mr-1.5 size-9 shrink-0 after:absolute after:inset-0 after:content-['']">
                    <ChevronRightIcon />
                  </Button>
                )}
                {heldItem && tk.assigneeId && <fieldset disabled={isOffline} className="contents"><StartNowButton item={heldItem} variant="ghost" size="sm" /></fieldset>}
                {kind === 'failed' && tk.assigneeId && (
                  <Button disabled={isOffline} variant="ghost" onClick={() => void runWork(tk.title, () => window.office.assignTask(tk.id, tk.assigneeId!))}>
                    <RotateCwIcon />
                    {t('wk.act.retry')}
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}
      {!isAll && rows.length > SUB_SHOW && (
        <LinkButton onClick={() => setIsAll(true)} className="text-sm phone:text-base">
          {t('wk.sub.more', { n: rows.length, m: rows.length - SUB_SHOW })}
        </LinkButton>
      )}
      <PlanMarksLegend marks={marks} />
    </>
  )
}
